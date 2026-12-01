"""The Memory Vault: long-term memory for the HQ, kept by the Memory Keeper agent.

What gets remembered automatically (rule-based, so it's predictable):
  * meetings, notes and decisions logged as room events (kinds in IMPORTANT_EVENT_KINDS)
  * team changes: agents joining or leaving the HQ
  * completed tasks, with their result (the task's detail)
Plus anything added by hand ("Remember this") or by an agent through the API.

Privacy: when HQ_ADMIN_PASSWORD is set, reading or changing memories requires the owner
unlock (cookie) or an X-HQ-Password header (for agents). Without a password the vault is
open, and the UI says so.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, func, or_, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..db import Base
from . import admin
from .models import Agent, Room, RoomActivity, RoomEvent, utcnow

VAULT_SLUG = "memory-vault"
KEEPER_NAME = "Memory Keeper"
IMPORTANT_EVENT_KINDS = {"meeting", "note", "decision", "memory", "agent.joined", "agent.removed"}


class Memory(Base):
    __tablename__ = "hq_memories"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(String(30), default="manual")  # meeting|task|team|note|manual
    tags: Mapped[list] = mapped_column(JSON, default=list)
    # Where it came from, e.g. "event:12" / "activity:3" — unique so nothing is saved twice.
    source_key: Mapped[Optional[str]] = mapped_column(String(60), unique=True, nullable=True)
    room_id: Mapped[Optional[int]] = mapped_column(ForeignKey("hq_rooms.id", ondelete="SET NULL"), nullable=True)
    agent_id: Mapped[Optional[int]] = mapped_column(ForeignKey("hq_agents.id", ondelete="SET NULL"), nullable=True)
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


# ---------------------------------------------------------------- capture

def private() -> bool:
    return bool(admin.password())


def _keeper(db: Session) -> Optional[Agent]:
    return db.scalar(select(Agent).where(Agent.name == KEEPER_NAME).limit(1))


def _vault(db: Session) -> Optional[Room]:
    return db.scalar(select(Room).where(Room.slug == VAULT_SLUG))


def remember(db: Session, title: str, content: str = "", kind: str = "manual", tags: Optional[list] = None,
             source_key: Optional[str] = None, room_id: Optional[int] = None, agent_id: Optional[int] = None,
             announce: bool = True) -> Optional[Memory]:
    """Store a memory (idempotent per source_key). Announces it in the vault's event feed."""
    if source_key and db.scalar(select(Memory.id).where(Memory.source_key == source_key)):
        return None
    m = Memory(title=title[:200], content=content, kind=kind, tags=list(tags or []), source_key=source_key,
               room_id=room_id, agent_id=agent_id, created_at=utcnow())
    db.add(m)
    db.flush()
    if announce:
        vault, keeper = _vault(db), _keeper(db)
        if vault is not None:
            # Event text is public: hide memory titles while the vault is private.
            msg = (f"{KEEPER_NAME} saved a {kind} memory" if private()
                   else f"{KEEPER_NAME} saved: {m.title}")
            db.add(RoomEvent(kind="memory.saved", message=msg, room_id=vault.id,
                             agent_id=keeper.id if keeper else None, created_at=utcnow()))
            db.flush()
    return m


def _room_name(db: Session, room_id: Optional[int]) -> str:
    r = db.get(Room, room_id) if room_id else None
    return r.name if r else "HQ"


def capture_event(db: Session, ev: RoomEvent, announce: bool = True) -> Optional[Memory]:
    """Remember an important room event (called whenever an event is logged)."""
    if ev.kind not in IMPORTANT_EVENT_KINDS:
        return None
    kind = "team" if ev.kind.startswith("agent.") else ("meeting" if ev.kind == "meeting" else "note")
    title = ev.message if len(ev.message) <= 120 else ev.message[:117] + "…"
    return remember(db, title=title, content=ev.message, kind=kind,
                    tags=[_room_name(db, ev.room_id)], source_key=f"event:{ev.id}",
                    room_id=ev.room_id, agent_id=ev.agent_id, announce=announce)


