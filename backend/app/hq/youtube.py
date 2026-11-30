"""YouTube channels shown on the YouTube Studio's channel wall.

Channels are saved in the database. When YOUTUBE_API_KEY is set, their public stats,
avatar and latest uploads are pulled from the YouTube Data API v3 (on add, on demand,
and every YOUTUBE_REFRESH_MIN minutes). Without a key, channels are still listed by
handle and the wall says stats need a key; no figures are ever invented.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import JSON, BigInteger, DateTime, Integer, String, Text, func, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..db import Base
from .models import utcnow
from .realtime import Broadcaster

log = logging.getLogger(__name__)
API = "https://www.googleapis.com/youtube/v3"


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


# ---------------------------------------------------------------- YouTube API

Fetcher = Callable[[str, dict], dict]


def http_fetch(endpoint: str, params: dict) -> dict:
    url = f"{API}/{endpoint}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read())["error"]["message"]
        except Exception:
            msg = str(e)
        raise RuntimeError(f"YouTube API: {msg}") from e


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


def sync_channel(ch: YouTubeChannel, api_key: str, fetch: Fetcher = http_fetch) -> None:
    """Fill a channel row from the YouTube API. Raises on failure."""
    params = {"part": "snippet,statistics,contentDetails", "key": api_key}
    if ch.query.startswith("UC"):
        params["id"] = ch.query
    else:
        params["forHandle"] = ch.query
    items = fetch("channels", params).get("items") or []
    if not items:
        raise RuntimeError(f"No YouTube channel found for {ch.query}")
    it = items[0]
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

    uploads = it.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    videos: list[dict] = []
    if uploads:
        pl = fetch("playlistItems", {"part": "snippet", "playlistId": uploads, "maxResults": 3, "key": api_key})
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


# ---------------------------------------------------------------- serialisation

def channel_dict(c: YouTubeChannel) -> dict[str, Any]:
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
    }


_GOOGLE_KEY = re.compile(r"AIza[0-9A-Za-z_\-]{35}")


def api_key() -> str:
    """The YouTube key, picked out of however it was pasted (quotes, labels, extra text)."""
    raw = os.environ.get("YOUTUBE_API_KEY", "")
    m = _GOOGLE_KEY.search(raw)
    return m.group(0) if m else raw.strip()


def api_key_problem() -> str:
    """Password-free hint when the configured value can't be a Google API key."""
    raw = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if not raw:
        return ""
    if not _GOOGLE_KEY.search(raw):
        return ("YOUTUBE_API_KEY doesn't contain a Google API key (it should start with 'AIza'). "
                "In Google Cloud: APIs & Services > Credentials > copy the API key.")
    return ""


def state(db: Session) -> dict[str, Any]:
    rows = db.scalars(select(YouTubeChannel).order_by(YouTubeChannel.sort_order, YouTubeChannel.id))
    return {"api_key_configured": bool(api_key()), "api_key_problem": api_key_problem(),
            "channels": [channel_dict(c) for c in rows]}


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


def _fetcher(request: Request) -> Fetcher:
    return getattr(request.app.state, "youtube_fetch", http_fetch)


async def _sync(ch: YouTubeChannel, fetch: Fetcher) -> None:
    key = api_key()
    if not key:
        ch.sync_error = "Add a YOUTUBE_API_KEY to load live stats"
        return
    if api_key_problem():
        ch.sync_error = api_key_problem()
        return
    try:
        await asyncio.to_thread(sync_channel, ch, key, fetch)
    except Exception as e:  # keep the channel, show why it couldn't sync
        ch.sync_error = str(e)[:300]


async def _push(request_app: FastAPI, db: Session) -> dict:
    data = state(db)
    bus: Broadcaster = request_app.state.hq_bus
    await bus.broadcast({"type": "youtube.state", "youtube": data})
    return data


@router.get("")
def get_state(db: Session = Depends(_db)):
    return state(db)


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
    await _sync(ch, _fetcher(request))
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
        await _sync(ch, _fetcher(request))
    db.commit()
    return await _push(request.app, db)


async def refresher(app: FastAPI, minutes: float) -> None:
    """Background refresh of channel stats while an API key is configured."""
    while True:
        await asyncio.sleep(max(60.0, minutes * 60))
        if not api_key():
            continue
        try:
            with app.state.Session() as db:
                fetch = getattr(app.state, "youtube_fetch", http_fetch)
                for ch in db.scalars(select(YouTubeChannel)):
                    await _sync(ch, fetch)
                db.commit()
                await _push(app, db)
        except Exception:
            log.exception("youtube refresh failed")
