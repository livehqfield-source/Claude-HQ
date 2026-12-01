"""YouTube channels on the YouTube Studio's channel wall.

Two ways to get data, both optional:

* Public stats with an API key (YOUTUBE_API_KEY): subscribers, views, video count,
  avatar and latest uploads for any channel added by link/@handle.
* "Connect YouTube account" (Google OAuth: GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET):
  the owner signs in once; their channel(s) are added automatically and PRIVATE
  analytics for the last 28 days are pulled (watch time, revenue, subs gained/lost,
  top videos). Refresh tokens are stored encrypted. Private data is only served to
  visitors unlocked with HQ_ADMIN_PASSWORD (see admin.py) and is never broadcast.

No figures are ever invented: without a data source a channel is listed by name only.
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
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable, Optional

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import JSON, BigInteger, DateTime, ForeignKey, Integer, String, Text, func, select
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from ..db import Base
from . import admin
from .models import utcnow
from .realtime import Broadcaster

log = logging.getLogger(__name__)
DATA_API = "https://www.googleapis.com/youtube/v3"
ANALYTICS_API = "https://youtubeanalytics.googleapis.com/v2/reports"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
SCOPES = [
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/yt-analytics.readonly",
    "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
    # upload drafts and schedule them (publishAt); comments for the Community Manager later
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.force-ssl",
]
STATE_COOKIE = "hq_oauth_state"


# ---------------------------------------------------------------- models

class YouTubeAccount(Base):
    """A Google sign-in that grants access to one YouTube channel's private data."""

    __tablename__ = "hq_youtube_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    label: Mapped[str] = mapped_column(String(200), default="")  # channel title(s)
    refresh_token_enc: Mapped[str] = mapped_column(Text, default="")
    access_token_enc: Mapped[str] = mapped_column(Text, default="")
    access_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_error: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    channels: Mapped[list["YouTubeChannel"]] = relationship(back_populates="account")


class YouTubeChannel(Base):
    __tablename__ = "hq_youtube_channels"

    id: Mapped[int] = mapped_column(primary_key=True)
    # What the user entered, normalised: "@handle" or a "UC…" channel id.
    query: Mapped[str] = mapped_column(String(120), unique=True)
    channel_id: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    title: Mapped[str] = mapped_column(String(200), default="")
    handle: Mapped[str] = mapped_column(String(120), default="")
    thumbnail_url: Mapped[str] = mapped_column(Text, default="")
    subscriber_count: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)  # None if hidden/unknown
    view_count: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    video_count: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    latest_videos: Mapped[list] = mapped_column(JSON, default=list)  # [{id,title,thumbnail_url,published_at}]
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    last_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_error: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    # Private (OAuth) side — never included in public payloads.
    account_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hq_youtube_accounts.id", ondelete="SET NULL"), nullable=True)
    private_stats: Mapped[Optional[dict]] = mapped_column(JSON(none_as_null=True), nullable=True)

    account: Mapped[Optional[YouTubeAccount]] = relationship(back_populates="channels")


# ---------------------------------------------------------------- input parsing

_ID = re.compile(r"^UC[\w-]{22}$")
_HANDLE = re.compile(r"^@?[\w.\-]{3,100}$")


def normalise(raw: str) -> str:
    """Accept a channel URL, @handle or channel id; return '@handle' or 'UC…'."""
    s = raw.strip()
    if "youtube.com" in s or "youtu.be" in s:
        path = urllib.parse.urlparse(s if "://" in s else "https://" + s).path.strip("/")
        parts = path.split("/")
        if parts and parts[0].startswith("@"):
            s = parts[0]
        elif len(parts) >= 2 and parts[0] == "channel":
            s = parts[1]
        else:
            raise ValueError("Use the channel's link (youtube.com/@name or youtube.com/channel/UC…)")
    s = urllib.parse.unquote(s)
    if _ID.match(s):
        return s
    if _HANDLE.match(s):
        return s if s.startswith("@") else "@" + s
    raise ValueError("That doesn't look like a YouTube channel link, @handle or channel ID")


