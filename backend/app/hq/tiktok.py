"""TikTok accounts on the TikTok Posting room's account wall.

* Add an account by @handle or profile link: it's listed by name straight away.
* "Connect TikTok" (TikTok Login Kit, TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET): the owner
  signs in once per account; followers, likes, video count, avatar and latest videos are
  then loaded from TikTok's official API and refreshed in the background. Tokens are stored
  encrypted. An app in TikTok's free Sandbox mode works for up to 10 accounts you add as
  "target users", with no app review.

No figures are ever invented: without a connection an account shows its name only.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import logging
import os
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Optional

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import JSON, BigInteger, DateTime, Integer, String, Text, func, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..db import Base
from . import admin
from .models import utcnow
from .realtime import Broadcaster

log = logging.getLogger(__name__)

AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/"
API = "https://open.tiktokapis.com/v2"
TOKEN_URL = f"{API}/oauth/token/"
REVOKE_URL = f"{API}/oauth/revoke/"
# video.upload: send finished Shorts to the account's TikTok inbox (drafts) for posting.
SCOPES = ["user.info.basic", "user.info.profile", "user.info.stats", "video.list", "video.upload"]
USER_FIELDS = ("open_id,union_id,avatar_url,display_name,username,bio_description,"
               "is_verified,follower_count,following_count,likes_count,video_count")
VIDEO_FIELDS = "id,title,cover_image_url,share_url,view_count,like_count,create_time"
STATE_COOKIE = "hq_tt_state"


class TikTokAccount(Base):
    __tablename__ = "hq_tiktok_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    handle: Mapped[str] = mapped_column(String(60), default="")  # "@name", lowercase
    display_name: Mapped[str] = mapped_column(String(120), default="")
    avatar_url: Mapped[str] = mapped_column(Text, default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    verified: Mapped[bool] = mapped_column(default=False)
    followers: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    following: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    likes: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    videos: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    latest_videos: Mapped[list] = mapped_column(JSON, default=list)
    open_id: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    access_token_enc: Mapped[str] = mapped_column(Text, default="")
    refresh_token_enc: Mapped[str] = mapped_column(Text, default="")
    access_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_error: Mapped[str] = mapped_column(Text, default="")
    scope: Mapped[str] = mapped_column(Text, default="")  # scopes granted at sign-in
    # Cross-posting: Shorts made for this YouTube channel also go to this TikTok account.
    youtube_channel_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


# ---------------------------------------------------------------- config

def _clean(v: str) -> str:
    v = (v or "").strip().strip('"\'')
    return v.split(":", 1)[1].strip() if re.match(r"^\s*\w[\w ]*key\s*:", v, re.I) else v


def client_key() -> str:
    return _clean(os.environ.get("TIKTOK_CLIENT_KEY", ""))


def client_secret() -> str:
    return _clean(os.environ.get("TIKTOK_CLIENT_SECRET", ""))


def configured() -> bool:
    return bool(client_key() and client_secret())


def _fernet() -> Fernet:
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(f"hq-tt-v1:{client_secret()}".encode()).digest()))


def encrypt(s: str) -> str:
    return _fernet().encrypt(s.encode()).decode() if s else ""


def decrypt(s: str) -> str:
    try:
        return _fernet().decrypt(s.encode()).decode() if s else ""
    except InvalidToken:
        return ""


def normalise(raw: str) -> str:
    """'@Name', 'name' or a tiktok.com/@name link -> '@name'."""
    s = raw.strip()
    m = re.search(r"tiktok\.com/@([\w.]+)", s, re.I)
    name = m.group(1) if m else s.lstrip("@").split("?")[0].strip("/ ")
    if not re.fullmatch(r"[\w.]{2,24}", name):
        raise ValueError("Use a TikTok @handle or a tiktok.com/@name link")
    return "@" + name.lower()


# ---------------------------------------------------------------- TikTok HTTP

# call(method, url, form_or_json, token) -> JSON. Overridable for tests (app.state.tiktok_call).
Caller = Callable[[str, str, Optional[dict], Optional[str]], dict]


def http_call(method: str, url: str, body: Optional[dict] = None, token: Optional[str] = None) -> dict:
    headers = {"Accept": "application/json"}
    data = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
        if body is not None:
            data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
    elif body is not None:
        data, headers["Content-Type"] = urllib.parse.urlencode(body).encode(), "application/x-www-form-urlencoded"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            out = json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            out = json.loads(e.read())
        except Exception:
            raise RuntimeError(f"TikTok: HTTP {e.code}") from None
    err = out.get("error")
    if isinstance(err, dict) and err.get("code") not in (None, "", "ok"):
        raise RuntimeError(f"TikTok: {err.get('message') or err.get('code')}")
    if isinstance(err, str) and err:
        raise RuntimeError(f"TikTok: {out.get('error_description') or err}")
    return out


def _call(app: FastAPI) -> Caller:
    return getattr(app.state, "tiktok_call", http_call)


def access_token(a: TikTokAccount, call: Caller) -> str:
    tok = decrypt(a.access_token_enc)
    exp = a.access_expires_at
    if exp is not None and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if tok and exp and exp > utcnow() + timedelta(minutes=5):
        return tok
    refresh = decrypt(a.refresh_token_enc)
    if not refresh:
        raise RuntimeError("Sign-in expired. Press Connect TikTok again.")
    out = call("POST", TOKEN_URL, {"client_key": client_key(), "client_secret": client_secret(),
                                   "grant_type": "refresh_token", "refresh_token": refresh}, None)
    _store_tokens(a, out)
    return out["access_token"]


def _store_tokens(a: TikTokAccount, tok: dict) -> None:
    a.access_token_enc = encrypt(tok["access_token"])
    if tok.get("refresh_token"):
        a.refresh_token_enc = encrypt(tok["refresh_token"])
    a.access_expires_at = utcnow() + timedelta(seconds=int(tok.get("expires_in", 86400)))
    if tok.get("open_id"):
        a.open_id = tok["open_id"]
    if tok.get("scope"):
        a.scope = tok["scope"]


def apply_user(a: TikTokAccount, u: dict) -> None:
    if u.get("username"):
        a.handle = "@" + u["username"].lower()
    a.display_name = u.get("display_name") or a.display_name
    a.avatar_url = u.get("avatar_url") or a.avatar_url
    a.bio = u.get("bio_description") or ""
    a.verified = bool(u.get("is_verified"))
    for f, k in (("followers", "follower_count"), ("following", "following_count"),
                 ("likes", "likes_count"), ("videos", "video_count")):
        if u.get(k) is not None:
            setattr(a, f, int(u[k]))
    if u.get("open_id"):
        a.open_id = u["open_id"]


def sync_account(a: TikTokAccount, call: Caller) -> None:
    tok = access_token(a, call)
    user = call("GET", f"{API}/user/info/?fields={USER_FIELDS}", None, tok).get("data", {}).get("user", {})
    apply_user(a, user)
    try:
        vids = call("POST", f"{API}/video/list/?fields={VIDEO_FIELDS}", {"max_count": 6}, tok)
        a.latest_videos = [
            {"id": v.get("id"), "title": (v.get("title") or "")[:150], "cover_url": v.get("cover_image_url", ""),
             "url": v.get("share_url", ""), "views": v.get("view_count"), "likes": v.get("like_count")}
            for v in vids.get("data", {}).get("videos", [])
        ]
    except Exception as e:  # stats still count even if the video list is refused
        log.info("tiktok video list: %s", e)
    a.sync_error, a.synced_at = "", utcnow()


# ---------------------------------------------------------------- state

def account_dict(a: TikTokAccount) -> dict[str, Any]:
    return {
        "id": a.id, "handle": a.handle, "display_name": a.display_name or a.handle,
        "avatar_url": a.avatar_url, "bio": a.bio, "verified": a.verified,
        "followers": a.followers, "following": a.following, "likes": a.likes, "videos": a.videos,
        "latest_videos": a.latest_videos or [], "connected": bool(a.refresh_token_enc),
        "sync_error": a.sync_error, "synced_at": a.synced_at.isoformat() if a.synced_at else None,
        "url": f"https://www.tiktok.com/{a.handle}" if a.handle else "",
        "can_upload": "video.upload" in (a.scope or "").split(","),
        "youtube_channel_id": a.youtube_channel_id,
    }


def state(db: Session) -> dict[str, Any]:
    rows = db.scalars(select(TikTokAccount).order_by(TikTokAccount.sort_order, TikTokAccount.id))
    return {"configured": configured(), "accounts": [account_dict(a) for a in rows]}


# ---------------------------------------------------------------- API

router = APIRouter(prefix="/api/hq/tiktok", tags=["tiktok"])


class AccountAdd(BaseModel):
    account: str = Field(min_length=2, max_length=300, description="@handle or tiktok.com/@name link")


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


async def _sync(a: TikTokAccount, app: FastAPI) -> None:
    if not a.refresh_token_enc or not configured():
        return
    try:
        await asyncio.to_thread(sync_account, a, _call(app))
    except Exception as e:
        a.sync_error = str(e)[:300]


async def _push(app: FastAPI, db: Session) -> dict:
    data = state(db)
    bus: Broadcaster = app.state.hq_bus
    await bus.broadcast({"type": "tiktok.state", "tiktok": data})
    return data


def _next_order(db: Session) -> int:
    return (db.scalar(select(func.max(TikTokAccount.sort_order))) or 0) + 1


@router.get("")
def get_state(db: Session = Depends(_db)):
    return state(db)


@router.post("/accounts", status_code=201, dependencies=[Depends(admin.require_admin)])
async def add_account(body: AccountAdd, request: Request, db: Session = Depends(_db)):
    try:
        h = normalise(body.account)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if db.scalar(select(TikTokAccount).where(TikTokAccount.handle == h)):
        raise HTTPException(409, "That account is already on the wall")
    db.add(TikTokAccount(handle=h, display_name=h, sort_order=_next_order(db)))
    db.commit()
    return await _push(request.app, db)


@router.delete("/accounts/{account_id}", dependencies=[Depends(admin.require_admin)])
async def remove_account(account_id: int, request: Request, db: Session = Depends(_db)):
    a = db.get(TikTokAccount, account_id)
    if a is None:
        raise HTTPException(404, "account not found")
    tok = decrypt(a.access_token_enc)
    if tok and configured():
        try:  # best effort: tell TikTok to revoke access
            await asyncio.to_thread(_call(request.app), "POST", REVOKE_URL,
                                    {"client_key": client_key(), "client_secret": client_secret(), "token": tok}, None)
        except Exception:
            pass
    db.delete(a)
    db.commit()
    return await _push(request.app, db)


@router.post("/refresh")
async def refresh(request: Request, db: Session = Depends(_db)):
    for a in db.scalars(select(TikTokAccount)):
        await _sync(a, request.app)
    db.commit()
    return await _push(request.app, db)


def _redirect_uri(request: Request) -> str:
    return os.environ.get("TIKTOK_REDIRECT_URI") or str(request.url_for("tiktok_oauth_callback"))


class LinkIn(BaseModel):
    youtube_channel_id: Optional[int] = None  # None unlinks


@router.put("/accounts/{account_id}/link", dependencies=[Depends(admin.require_admin)])
async def link_account(account_id: int, body: LinkIn, request: Request, db: Session = Depends(_db)):
    from .youtube import YouTubeChannel
    a = db.get(TikTokAccount, account_id)
    if a is None:
        raise HTTPException(404, "account not found")
    if body.youtube_channel_id is not None and db.get(YouTubeChannel, body.youtube_channel_id) is None:
        raise HTTPException(404, "YouTube channel not found")
    a.youtube_channel_id = body.youtube_channel_id
    db.commit()
    return await _push(request.app, db)


def linked_account(db: Session, youtube_channel_id: int) -> Optional[TikTokAccount]:
    return db.scalar(select(TikTokAccount).where(TikTokAccount.youtube_channel_id == youtube_channel_id)
                     .order_by(TikTokAccount.id).limit(1))


@router.get("/oauth/start", dependencies=[Depends(admin.require_admin)])
def oauth_start(request: Request):
    if not configured():
        raise HTTPException(503, "Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET on the server first")
    st = secrets.token_urlsafe(24)
    url = AUTH_URL + "?" + urllib.parse.urlencode({
        "client_key": client_key(), "scope": ",".join(SCOPES), "response_type": "code",
        "redirect_uri": _redirect_uri(request), "state": st, "disable_auto_auth": 1,
    })
    resp = RedirectResponse(url, status_code=302)
    resp.set_cookie(STATE_COOKIE, st, max_age=600, httponly=True,
                    secure=request.url.scheme == "https", samesite="lax", path="/")
    return resp


def _back(result: str, reason: str = "") -> RedirectResponse:
    q = {"tiktok": result}
    if reason:
        q["reason"] = re.sub(r"[^\w .,:'()@\-]", "", reason)[:160]
    resp = RedirectResponse("/?" + urllib.parse.urlencode(q), status_code=302)
    resp.delete_cookie(STATE_COOKIE, path="/")
    return resp


@router.get("/oauth/callback", name="tiktok_oauth_callback")
async def oauth_callback(request: Request, code: str = "", state: str = "", error: str = "",
                         error_description: str = "", db: Session = Depends(_db)):
    if error:
        return _back("error", "TikTok sign-in was cancelled" if error == "access_denied" else error_description or error)
    expected = request.cookies.get(STATE_COOKIE, "")
    if not code or not expected or not secrets.compare_digest(expected, state):
        return _back("error", "Sign-in expired or came from somewhere else. Please try again.")
    if not admin.is_admin(request):
        return _back("error", "Unlock with the HQ password first")
    call = _call(request.app)
    try:
        tok = await asyncio.to_thread(call, "POST", TOKEN_URL, {
            "client_key": client_key(), "client_secret": client_secret(), "code": code,
            "grant_type": "authorization_code", "redirect_uri": _redirect_uri(request)}, None)
        user = (await asyncio.to_thread(call, "GET", f"{API}/user/info/?fields={USER_FIELDS}", None,
                                        tok["access_token"])).get("data", {}).get("user", {})
    except Exception as e:
        return _back("error", str(e))
    open_id = user.get("open_id") or tok.get("open_id")
    handle = "@" + user["username"].lower() if user.get("username") else ""
    # Same account again (reconnect) or one added earlier by @handle -> update it.
    a = db.scalar(select(TikTokAccount).where(TikTokAccount.open_id == open_id)) if open_id else None
    if a is None and handle:
        a = db.scalar(select(TikTokAccount).where(TikTokAccount.handle == handle))
    if a is None:
        a = TikTokAccount(sort_order=_next_order(db))
        db.add(a)
    _store_tokens(a, tok)
    apply_user(a, user)
    await _sync(a, request.app)
    db.commit()
    await _push(request.app, db)
    return _back("connected", a.display_name or a.handle)


async def refresher(app: FastAPI, minutes: float) -> None:
    while True:
        await asyncio.sleep(max(60.0, minutes * 60))
        if not configured():
            continue
        try:
            with app.state.Session() as db:
                for a in db.scalars(select(TikTokAccount)):
                    await _sync(a, app)
                db.commit()
                await _push(app, db)
        except Exception:
            log.exception("tiktok refresh failed")
