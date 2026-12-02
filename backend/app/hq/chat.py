"""Owner <-> Cody (CEO) chat, and where Cody files his meeting reports.

The owner writes from the HQ (unlocked browser). Cody answers from his Claude check-ins,
authenticating with the HQ password as a bearer token. Messages are private: they are only
served to the owner / password holders; the WebSocket just pings clients to refetch.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..db import Base
from . import admin, memory
from .models import utcnow
from .realtime import Broadcaster


class ChatMessage(Base):
    __tablename__ = "hq_chat"

    id: Mapped[int] = mapped_column(primary_key=True)
    author: Mapped[str] = mapped_column(String(20), default="owner")  # owner | cody
    kind: Mapped[str] = mapped_column(String(20), default="message")  # message | report
    text: Mapped[str] = mapped_column(Text)
    handled: Mapped[bool] = mapped_column(Boolean, default=False)  # owner message answered by Cody
    reply_to: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


def msg_dict(m: ChatMessage) -> dict[str, Any]:
    return {"id": m.id, "author": m.author, "kind": m.kind, "text": m.text, "handled": m.handled,
            "reply_to": m.reply_to, "created_at": m.created_at.isoformat() if m.created_at else None}


class ChatIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    kind: str = Field(default="message", pattern="^(message|report)$")
    reply_to: Optional[int] = None  # Cody: the owner message(s) this answers are marked handled
    handles: list[int] = Field(default_factory=list, max_length=100)


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


router = APIRouter(prefix="/api/hq/chat", tags=["chat"], dependencies=[Depends(memory.require_access)])


@router.get("")
def list_chat(after_id: int = 0, limit: int = 200, db: Session = Depends(_db)):
    rows = db.scalars(select(ChatMessage).where(ChatMessage.id > after_id)
                      .order_by(ChatMessage.id.desc()).limit(min(limit, 500)))
    return [msg_dict(m) for m in reversed(list(rows))]


@router.get("/pending")
def pending(db: Session = Depends(_db)):
    """Owner messages Cody hasn't answered yet (oldest first)."""
    rows = db.scalars(select(ChatMessage).where(ChatMessage.author == "owner", ChatMessage.handled.is_(False))
                      .order_by(ChatMessage.id))
    return [msg_dict(m) for m in rows]


# ---------------------------------------------------------------- wake Cody when the owner writes
# Set CODY_FIRE_URL + CODY_FIRE_TOKEN (Render env vars) from the Cody routine's API trigger in claude.ai/code/routines.
_last_fire = {"t": 0.0}


def _fire_cody(text: str) -> None:
    import json as _json
    import os
    import time
    import urllib.request
    url, token = os.environ.get("CODY_FIRE_URL", ""), os.environ.get("CODY_FIRE_TOKEN", "")
    if not url or not token:
        return
    now = time.time()
    if now - _last_fire["t"] < 180:  # several quick messages wake Cody once; he reads all pending messages
        return
    _last_fire["t"] = now
    req = urllib.request.Request(url, method="POST", data=_json.dumps({"text": "The owner wrote in the HQ chat: " + text[:2000]}).encode(),
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json",
                                          "anthropic-beta": os.environ.get("CODY_FIRE_BETA", "experimental-cc-routine-2026-04-01"),
                                          "anthropic-version": "2023-06-01"})
    try:
        urllib.request.urlopen(req, timeout=20).read()
    except Exception as e:  # never break the chat because the wake-up failed
        _last_fire["t"] = 0.0
        print(f"[chat] could not wake Cody: {e}")


@router.post("", status_code=201)
async def post(body: ChatIn, request: Request, db: Session = Depends(_db)):
    # An unlocked browser is the owner; password-bearing automation is Cody.
    automation = bool(request.headers.get("x-hq-password") or
                      request.headers.get("authorization", "").lower().startswith("bearer "))
    author = "cody" if automation or not admin.is_admin(request) else "owner"
    m = ChatMessage(author=author, kind=body.kind if author == "cody" else "message",
                    text=body.text.strip(), reply_to=body.reply_to)
    db.add(m)
    if author == "cody":
        ids = set(body.handles) | ({body.reply_to} if body.reply_to else set())
        for mid in ids:
            o = db.get(ChatMessage, mid)
            if o is not None and o.author == "owner":
                o.handled = True
        if body.kind == "report":
            first = body.text.strip().splitlines()[0][:120]
            memory.remember(db, title=f"Cody's report: {first}", kind="meeting", content=body.text[:8000],
                            tags=["Cody", "report"], source_key=f"chat-report:{utcnow().isoformat()}")
    db.commit()
    bus: Broadcaster = request.app.state.hq_bus
    await bus.broadcast({"type": "chat.ping", "author": author, "kind": m.kind})  # no content: chat is private
    if author == "owner":
        import asyncio
        asyncio.get_running_loop().run_in_executor(None, _fire_cody, m.text)
    return msg_dict(m)


@router.post("/{message_id}/handled")
def mark_handled(message_id: int, db: Session = Depends(_db)):
    m = db.get(ChatMessage, message_id)
    if m is None:
        raise HTTPException(404, "not found")
    m.handled = True
    db.commit()
    return msg_dict(m)