# ---------------------------------------------------------------- configuration

_GOOGLE_KEY = re.compile(r"AIza[0-9A-Za-z_\-]{35}")


def api_key() -> str:
    """The YouTube key, picked out of however it was pasted (quotes, labels, extra text)."""
    m = _GOOGLE_KEY.search(os.environ.get("YOUTUBE_API_KEY", ""))
    return m.group(0) if m else ""


def api_key_problem() -> str:
    raw = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if raw and not _GOOGLE_KEY.search(raw):
        if "GOCSPX-" in raw:
            return ("YOUTUBE_API_KEY holds an OAuth client secret. Move it to GOOGLE_CLIENT_SECRET, "
                    "and put an API key (starts with 'AIza') here, or delete YOUTUBE_API_KEY.")
        return ("YOUTUBE_API_KEY doesn't contain a Google API key (it should start with 'AIza'). "
                "In Google Cloud: APIs & Services > Credentials > copy the API key.")
    return ""


def client_id() -> str:
    m = re.search(r"[\w\-]+\.apps\.googleusercontent\.com", os.environ.get("GOOGLE_CLIENT_ID", ""))
    return m.group(0) if m else ""


def client_secret() -> str:
    m = re.search(r"GOCSPX-[\w\-]+", os.environ.get("GOOGLE_CLIENT_SECRET", ""))
    return m.group(0) if m else os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()


def oauth_configured() -> bool:
    return bool(client_id() and client_secret())


def _fernet() -> Fernet:
    # Tokens are encrypted with a key derived from the OAuth client secret: rotating the
    # secret makes stored tokens unreadable (you simply reconnect).
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(f"hq-yt-v1:{client_secret()}".encode()).digest()))


def encrypt(s: str) -> str:
    return _fernet().encrypt(s.encode()).decode() if s else ""


def decrypt(s: str) -> str:
    if not s:
        return ""
    try:
        return _fernet().decrypt(s.encode()).decode()
    except InvalidToken:
        return ""


# ---------------------------------------------------------------- Google HTTP

# fetch(endpoint, params, token) -> JSON. endpoint: a Data API resource ("channels", …)
# or "analytics" for the YouTube Analytics reports API. Overridable for tests.
Fetcher = Callable[..., dict]
Poster = Callable[[str, dict], dict]


def _http_error(e: urllib.error.HTTPError, prefix: str) -> RuntimeError:
    try:
        body = json.loads(e.read())
        err = body.get("error")
        msg = err.get("message") if isinstance(err, dict) else f"{err}: {body.get('error_description', '')}"
    except Exception:
        msg = str(e)
    return RuntimeError(f"{prefix}: {msg}")


def http_fetch(endpoint: str, params: dict, token: Optional[str] = None) -> dict:
    base = ANALYTICS_API if endpoint == "analytics" else f"{DATA_API}/{endpoint}"
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{base}?{urllib.parse.urlencode(params)}", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise _http_error(e, "YouTube API") from None


def http_post(url: str, data: dict) -> dict:
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(),
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raise _http_error(e, "Google sign-in") from None


def _int(v: Any) -> Optional[int]:
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def _best_thumb(thumbs: dict) -> str:
    for k in ("high", "medium", "default"):
        if thumbs.get(k, {}).get("url"):
            return thumbs[k]["url"]
    return ""


def _auth(key: str, token: Optional[str]) -> tuple[dict, Optional[str]]:
    return ({} if token else {"key": key}), token


# ---------------------------------------------------------------- syncing

