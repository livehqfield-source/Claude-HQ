"""Domain logic + serialisation for the HQ. Pure DB work, no I/O to clients."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from . import tiktok, youtube
from .models import Agent, AgentPosition, Room, RoomActivity, RoomEvent, Workstation, utcnow

DEFAULT_ROOM = "open-office"
OPEN_STATUSES = ("queued", "active")
AGENT_PALETTE = [
    "#4dd8ff", "#ffd84d", "#7dff6a", "#ff7ad9", "#ff9f43", "#b38cff",
    "#5cffc8", "#ff5c7a", "#9fd3ff", "#e8ff5c", "#ffa8f0", "#6af0ff",
]


def _iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# ---------------------------------------------------------------- serialisers

def room_dict(room: Room) -> dict[str, Any]:
    return {
        "id": room.id, "slug": room.slug, "name": room.name, "purpose": room.purpose,
        "color": room.color, "accent_color": room.accent_color,
        "x": room.x, "y": room.y or 0.0, "z": room.z, "width": room.width, "depth": room.depth,
        "door_side": room.door_side, "extra_doors": list(room.extra_doors or []),
        "sort_order": room.sort_order,
        "workstations": [
            {"id": w.id, "room_id": w.room_id, "label": w.label, "kind": w.kind,
             "x": w.x, "z": w.z, "rotation": w.rotation}
            for w in room.workstations
        ],
        "assets": [
            {"id": a.id, "kind": a.kind, "x": a.x, "z": a.z, "rotation": a.rotation,
             "scale": a.scale, "props": a.props or {}}
            for a in room.assets
        ],
    }


def agent_dict(agent: Agent) -> dict[str, Any]:
    pos = agent.position
    return {
        "id": agent.id, "name": agent.name, "role": agent.role, "color": agent.color,
        "status": agent.status, "status_message": agent.status_message, "always_on": bool(agent.always_on),
        "created_at": _iso(agent.created_at), "updated_at": _iso(agent.updated_at),
        "last_seen_at": _iso(agent.last_seen_at),
        "position": None if pos is None else {
            "room_id": pos.room_id, "workstation_id": pos.workstation_id,
            "x": pos.x, "z": pos.z, "updated_at": _iso(pos.updated_at),
        },
    }


def activity_dict(a: RoomActivity) -> dict[str, Any]:
    return {
        "id": a.id, "room_id": a.room_id, "agent_id": a.agent_id, "title": a.title,
        "detail": a.detail, "status": a.status, "progress": a.progress,
        "created_at": _iso(a.created_at), "updated_at": _iso(a.updated_at),
        "completed_at": _iso(a.completed_at),
    }


def event_dict(e: RoomEvent) -> dict[str, Any]:
    return {
        "id": e.id, "room_id": e.room_id, "agent_id": e.agent_id, "kind": e.kind,
        "message": e.message, "created_at": _iso(e.created_at),
    }


# ---------------------------------------------------------------- queries

def load_rooms(db: Session) -> list[Room]:
    return list(db.scalars(
        select(Room).options(selectinload(Room.workstations), selectinload(Room.assets))
        .order_by(Room.sort_order)
    ))


def get_room(db: Session, slug: str) -> Optional[Room]:
    return db.scalar(select(Room).where(Room.slug == slug))


def load_agents(db: Session) -> list[Agent]:
    return list(db.scalars(select(Agent).options(selectinload(Agent.position)).order_by(Agent.id)))


def load_activities(db: Session, room_id: Optional[int] = None, open_only: bool = False,
                    limit: int = 200) -> list[RoomActivity]:
    q = select(RoomActivity)
    if room_id is not None:
        q = q.where(RoomActivity.room_id == room_id)
    if open_only:
        q = q.where(RoomActivity.status.in_(OPEN_STATUSES))
    return list(db.scalars(q.order_by(RoomActivity.updated_at.desc(), RoomActivity.id.desc()).limit(limit)))


def load_events(db: Session, room_id: Optional[int] = None, limit: int = 100) -> list[RoomEvent]:
    q = select(RoomEvent)
    if room_id is not None:
        q = q.where(RoomEvent.room_id == room_id)
    rows = list(db.scalars(q.order_by(RoomEvent.id.desc()).limit(limit)))
    rows.reverse()
    return rows


def room_stats(db: Session) -> dict[int, dict[str, Any]]:
    """Per-room live activity figures derived from persisted state."""
    since = utcnow() - timedelta(hours=1)
    stats: dict[int, dict[str, Any]] = {}
    for room_id, in db.execute(select(Room.id)):
        stats[room_id] = {"agents": 0, "working": 0, "open_tasks": 0, "events_last_hour": 0}
    for room_id, status, n in db.execute(
        select(AgentPosition.room_id, Agent.status, func.count())
        .join(Agent, Agent.id == AgentPosition.agent_id)
        .group_by(AgentPosition.room_id, Agent.status)
    ):
        s = stats.setdefault(room_id, {"agents": 0, "working": 0, "open_tasks": 0, "events_last_hour": 0})
        s["agents"] += n
        if status == "working":
            s["working"] += n
    for room_id, n in db.execute(
        select(RoomActivity.room_id, func.count())
        .where(RoomActivity.status.in_(OPEN_STATUSES)).group_by(RoomActivity.room_id)
    ):
        stats[room_id]["open_tasks"] = n
    for room_id, n in db.execute(
        select(RoomEvent.room_id, func.count())
        .where(RoomEvent.created_at >= since, RoomEvent.room_id.is_not(None))
        .group_by(RoomEvent.room_id)
    ):
        stats[room_id]["events_last_hour"] = n
    return stats


def snapshot(db: Session) -> dict[str, Any]:
    open_acts = load_activities(db, open_only=True, limit=500)
    recent_done = list(db.scalars(
        select(RoomActivity).where(RoomActivity.status.not_in(OPEN_STATUSES))
        .order_by(RoomActivity.updated_at.desc()).limit(50)
    ))
    return {
        "rooms": [room_dict(r) for r in load_rooms(db)],
        "agents": [agent_dict(a) for a in load_agents(db)],
        "activities": [activity_dict(a) for a in open_acts + recent_done],
        "events": [event_dict(e) for e in load_events(db, limit=150)],
        "youtube": youtube.state(db),
        "tiktok": tiktok.state(db),
        "server_time": _iso(utcnow()),
    }


# ---------------------------------------------------------------- mutations

def log_event(db: Session, kind: str, message: str, room_id: Optional[int] = None,
              agent_id: Optional[int] = None) -> RoomEvent:
    ev = RoomEvent(kind=kind, message=message, room_id=room_id, agent_id=agent_id)
    db.add(ev)
    db.flush()
    from . import memory  # local import: memory depends on models only
    memory.capture_event(db, ev)
    return ev


def next_agent_color(db: Session) -> str:
    n = db.scalar(select(func.count(Agent.id))) or 0
    return AGENT_PALETTE[n % len(AGENT_PALETTE)]


def _standing_spot(room: Room, index: int) -> tuple[float, float]:
    """Room-local standing spots in rows just inside the door."""
    per_row = 5
    row, col = divmod(index, per_row)
    offset = (col - (per_row - 1) / 2) * 0.9
    inset = 1.7 + row * 0.9
    side = room.door_side
    if side == "s":
        return offset, room.depth / 2 - inset
    if side == "n":
        return offset, -room.depth / 2 + inset
    if side == "e":
        return room.width / 2 - inset, offset
    return -room.width / 2 + inset, offset


def place_agent(db: Session, agent: Agent, room: Room,
                workstation_id: Optional[int] = None) -> AgentPosition:
    """Put an agent in a room: requested workstation, else first free one, else a standing spot."""
    pos = agent.position
    if pos is None:
        pos = AgentPosition(agent_id=agent.id, room_id=room.id)
        agent.position = pos
    # Release the current seat first so the agent can re-take it.
    pos.workstation_id = None
    db.flush()

    taken = set(db.scalars(
        select(AgentPosition.workstation_id).where(AgentPosition.workstation_id.is_not(None))
    ))
    seat: Optional[Workstation] = None
    if workstation_id is not None:
        seat = db.get(Workstation, workstation_id)
        if seat is None or seat.room_id != room.id:
            raise ValueError("workstation does not belong to that room")
        if seat.id in taken:
            raise ValueError("workstation is occupied")
    else:
        seat = next((w for w in room.workstations if w.id not in taken), None)

    pos.room_id = room.id
    if seat is not None:
        pos.workstation_id = seat.id
        pos.x, pos.z = seat.x, seat.z
    else:
        standing = db.scalar(
            select(func.count()).select_from(AgentPosition).where(
                AgentPosition.room_id == room.id, AgentPosition.workstation_id.is_(None),
                AgentPosition.agent_id != agent.id,
            )
        ) or 0
        pos.x, pos.z = _standing_spot(room, standing)
    pos.updated_at = utcnow()
    db.flush()
    return pos


def refresh_agent_status(db: Session, agent: Agent) -> None:
    """Derive working/idle from the agent's open activities (offline is sticky)."""
    if agent.status == "offline":
        return
    current = db.scalar(
        select(RoomActivity).where(RoomActivity.agent_id == agent.id, RoomActivity.status == "active")
        .order_by(RoomActivity.updated_at.desc()).limit(1)
    )
    if current is not None:
        agent.status, agent.status_message = "working", current.title
    elif agent.status == "working":
        agent.status, agent.status_message = "idle", ""


def touch(agent: Agent) -> None:
    agent.last_seen_at = utcnow()


def ids(rows: Iterable[Any]) -> list[int]:
    return [r.id for r in rows]
