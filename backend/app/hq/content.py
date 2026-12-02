"""Content queue + our own publishing scheduler.

Flow
  1. A production run (the weekend Claude task) uploads each video to YouTube as a PRIVATE
     draft and registers it here (POST /api/hq/content) with its facts, sport and athlete.
     The owner's rules are enforced at this point (see RULES).
  2. The owner reviews drafts in the YouTube Publisher room and approves (optionally moving
     the time) or rejects them.
  3. On approval the HQ sets YouTube's own `publishAt` on the private video, so YouTube
     publishes it on time even while this free server sleeps.
  4. Posting times are an experiment: each channel has a plan of candidate times that the
     scheduler rotates across days; views at 24h/72h are collected and averaged per time.

Everything here is private to the owner (HQ password) or agents (X-HQ-Password header).
"""
from __future__ import annotations

import asyncio
import json
import re
import urllib.error
import urllib.request
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Callable, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, func, select
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from ..db import Base
from . import memory, youtube
from .models import utcnow

# ---------------------------------------------------------------- the owner's rules

TOP_SPORTS = [
    "football", "cricket", "basketball", "tennis", "field hockey", "volleyball", "table tennis",
    "baseball", "golf", "rugby", "american football", "formula 1", "boxing", "mma", "athletics",
]
SPORT_ALIASES = {
    "soccer": "football", "hockey": "field hockey", "f1": "formula 1", "nfl": "american football",
    "ufc": "mma", "mixed martial arts": "mma", "track and field": "athletics", "nba": "basketball",
    "rugby union": "rugby", "rugby league": "rugby", "ping pong": "table tennis", "motorsport": "formula 1",
}
MAX_PER_ATHLETE_PER_MONTH = 2
RULED_CHANNELS = {"@thesportsgame-0"}  # sports rules apply to The Sports Game
OPEN_STATUSES = ("draft", "approved", "scheduled", "published")


def norm_sport(s: str) -> str:
    s = (s or "").strip().lower()
    return SPORT_ALIASES.get(s, s)


def norm_athlete(s: str) -> str:
    return " ".join((s or "").strip().lower().split())


# ---------------------------------------------------------------- models

class PostingPlan(Base):
    """Candidate posting times for a channel and content kind (short|video)."""

    __tablename__ = "hq_posting_plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    channel_id: Mapped[int] = mapped_column(ForeignKey("hq_youtube_channels.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(10), default="short")
    times: Mapped[list] = mapped_column(JSON, default=list)  # ["07:00", "12:30", ...] local time
    per_day: Mapped[int] = mapped_column(Integer, default=1)
    tz: Mapped[str] = mapped_column(String(60), default="Africa/Johannesburg")
    mode: Mapped[str] = mapped_column(String(12), default="experiment")  # experiment | fixed
    experiment_start: Mapped[Optional[date]] = mapped_column(nullable=True)