def apply_channel_item(ch: YouTubeChannel, it: dict) -> Optional[str]:
    """Copy a Data API channel resource onto the row; returns the uploads playlist id."""
    sn, st = it.get("snippet", {}), it.get("statistics", {})
    ch.channel_id = it.get("id")
    ch.title = sn.get("title", "") or ch.query
    ch.handle = sn.get("customUrl", "") or (ch.query if ch.query.startswith("@") else "")
    if ch.handle and not ch.handle.startswith("@"):
        ch.handle = "@" + ch.handle
    ch.thumbnail_url = _best_thumb(sn.get("thumbnails", {}))
    ch.subscriber_count = None if st.get("hiddenSubscriberCount") else _int(st.get("subscriberCount"))
    ch.view_count = _int(st.get("viewCount"))
    ch.video_count = _int(st.get("videoCount"))
    return it.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")


def sync_channel(ch: YouTubeChannel, key: str = "", fetch: Fetcher = http_fetch, token: Optional[str] = None) -> None:
    """Public stats + latest uploads, via API key or the owner's OAuth token. Raises on failure."""
    auth, tok = _auth(key, token)
    params = {"part": "snippet,statistics,contentDetails", **auth}
    if ch.channel_id or ch.query.startswith("UC"):
        params["id"] = ch.channel_id or ch.query
    else:
        params["forHandle"] = ch.query
    items = fetch("channels", params, tok).get("items") or []
    if not items:
        raise RuntimeError(f"No YouTube channel found for {ch.query}")
    uploads = apply_channel_item(ch, items[0])
    videos: list[dict] = []
    if uploads:
        pl = fetch("playlistItems", {"part": "snippet", "playlistId": uploads, "maxResults": 3, **auth}, tok)
        for v in pl.get("items") or []:
            s = v.get("snippet", {})
            vid = s.get("resourceId", {}).get("videoId")
            if vid:
                videos.append({"id": vid, "title": s.get("title", ""),
                               "thumbnail_url": _best_thumb(s.get("thumbnails", {})),
                               "published_at": s.get("publishedAt")})
    ch.latest_videos = videos
    ch.last_synced_at = utcnow()
    ch.sync_error = ""


def _report(r: dict) -> list[dict]:
    names = [h.get("name") for h in r.get("columnHeaders", [])]
    return [dict(zip(names, row)) for row in r.get("rows") or []]


def sync_private(ch: YouTubeChannel, token: str, fetch: Fetcher = http_fetch, today: Optional[date] = None) -> None:
    """Private 28-day analytics for a channel the token's owner manages."""
    end = today or date.today()
    start = end - timedelta(days=27)
    base = {"ids": "channel==MINE", "startDate": start.isoformat(), "endDate": end.isoformat()}
    core = "views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost"
    revenue: Optional[float] = None
    try:
        rows = _report(fetch("analytics", {**base, "metrics": core + ",estimatedRevenue", "currency": "ZAR"}, token))  # Rand
        if rows:
            revenue = rows[0].get("estimatedRevenue")
    except RuntimeError:
        # Not monetised / no revenue permission: fetch the rest without revenue.
        rows = _report(fetch("analytics", {**base, "metrics": core}, token))
    totals = rows[0] if rows else {}

    top = _report(fetch("analytics", {**base, "dimensions": "video", "metrics": "views,estimatedMinutesWatched",
                                      "sort": "-views", "maxResults": 5}, token))
    titles: dict[str, dict] = {}
    if top:
        vids = fetch("videos", {"part": "snippet", "id": ",".join(t["video"] for t in top)}, token)
        for v in vids.get("items") or []:
            titles[v["id"]] = {"title": v.get("snippet", {}).get("title", ""),
                               "thumbnail_url": _best_thumb(v.get("snippet", {}).get("thumbnails", {}))}
    ch.private_stats = {
        "period_days": 28, "start": start.isoformat(), "end": end.isoformat(),
        "views": _int(totals.get("views")),
        "watch_minutes": _int(totals.get("estimatedMinutesWatched")),
        "avg_view_duration_s": _int(totals.get("averageViewDuration")),
        "subscribers_gained": _int(totals.get("subscribersGained")),
        "subscribers_lost": _int(totals.get("subscribersLost")),
        "revenue": float(revenue) if revenue is not None else None,
        "top_videos": [{"id": t["video"], "views": _int(t.get("views")),
                        "watch_minutes": _int(t.get("estimatedMinutesWatched")), **titles.get(t["video"], {})}
                       for t in top],
        "updated_at": utcnow().isoformat(),
    }