def capture_activity(db: Session, act: RoomActivity, announce: bool = True) -> Optional[Memory]:
    """Remember a completed task and its outcome."""
    if act.status != "completed":
        return None
    who = db.get(Agent, act.agent_id).name if act.agent_id and db.get(Agent, act.agent_id) else "Unassigned"
    content = act.detail.strip() or f"{who} completed this task."
    return remember(db, title=f"Done: {act.title}", content=content, kind="task",
                    tags=[_room_name(db, act.room_id), who], source_key=f"activity:{act.id}",
                    room_id=act.room_id, agent_id=act.agent_id, announce=announce)


def backfill(db: Session) -> int:
    """Capture anything important from before the vault existed (safe to run repeatedly)."""
    n = 0
    for ev in db.scalars(select(RoomEvent).where(RoomEvent.kind.in_(IMPORTANT_EVENT_KINDS)).order_by(RoomEvent.id)):
        n += bool(capture_event(db, ev, announce=False))
    for act in db.scalars(select(RoomActivity).where(RoomActivity.status == "completed").order_by(RoomActivity.id)):
        n += bool(capture_activity(db, act, announce=False))
    if n:
        db.commit()
    return n


# ---------------------------------------------------------------- API

def memory_dict(m: Memory) -> dict[str, Any]:
    return {"id": m.id, "title": m.title, "content": m.content, "kind": m.kind, "tags": m.tags or [],
            "room_id": m.room_id, "agent_id": m.agent_id, "pinned": m.pinned,
            "created_at": m.created_at.isoformat() if m.created_at else None}


def can_access(request: Request) -> bool:
    if not private():
        return True
    if admin.is_admin(request):
        return True
    header = request.headers.get("x-hq-password", "")
    if not header:
        # Production runs send the HQ password as a standard bearer token.
        auth = request.headers.get("authorization", "")
        header = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    return bool(header) and admin.valid_password(header)


def require_access(request: Request) -> None:
    if not can_access(request):
        raise HTTPException(401, "The Memory Vault is private. Unlock with the HQ password.")


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


router = APIRouter(prefix="/api/hq/memories", tags=["memory"])


class MemoryIn(BaseModel):
    content: str = Field(min_length=1, max_length=20000)
    title: Optional[str] = Field(default=None, max_length=200)
    tags: list[str] = Field(default_factory=list, max_length=20)
    pinned: bool = False
    agent_id: Optional[int] = None


class MemoryPatch(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    content: Optional[str] = Field(default=None, max_length=20000)
    tags: Optional[list[str]] = Field(default=None, max_length=20)
    pinned: Optional[bool] = None


@router.get("/status")
def status(request: Request, db: Session = Depends(_db)):
    """Public: whether the vault is private, whether you can read it, how many memories it holds."""
    return {"private": private(), "can_read": can_access(request),
            "count": db.scalar(select(func.count(Memory.id))) or 0}


@router.get("", dependencies=[Depends(require_access)])
def list_memories(q: str = "", kind: str = "", limit: int = Query(100, le=500), db: Session = Depends(_db)):
    stmt = select(Memory)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(Memory.title).like(like), func.lower(Memory.content).like(like)))
    if kind:
        stmt = stmt.where(Memory.kind == kind)
    rows = db.scalars(stmt.order_by(Memory.pinned.desc(), Memory.created_at.desc(), Memory.id.desc()).limit(limit))
    return [memory_dict(m) for m in rows]


@router.post("", status_code=201, dependencies=[Depends(require_access)])
def add_memory(body: MemoryIn, db: Session = Depends(_db)):
    title = (body.title or body.content.strip().splitlines()[0])[:200]
    vault = _vault(db)
    m = remember(db, title=title, content=body.content, kind="manual", tags=body.tags,
                 room_id=vault.id if vault else None, agent_id=body.agent_id)
    m.pinned = body.pinned
    db.commit()
    return memory_dict(m)


@router.patch("/{memory_id}", dependencies=[Depends(require_access)])
def update_memory(memory_id: int, body: MemoryPatch, db: Session = Depends(_db)):
    m = db.get(Memory, memory_id)
    if m is None:
        raise HTTPException(404, "memory not found")
    for f in ("title", "content", "tags", "pinned"):
        v = getattr(body, f)
        if v is not None:
            setattr(m, f, v)
    db.commit()
    return memory_dict(m)


@router.delete("/{memory_id}", status_code=204, dependencies=[Depends(require_access)])
def delete_memory(memory_id: int, db: Session = Depends(_db)):
    m = db.get(Memory, memory_id)
    if m is None:
        raise HTTPException(404, "memory not found")
    db.delete(m)
    db.commit()