class ContentItem(Base):
    __tablename__ = "hq_content"

    id: Mapped[int] = mapped_column(primary_key=True)
    channel_id: Mapped[int] = mapped_column(ForeignKey("hq_youtube_channels.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10), default="short")
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    tags: Mapped[list] = mapped_column(JSON, default=list)
    sport: Mapped[str] = mapped_column(String(40), default="")
    athletes: Mapped[list] = mapped_column(JSON, default=list)  # normalised names
    facts: Mapped[list] = mapped_column(JSON, default=list)  # [{fact, answer?, sources: [url, url]}]
    youtube_video_id: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    preview_jpeg: Mapped[str] = mapped_column(Text, default="")  # small data: URL
    status: Mapped[str] = mapped_column(String(12), default="draft", index=True)
    publish_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    slot: Mapped[str] = mapped_column(String(5), default="")  # local HH:MM it was scheduled for
    error: Mapped[str] = mapped_column(Text, default="")
    stats: Mapped[dict] = mapped_column(JSON, default=dict)  # {"h24": {...}, "h72": {...}}
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    tiktok_status: Mapped[str] = mapped_column(String(30), default="")  # "" | sent_to_inbox | failed: ...
    tiktok_publish_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    channel = relationship(youtube.YouTubeChannel)


# ---------------------------------------------------------------- slots

DEFAULT_TIMES = ["07:00", "12:30", "17:00", "20:00"]


def get_plan(db: Session, ch: youtube.YouTubeChannel, kind: str) -> PostingPlan:
    p = db.scalar(select(PostingPlan).where(PostingPlan.channel_id == ch.id, PostingPlan.kind == kind))
    if p is None:
        p = PostingPlan(channel_id=ch.id, kind=kind, times=list(DEFAULT_TIMES), per_day=1,
                        experiment_start=date.today())
        db.add(p)
        db.flush()
    return p


def _parse_hhmm(s: str) -> time:
    h, m = s.split(":")
    return time(int(h), int(m))


def slot_times_for_day(plan: PostingPlan, day: date) -> list[str]:
    """Times used on a given day. Experiment mode rotates the candidates across days so
    each time is tested on different weekdays; fixed mode uses the first `per_day` times."""
    times = sorted(plan.times or DEFAULT_TIMES)
    n = max(1, min(plan.per_day, len(times)))
    if plan.mode != "experiment":
        return times[:n]
    start = plan.experiment_start or day
    offset = (day - start).days
    return [times[(offset * n + i) % len(times)] for i in range(n)]


def next_free_slots(db: Session, ch: youtube.YouTubeChannel, kind: str, count: int,
                    after: Optional[datetime] = None) -> list[dict]:
    """The next `count` unused slots for a channel (as UTC datetimes + local time label)."""
    plan = get_plan(db, ch, kind)
    tz = ZoneInfo(plan.tz)
    now = (after or utcnow()).astimezone(tz)
    taken = {
        _aware(c.publish_at).astimezone(timezone.utc).replace(second=0, microsecond=0)
        for c in db.scalars(select(ContentItem).where(
            ContentItem.channel_id == ch.id, ContentItem.kind == kind, ContentItem.publish_at.is_not(None),
            ContentItem.status.in_(OPEN_STATUSES)))
        if c.publish_at is not None
    }
    out: list[dict] = []
    day = now.date()
    for _ in range(120):
        for t in slot_times_for_day(plan, day):
            local = datetime.combine(day, _parse_hhmm(t), tz)
            utc = local.astimezone(timezone.utc)
            if local > now + timedelta(minutes=30) and utc not in taken:
                out.append({"publish_at": utc.isoformat(), "local": local.strftime("%a %d %b %H:%M"), "slot": t})
                taken.add(utc)
                if len(out) >= count:
                    return out
        day += timedelta(days=1)
    return out


# ---------------------------------------------------------------- rules

def check_rules(db: Session, ch: youtube.YouTubeChannel, sport: str, athletes: list[str],
                when: Optional[datetime], exclude_id: Optional[int] = None) -> list[str]:
    """Reasons a piece of content breaks the owner's rules (empty list = OK)."""
    if (ch.handle or ch.query).lower() not in RULED_CHANNELS:
        return []
    problems: list[str] = []
    s = norm_sport(sport)
    if s not in TOP_SPORTS:
        problems.append(f"'{sport}' is not one of the top 15 sports ({', '.join(TOP_SPORTS)})")
    month = (when or utcnow()).astimezone(ZoneInfo("Africa/Johannesburg"))
    start = datetime(month.year, month.month, 1, tzinfo=month.tzinfo)
    end = datetime(month.year + (month.month == 12), month.month % 12 + 1, 1, tzinfo=month.tzinfo)
    rows = list(db.scalars(select(ContentItem).where(
        ContentItem.channel_id == ch.id, ContentItem.status.in_(OPEN_STATUSES))))
    for name in {norm_athlete(a) for a in athletes if a.strip()}:
        used = 0
        for c in rows:
            if c.id == exclude_id or name not in (c.athletes or []):
                continue
            ref = c.publish_at or c.created_at
            if ref.tzinfo is None:
                ref = ref.replace(tzinfo=timezone.utc)
            if start <= ref.astimezone(start.tzinfo) < end:
                used += 1
        if used >= MAX_PER_ATHLETE_PER_MONTH:
            problems.append(f"{name.title()} already appears in {used} videos in {month:%B %Y} (max {MAX_PER_ATHLETE_PER_MONTH})")
    return problems


# ---------------------------------------------------------------- YouTube calls

# json_call(method, url, body, token) -> dict ; overridable in tests via app.state.youtube_json
JsonCaller = Callable[[str, str, Optional[dict], str], dict]


def http_json(method: str, url: str, body: Optional[dict], token: str) -> dict:
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raise youtube._http_error(e, "YouTube API") from None


def _caller(app) -> JsonCaller:
    return getattr(app.state, "youtube_json", http_json)


async def _token_for(ch: youtube.YouTubeChannel, app) -> str:
    if ch.account is None:
        raise HTTPException(409, f"{ch.title} isn't connected. Connect it in the YouTube Studio first.")
    return await asyncio.to_thread(youtube.access_token, ch.account, youtube._post(app))


async def schedule_on_youtube(item: ContentItem, app) -> None:
    """Keep the video private and let YouTube publish it at publish_at."""
    tok = await _token_for(item.channel, app)
    when = _aware(item.publish_at).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    await asyncio.to_thread(_caller(app), "PUT", f"{youtube.DATA_API}/videos?part=status", {
        "id": item.youtube_video_id,
        "status": {"privacyStatus": "private", "publishAt": when, "selfDeclaredMadeForKids": False,
                   "embeddable": True, "publicStatsViewable": True},
    }, tok)


async def set_privacy(item: ContentItem, app, privacy: str) -> None:
    """Change a draft's YouTube visibility (private / unlisted) without scheduling it."""
    tok = await _token_for(item.channel, app)
    await asyncio.to_thread(_caller(app), "PUT", f"{youtube.DATA_API}/videos?part=status", {
        "id": item.youtube_video_id,
        "status": {"privacyStatus": privacy, "selfDeclaredMadeForKids": False, "embeddable": True},
    }, tok)


# ---------------------------------------------------------------- API

router = APIRouter(prefix="/api/hq/content", tags=["content"])


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


def _channel(db: Session, ref: str) -> youtube.YouTubeChannel:
    """Find a channel by id, @handle or UC id."""
    q = select(youtube.YouTubeChannel)
    if str(ref).isdigit():
        ch = db.get(youtube.YouTubeChannel, int(ref))
    else:
        r = ref.lower() if ref.startswith("@") else ref
        ch = db.scalar(q.where((func.lower(youtube.YouTubeChannel.handle) == r) | (func.lower(youtube.YouTubeChannel.query) == r)
                               | (youtube.YouTubeChannel.channel_id == ref)))
    if ch is None:
        raise HTTPException(404, f"channel '{ref}' not found")
    return ch


def tiktok_caption(c: ContentItem) -> str:
    sport = re.sub(r"[^a-z0-9]", "", (c.sport or "sports").lower())
    tags = ["#sportsquiz", "#guesstheplayer", f"#{sport}", "#trivia", "#fyp"]
    return f"{c.title} 🔥 Comment your score! " + " ".join(dict.fromkeys(tags))


def item_dict(c: ContentItem, tzname: str = "Africa/Johannesburg") -> dict[str, Any]:
    tz = ZoneInfo(tzname)
    return {
        "id": c.id, "channel_id": c.channel_id, "channel": c.channel.title if c.channel else "",
        "kind": c.kind, "title": c.title, "description": c.description, "tags": c.tags or [],
        "sport": c.sport, "athletes": c.athletes or [], "facts": c.facts or [],
        "youtube_video_id": c.youtube_video_id, "preview_jpeg": c.preview_jpeg, "status": c.status,
        "publish_at": _aware(c.publish_at).isoformat() if c.publish_at else None,
        "publish_local": _aware(c.publish_at).astimezone(tz).strftime("%a %d %b %H:%M") if c.publish_at else "",
        "slot": c.slot, "error": c.error, "stats": c.stats or {},
        "tiktok_status": c.tiktok_status or "", "tiktok_caption": tiktok_caption(c),
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


class ContentIn(BaseModel):
    channel: str = Field(description="channel id, @handle or UC id")
    kind: str = Field(default="short", pattern="^(short|video)$")
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=5000)
    tags: list[str] = Field(default_factory=list, max_length=40)
    sport: str = ""
    athletes: list[str] = Field(default_factory=list, max_length=20)
    facts: list[dict] = Field(default_factory=list, max_length=30)
    youtube_video_id: Optional[str] = Field(default=None, max_length=20)
    preview_jpeg: str = Field(default="", max_length=400_000)
    publish_at: Optional[datetime] = None  # proposed slot (else next free slot)


class Approve(BaseModel):
    publish_at: Optional[datetime] = None  # override the proposed time


class ContentPatch(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=5000)
    tags: Optional[list[str]] = None
    publish_at: Optional[datetime] = None


class TikTokResult(BaseModel):
    status: str = Field(max_length=300)
    publish_id: Optional[str] = Field(default=None, max_length=80)


class PlanIn(BaseModel):
    times: list[str] = Field(min_length=1, max_length=12)
    per_day: int = Field(default=1, ge=1, le=6)
    mode: str = Field(default="experiment", pattern="^(experiment|fixed)$")
    restart_experiment: bool = False


def _aware(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@router.get("", dependencies=[Depends(memory.require_access)])
def list_content(channel: str = "", status: str = "", db: Session = Depends(_db)):
    # YouTube publishes scheduled videos itself at publishAt; show them as published once due.
    now = utcnow()
    due = [c for c in db.scalars(select(ContentItem).where(ContentItem.status == "scheduled"))
           if c.publish_at is not None and _aware(c.publish_at) <= now]
    for c in due:
        c.status = "published"
    if due:
        db.commit()
    q = select(ContentItem)
    if channel:
        q = q.where(ContentItem.channel_id == _channel(db, channel).id)
    if status:
        q = q.where(ContentItem.status.in_(status.split(",")))
    rows = db.scalars(q.order_by(ContentItem.publish_at.is_(None), ContentItem.publish_at, ContentItem.id))
    return [item_dict(c) for c in rows]


@router.get("/rules", dependencies=[Depends(memory.require_access)])
def rules_check(channel: str, sport: str = "", athletes: str = "", when: Optional[datetime] = None,
                db: Session = Depends(_db)):
    """Lets the production run check a topic before making a video."""
    ch = _channel(db, channel)
    names = [a for a in athletes.split(",") if a.strip()]
    problems = check_rules(db, ch, sport, names, _aware(when))
    return {"ok": not problems, "problems": problems, "top_sports": TOP_SPORTS,
            "max_per_athlete_per_month": MAX_PER_ATHLETE_PER_MONTH}


@router.get("/slots", dependencies=[Depends(memory.require_access)])
def slots(channel: str, kind: str = "short", count: int = 7, db: Session = Depends(_db)):
    ch = _channel(db, channel)
    out = next_free_slots(db, ch, kind, max(1, min(count, 50)))
    db.commit()
    return out


@router.post("", status_code=201, dependencies=[Depends(memory.require_access)])
def create_content(body: ContentIn, db: Session = Depends(_db)):
    ch = _channel(db, body.channel)
    when = _aware(body.publish_at)
    if when is None:
        nxt = next_free_slots(db, ch, body.kind, 1)
        when = datetime.fromisoformat(nxt[0]["publish_at"]) if nxt else None
    problems = check_rules(db, ch, body.sport, body.athletes, when)
    if problems:
        raise HTTPException(409, "; ".join(problems))
    plan = get_plan(db, ch, body.kind)
    c = ContentItem(channel_id=ch.id, kind=body.kind, title=body.title, description=body.description,
                    tags=body.tags, sport=norm_sport(body.sport),
                    athletes=sorted({norm_athlete(a) for a in body.athletes if a.strip()}),
                    facts=body.facts, youtube_video_id=body.youtube_video_id, preview_jpeg=body.preview_jpeg,
                    status="draft", publish_at=when,
                    slot=when.astimezone(ZoneInfo(plan.tz)).strftime("%H:%M") if when else "")
    db.add(c)
    db.flush()
    memory.remember(db, title=f"Draft ready for approval: {c.title}", kind="note",
                    content=f"{ch.title} · {c.kind} · planned {item_dict(c)['publish_local']}",
                    tags=[ch.title, "content"], source_key=f"content:{c.id}")
    db.commit()
    return item_dict(c)


@router.patch("/{item_id}", dependencies=[Depends(memory.require_access)])
def update_content(item_id: int, body: ContentPatch, db: Session = Depends(_db)):
    c = db.get(ContentItem, item_id)
    if c is None:
        raise HTTPException(404, "not found")
    if c.status not in ("draft", "approved"):
        raise HTTPException(409, f"can't edit a {c.status} item here; change it in YouTube Studio")
    for f in ("title", "description", "tags"):
        v = getattr(body, f)
        if v is not None:
            setattr(c, f, v)
    if body.publish_at is not None:
        c.publish_at = _aware(body.publish_at)
        c.slot = c.publish_at.astimezone(ZoneInfo(get_plan(db, c.channel, c.kind).tz)).strftime("%H:%M")
    db.commit()
    return item_dict(c)


@router.post("/{item_id}/approve", dependencies=[Depends(memory.require_access)])
async def approve(item_id: int, body: Approve, request: Request, db: Session = Depends(_db)):
    c = db.get(ContentItem, item_id)
    if c is None:
        raise HTTPException(404, "not found")
    if c.status not in ("draft", "approved", "scheduled"):  # scheduled -> reschedule
        raise HTTPException(409, f"already {c.status}")
    c.publish_at = _aware(body.publish_at) if body.publish_at is not None else _aware(c.publish_at)
    if c.publish_at is None:
        c.publish_at = datetime.fromisoformat(next_free_slots(db, c.channel, c.kind, 1)[0]["publish_at"])
    if c.publish_at < utcnow() + timedelta(minutes=15):
        raise HTTPException(422, "Pick a time at least 15 minutes from now")
    problems = check_rules(db, c.channel, c.sport, c.athletes, c.publish_at, exclude_id=c.id)
    if problems:
        raise HTTPException(409, "; ".join(problems))
    c.slot = c.publish_at.astimezone(ZoneInfo(get_plan(db, c.channel, c.kind).tz)).strftime("%H:%M")
    c.status, c.approved_at, c.error = "approved", utcnow(), ""
    if c.youtube_video_id:
        try:
            await schedule_on_youtube(c, request.app)
            c.status = "scheduled"
        except HTTPException:
            raise
        except Exception as e:  # keep it approved; show why YouTube refused
            c.error = str(e)[:300]
    else:
        c.error = "No YouTube video attached yet"
    memory.remember(db, title=f"Approved: {c.title}", kind="note",
                    content=f"{c.channel.title} · {c.status} for {item_dict(c)['publish_local']}",
                    tags=[c.channel.title, "content"], source_key=f"content-approved:{c.id}")
    db.commit()
    return item_dict(c)


@router.post("/{item_id}/preview", dependencies=[Depends(memory.require_access)])
async def preview(item_id: int, request: Request, db: Session = Depends(_db)):
    """Make a draft watchable inside the HQ: YouTube won't play private videos in an embed, so the
    draft becomes unlisted (only people with the link can see it; never listed on the channel).
    Approving sets it back to private + publishAt; declining sets it back to private."""
    c = db.get(ContentItem, item_id)
    if c is None:
        raise HTTPException(404, "not found")
    if not c.youtube_video_id:
        raise HTTPException(409, "No YouTube video attached yet")
    if c.status == "draft":
        try:
            await set_privacy(c, request.app, "unlisted")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(502, f"YouTube refused: {str(e)[:200]}")
    # what YouTube itself will show (title, description, tags); fall back to the HQ's copy
    title, description, tags = c.title, c.description, list(c.tags or [])
    try:
        tok = await _token_for(c.channel, request.app)
        got = await asyncio.to_thread(_caller(request.app), "GET", f"{youtube.DATA_API}/videos?part=snippet&id={c.youtube_video_id}", None, tok)
        sn = ((got or {}).get("items") or [{}])[0].get("snippet") or {}
        title, description, tags = sn.get("title") or title, sn.get("description") or description, sn.get("tags") or tags
    except Exception:
        pass
    return {"id": c.id, "video_id": c.youtube_video_id, "playable": c.status == "draft",
            "title": title, "description": description, "tags": tags}


@router.post("/{item_id}/reject", dependencies=[Depends(memory.require_access)])
async def reject(item_id: int, request: Request, db: Session = Depends(_db)):
    c = db.get(ContentItem, item_id)
    if c is None:
        raise HTTPException(404, "not found")
    if c.status in ("scheduled", "published"):
        raise HTTPException(409, "already scheduled on YouTube; unschedule it in YouTube Studio")
    c.status = "rejected"
    if c.youtube_video_id:  # a draft opened for review may be unlisted: hide it again
        try:
            await set_privacy(c, request.app, "private")
        except Exception:
            pass
    db.commit()
    return item_dict(c)


@router.get("/plan", dependencies=[Depends(memory.require_access)])
def read_plan(channel: str, kind: str = "short", db: Session = Depends(_db)):
    ch = _channel(db, channel)
    p = get_plan(db, ch, kind)
    db.commit()
    return {"channel_id": ch.id, "kind": kind, "times": p.times, "per_day": p.per_day, "mode": p.mode,
            "tz": p.tz, "experiment_start": p.experiment_start.isoformat() if p.experiment_start else None}


@router.put("/plan", dependencies=[Depends(memory.require_access)])
def write_plan(channel: str, body: PlanIn, kind: str = "short", db: Session = Depends(_db)):
    ch = _channel(db, channel)
    try:
        times = sorted({_parse_hhmm(t.strip()).strftime("%H:%M") for t in body.times})
    except Exception:
        raise HTTPException(422, "Times must look like 07:00 or 19:30")
    p = get_plan(db, ch, kind)
    p.times, p.per_day, p.mode = times, body.per_day, body.mode
    if body.restart_experiment or p.experiment_start is None:
        p.experiment_start = date.today()
    db.commit()
    return read_plan(channel, kind, db)


@router.get("/experiment", dependencies=[Depends(memory.require_access)])
def experiment(channel: str, kind: str = "short", db: Session = Depends(_db)):
    """Average views per posting time (24h and 72h after publishing)."""
    ch = _channel(db, channel)
    rows: dict[str, dict] = {}
    for c in db.scalars(select(ContentItem).where(ContentItem.channel_id == ch.id, ContentItem.kind == kind,
                                                   ContentItem.status.in_(("scheduled", "published")))):
        r = rows.setdefault(c.slot or "?", {"slot": c.slot or "?", "videos": 0, "h24": [], "h72": []})
        r["videos"] += 1
        for k in ("h24", "h72"):
            v = (c.stats or {}).get(k, {}).get("views")
            if v is not None:
                r[k].append(v)
    out = []
    for r in sorted(rows.values(), key=lambda x: x["slot"]):
        out.append({"slot": r["slot"], "videos": r["videos"],
                    "avg_views_24h": round(sum(r["h24"]) / len(r["h24"])) if r["h24"] else None,
                    "avg_views_72h": round(sum(r["h72"]) / len(r["h72"])) if r["h72"] else None,
                    "measured_24h": len(r["h24"]), "measured_72h": len(r["h72"])})
    best = max((x for x in out if x["avg_views_24h"] is not None), key=lambda x: x["avg_views_24h"], default=None)
    return {"slots": out, "best_24h": best["slot"] if best else None}


async def collect_stats(db: Session, app) -> int:
    """Mark published items and snapshot their views at 24h / 72h. Returns snapshots taken."""
    now = utcnow()
    taken = 0
    items = list(db.scalars(select(ContentItem).where(ContentItem.status.in_(("scheduled", "published")),
                                                      ContentItem.youtube_video_id.is_not(None))))
    for c in items:
        pub = _aware(c.publish_at)
        if pub is None or pub > now:
            continue
        c.status = "published"
        due = [k for k, hrs in (("h24", 24), ("h72", 72)) if now >= pub + timedelta(hours=hrs) and k not in (c.stats or {})]
        if not due:
            continue
        try:
            tok = await _token_for(c.channel, app)
            r = await asyncio.to_thread(youtube._fetch(app), "videos", {"part": "statistics", "id": c.youtube_video_id}, tok)
            st = (r.get("items") or [{}])[0].get("statistics", {})
            snap = {"views": youtube._int(st.get("viewCount")), "likes": youtube._int(st.get("likeCount")),
                    "comments": youtube._int(st.get("commentCount")), "at": now.isoformat()}
            stats = dict(c.stats or {})
            for k in due:
                stats[k] = snap
                taken += 1
            c.stats = stats
        except Exception as e:
            c.error = f"stats: {str(e)[:200]}"
    db.commit()
    return taken


@router.post("/collect-stats", dependencies=[Depends(memory.require_access)])
async def collect(request: Request, db: Session = Depends(_db)):
    return {"snapshots": await collect_stats(db, request.app)}


@router.post("/{item_id}/tiktok", dependencies=[Depends(memory.require_access)])
def record_tiktok(item_id: int, body: TikTokResult, db: Session = Depends(_db)):
    """Production reports what happened when the video was sent to the linked TikTok account."""
    c = db.get(ContentItem, item_id)
    if c is None:
        raise HTTPException(404, "not found")
    c.tiktok_status, c.tiktok_publish_id = body.status[:30] if not body.status.startswith("failed") else "failed", body.publish_id
    if body.status.startswith("failed"):
        c.error = ("TikTok: " + body.status[7:].strip(": "))[:300]
    db.commit()
    return item_dict(c)


@router.get("/tiktok-token", dependencies=[Depends(memory.require_access)])
async def tiktok_token(channel: str, request: Request, db: Session = Depends(_db)):
    """Token for the TikTok account linked to this YouTube channel (for production uploads)."""
    from . import tiktok
    ch = _channel(db, channel)
    a = tiktok.linked_account(db, ch.id)
    if a is None:
        raise HTTPException(404, f"No TikTok account is linked to {ch.title}")
    if not a.refresh_token_enc:
        raise HTTPException(409, f"{a.handle} isn't connected. Press Connect TikTok first.")
    if "video.upload" not in (a.scope or "").split(","):
        raise HTTPException(409, f"{a.handle} hasn't allowed video uploads yet. Reconnect it in TikTok Posting.")
    tok = await asyncio.to_thread(tiktok.access_token, a, tiktok._call(request.app))
    db.commit()
    return {"access_token": tok, "handle": a.handle}


@router.get("/upload-token", dependencies=[Depends(memory.require_access)])
async def upload_token(channel: str, request: Request, db: Session = Depends(_db)):
    """Short-lived access token so a production run can upload a private draft video."""
    ch = _channel(db, channel)
    tok = await _token_for(ch, request.app)
    db.commit()
    return {"access_token": tok, "channel_id": ch.channel_id, "expires_in_s": 3000}