def access_token(acct: YouTubeAccount, post: Poster = http_post) -> str:
    """A valid access token for the account, refreshing it when needed. Raises on failure."""
    tok = decrypt(acct.access_token_enc)
    exp = acct.access_expires_at
    if exp is not None and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if tok and exp and exp > utcnow() + timedelta(seconds=60):
        return tok
    refresh = decrypt(acct.refresh_token_enc)
    if not refresh:
        raise RuntimeError("Reconnect YouTube (sign-in expired)")
    r = post(TOKEN_URL, {"client_id": client_id(), "client_secret": client_secret(),
                         "refresh_token": refresh, "grant_type": "refresh_token"})
    acct.access_token_enc = encrypt(r["access_token"])
    acct.access_expires_at = utcnow() + timedelta(seconds=int(r.get("expires_in", 3600)))
    acct.last_error = ""
    return r["access_token"]


# ---------------------------------------------------------------- serialisation

def channel_dict(c: YouTubeChannel) -> dict[str, Any]:
    """Public view of a channel (safe for every visitor)."""
    return {
        "id": c.id, "query": c.query, "channel_id": c.channel_id, "title": c.title or c.query,
        "handle": c.handle or (c.query if c.query.startswith("@") else ""),
        "thumbnail_url": c.thumbnail_url, "subscriber_count": c.subscriber_count,
        "view_count": c.view_count, "video_count": c.video_count,
        "latest_videos": c.latest_videos or [], "sort_order": c.sort_order,
        "url": f"https://www.youtube.com/{c.query}" if c.query.startswith("@")
        else f"https://www.youtube.com/channel/{c.channel_id or c.query}",
        "last_synced_at": c.last_synced_at.isoformat() if c.last_synced_at else None,
        "sync_error": c.sync_error,
        "connected": c.account_id is not None,
    }


def state(db: Session) -> dict[str, Any]:
    rows = db.scalars(select(YouTubeChannel).order_by(YouTubeChannel.sort_order, YouTubeChannel.id))
    return {
        "api_key_configured": bool(api_key()), "api_key_problem": api_key_problem(),
        "oauth_configured": oauth_configured(), "admin_configured": bool(admin.password()),
        "connected_accounts": db.scalar(select(func.count(YouTubeAccount.id))) or 0,
        "channels": [channel_dict(c) for c in rows],
    }


def private_state(db: Session) -> dict[str, Any]:
    accounts = db.scalars(select(YouTubeAccount).order_by(YouTubeAccount.id))
    chans = db.scalars(select(YouTubeChannel).where(YouTubeChannel.private_stats.is_not(None)))
    return {
        "accounts": [{"id": a.id, "label": a.label, "last_error": a.last_error,
                      "created_at": a.created_at.isoformat() if a.created_at else None,
                      "channel_ids": [c.id for c in a.channels]} for a in accounts],
        "stats": {str(c.id): c.private_stats for c in chans if c.private_stats},
    }


# ---------------------------------------------------------------- API

router = APIRouter(prefix="/api/hq/youtube", tags=["youtube"])


class ChannelAdd(BaseModel):
    channel: str = Field(min_length=2, max_length=300, description="URL, @handle or channel id")


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


def _fetch(app: FastAPI) -> Fetcher:
    return getattr(app.state, "youtube_fetch", http_fetch)


def _post(app: FastAPI) -> Poster:
    return getattr(app.state, "google_post", http_post)


async def _sync(ch: YouTubeChannel, app: FastAPI) -> None:
    """Refresh one channel: OAuth token if it's connected, else the API key."""
    fetch, post = _fetch(app), _post(app)
    token = None
    if ch.account is not None and oauth_configured():
        try:
            token = await asyncio.to_thread(access_token, ch.account, post)
        except Exception as e:
            ch.account.last_error = str(e)[:300]
    key = api_key()
    if not token and not key:
        ch.sync_error = api_key_problem() or (
            "Connect your YouTube account or add a YOUTUBE_API_KEY to load stats")
        return
    try:
        await asyncio.to_thread(sync_channel, ch, key, fetch, token)
    except Exception as e:  # keep the channel, show why it couldn't sync
        ch.sync_error = str(e)[:300]
    if token:
        try:
            await asyncio.to_thread(sync_private, ch, token, fetch)
        except Exception as e:
            ch.account.last_error = f"Analytics: {str(e)[:280]}"


async def _push(app: FastAPI, db: Session) -> dict:
    data = state(db)
    bus: Broadcaster = app.state.hq_bus
    # Public data only; unlocked viewers refetch /private when they see this.
    await bus.broadcast({"type": "youtube.state", "youtube": data})
    return data


@router.get("")
def get_state(db: Session = Depends(_db)):
    return state(db)


@router.get("/private", dependencies=[Depends(admin.require_admin)])
def get_private(db: Session = Depends(_db)):
    return private_state(db)


@router.post("/channels", status_code=201)
async def add_channel(body: ChannelAdd, request: Request, db: Session = Depends(_db)):
    try:
        q = normalise(body.channel)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if db.scalar(select(YouTubeChannel).where(func.lower(YouTubeChannel.query) == q.lower())):
        raise HTTPException(409, "That channel is already on the wall")
    order = (db.scalar(select(func.max(YouTubeChannel.sort_order))) or 0) + 1
    ch = YouTubeChannel(query=q, sort_order=order)
    await _sync(ch, request.app)
    db.add(ch)
    db.commit()
    return await _push(request.app, db)


@router.delete("/channels/{channel_id}")
async def remove_channel(channel_id: int, request: Request, db: Session = Depends(_db)):
    ch = db.get(YouTubeChannel, channel_id)
    if ch is None:
        raise HTTPException(404, "channel not found")
    db.delete(ch)
    db.commit()
    return await _push(request.app, db)


@router.post("/refresh")
async def refresh(request: Request, db: Session = Depends(_db)):
    for ch in db.scalars(select(YouTubeChannel)):
        await _sync(ch, request.app)
    db.commit()
    return await _push(request.app, db)


# ---- Google sign-in ("Connect YouTube account")

def _redirect_uri(request: Request) -> str:
    return os.environ.get("GOOGLE_REDIRECT_URI") or str(request.url_for("youtube_oauth_callback"))


@router.get("/oauth/start", dependencies=[Depends(admin.require_admin)])
def oauth_start(request: Request):
    if not oauth_configured():
        raise HTTPException(503, "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server first")
    state_tok = secrets.token_urlsafe(24)
    url = AUTH_URL + "?" + urllib.parse.urlencode({
        "client_id": client_id(), "redirect_uri": _redirect_uri(request), "response_type": "code",
        "scope": " ".join(SCOPES), "access_type": "offline", "prompt": "consent select_account",
        "include_granted_scopes": "true", "state": state_tok,
    })
    resp = RedirectResponse(url, status_code=302)
    resp.set_cookie(STATE_COOKIE, state_tok, max_age=600, httponly=True,
                    secure=request.url.scheme == "https", samesite="lax", path="/")
    return resp


def _back(result: str, reason: str = "") -> RedirectResponse:
    q = {"youtube": result}
    if reason:
        q["reason"] = re.sub(r"[^\w .,:'()\-]", "", reason)[:160]
    resp = RedirectResponse("/?" + urllib.parse.urlencode(q), status_code=302)
    resp.delete_cookie(STATE_COOKIE, path="/")
    return resp


@router.get("/oauth/callback", name="youtube_oauth_callback")
async def oauth_callback(request: Request, code: str = "", state: str = "", error: str = "",
                         db: Session = Depends(_db)):
    if error:
        return _back("error", "Google sign-in was cancelled" if error == "access_denied" else error)
    expected = request.cookies.get(STATE_COOKIE, "")
    if not code or not expected or not secrets.compare_digest(expected, state):
        return _back("error", "Sign-in expired or came from somewhere else. Please try again.")
    if not admin.is_admin(request):
        return _back("error", "Unlock with the HQ password first")
    app = request.app
    try:
        tok = await asyncio.to_thread(_post(app), TOKEN_URL, {
            "code": code, "client_id": client_id(), "client_secret": client_secret(),
            "redirect_uri": _redirect_uri(request), "grant_type": "authorization_code"})
        access = tok["access_token"]
        mine = await asyncio.to_thread(_fetch(app), "channels",
                                       {"part": "snippet,statistics,contentDetails", "mine": "true"}, access)
    except Exception as e:
        return _back("error", str(e))
    items = mine.get("items") or []
    if not items:
        return _back("error", "That Google account has no YouTube channel. Pick the account (or brand account) that owns it.")

    # Reconnecting a channel (e.g. to grant new permissions) updates its existing connection
    # instead of creating a second one, so the old record can't later revoke the new grant.
    ids = [i.get("id") for i in items]
    acct = db.scalar(select(YouTubeAccount).join(YouTubeChannel, YouTubeChannel.account_id == YouTubeAccount.id)
                     .where(YouTubeChannel.channel_id.in_(ids)).limit(1))
    if acct is None:
        acct = YouTubeAccount()
        db.add(acct)
    acct.label = ", ".join(i.get("snippet", {}).get("title", "") for i in items)[:200]
    if tok.get("refresh_token"):
        acct.refresh_token_enc = encrypt(tok["refresh_token"])
    acct.access_token_enc = encrypt(access)
    acct.access_expires_at = utcnow() + timedelta(seconds=int(tok.get("expires_in", 3600)))
    acct.last_error = ""
    order = db.scalar(select(func.max(YouTubeChannel.sort_order))) or 0
    for it in items:
        cid = it.get("id")
        handle = (it.get("snippet", {}).get("customUrl") or "").lower()
        handle = handle if handle.startswith("@") or not handle else "@" + handle
        ch = db.scalar(select(YouTubeChannel).where(
            (YouTubeChannel.channel_id == cid) | (YouTubeChannel.query == cid)
            | (func.lower(YouTubeChannel.query) == handle)))
        if ch is None:
            order += 1
            ch = YouTubeChannel(query=cid, sort_order=order)
            db.add(ch)
        ch.account = acct
        await _sync(ch, app)
    db.commit()
    await _push(app, db)
    return _back("connected")


@router.delete("/accounts/{account_id}", dependencies=[Depends(admin.require_admin)])
async def disconnect(account_id: int, request: Request, db: Session = Depends(_db)):
    acct = db.get(YouTubeAccount, account_id)
    if acct is None:
        raise HTTPException(404, "account not found")
    refresh_tok = decrypt(acct.refresh_token_enc)
    if refresh_tok:
        try:  # best effort: tell Google to revoke access
            await asyncio.to_thread(_post(request.app), REVOKE_URL, {"token": refresh_tok})
        except Exception:
            pass
    for ch in list(acct.channels):
        ch.account = None
        ch.private_stats = None
    db.delete(acct)
    db.commit()
    await _push(request.app, db)
    return private_state(db)


async def refresher(app: FastAPI, minutes: float) -> None:
    """Background refresh of channel stats while a data source is configured."""
    while True:
        await asyncio.sleep(max(60.0, minutes * 60))
        if not api_key() and not oauth_configured():
            continue
        try:
            with app.state.Session() as db:
                for ch in db.scalars(select(YouTubeChannel)):
                    await _sync(ch, app)
                db.commit()
                await _push(app, db)
        except Exception:
            log.exception("youtube refresh failed")
