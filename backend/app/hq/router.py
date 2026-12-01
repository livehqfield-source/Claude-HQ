"""REST + WebSocket API for the 3D headquarters, mounted at /api/hq."""
from __future__ import annotations

from typing import Iterator, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from . import service as svc
from .models import Agent, RoomActivity, utcnow
from .realtime import Broadcaster
from .schemas import ActivityCreate, ActivityUpdate, AgentCreate, AgentMove, AgentUpdate, EventCreate

router = APIRouter(prefix="/api/hq", tags=["hq"])


def get_db(request: Request) -> Iterator[Session]:
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


def get_bus(request: Request) -> Broadcaster:
    return request.app.state.hq_bus


def _room_or_404(db: Session, slug: str):
    room = svc.get_room(db, slug)
    if room is None:
        raise HTTPException(404, f"room '{slug}' not found")
    return room


def _agent_or_404(db: Session, agent_id: int) -> Agent:
    agent = db.get(Agent, agent_id)
    if agent is None:
        raise HTTPException(404, f"agent {agent_id} not found")
    return agent


def _room_name(db: Session, room_id: Optional[int]) -> str:
    from .models import Room
    room = db.get(Room, room_id) if room_id else None
    return room.name if room else "HQ"


# ------------------------------------------------------------------ snapshot / rooms

@router.get("/snapshot")
def get_snapshot(db: Session = Depends(get_db)):
    return svc.snapshot(db)


@router.get("/rooms")
def list_rooms(db: Session = Depends(get_db)):
    stats = svc.room_stats(db)
    return [{**svc.room_dict(r), "stats": stats.get(r.id)} for r in svc.load_rooms(db)]


@router.get("/rooms/{slug}")
def get_room(slug: str, db: Session = Depends(get_db)):
    room = _room_or_404(db, slug)
    agents = [svc.agent_dict(a) for a in svc.load_agents(db) if a.position and a.position.room_id == room.id]
    return {
        **svc.room_dict(room),
        "stats": svc.room_stats(db).get(room.id),
        "agents": agents,
        "activities": [svc.activity_dict(a) for a in svc.load_activities(db, room.id, limit=100)],
        "events": [svc.event_dict(e) for e in svc.load_events(db, room.id, limit=50)],
    }


# ------------------------------------------------------------------ agents

@router.get("/agents")
def list_agents(db: Session = Depends(get_db)):
    return [svc.agent_dict(a) for a in svc.load_agents(db)]


@router.post("/agents", status_code=201)
async def create_agent(body: AgentCreate, db: Session = Depends(get_db), bus: Broadcaster = Depends(get_bus)):
    room = _room_or_404(db, body.room_slug or svc.DEFAULT_ROOM)
    agent = Agent(name=body.name, role=body.role, color=body.color or svc.next_agent_color(db),
                  status="idle", last_seen_at=utcnow())
    db.add(agent)
    db.flush()
    svc.place_agent(db, agent, room)
    ev = svc.log_event(db, "agent.joined", f"{agent.name} joined the HQ in {room.name}", room.id, agent.id)
    db.commit()
    data = svc.agent_dict(agent)
    await bus.broadcast({"type": "agent.upsert", "agent": data}, {"type": "event.new", "event": svc.event_dict(ev)})
    return data


@router.patch("/agents/{agent_id}")
async def update_agent(agent_id: int, body: AgentUpdate, db: Session = Depends(get_db),
                       bus: Broadcaster = Depends(get_bus)):
    agent = _agent_or_404(db, agent_id)
    old_status = agent.status
    for field in ("name", "role", "color", "status", "status_message", "always_on"):
        val = getattr(body, field)
        if val is not None:
            setattr(agent, field, val)
    if agent.always_on and agent.status == "idle":  # always-on agents go back on duty
        agent.status = "working"
        if not body.status_message:
            agent.status_message = ON_DUTY
    svc.touch(agent)
    messages = []
    if body.status is not None and body.status != old_status:
        room_id = agent.position.room_id if agent.position else None
        ev = svc.log_event(db, "agent.status", f"{agent.name} is now {agent.status}", room_id, agent.id)
        messages.append({"type": "event.new", "event": svc.event_dict(ev)})
    db.commit()
    data = svc.agent_dict(agent)
    await bus.broadcast({"type": "agent.upsert", "agent": data}, *messages)
    return data


ON_DUTY = "On duty · reads your chat every hour"


@router.post("/agents/{agent_id}/heartbeat")
async def heartbeat(agent_id: int, db: Session = Depends(get_db), bus: Broadcaster = Depends(get_bus)):
    agent = _agent_or_404(db, agent_id)
    svc.touch(agent)
    if agent.status == "offline":
        agent.status = "idle"
        svc.refresh_agent_status(db, agent)
    db.commit()
    data = svc.agent_dict(agent)
    await bus.broadcast({"type": "agent.upsert", "agent": data})
    return data


@router.post("/agents/{agent_id}/move")
async def move_agent(agent_id: int, body: AgentMove, db: Session = Depends(get_db),
                     bus: Broadcaster = Depends(get_bus)):
    agent = _agent_or_404(db, agent_id)
    room = _room_or_404(db, body.room_slug)
    from_room = agent.position.room_id if agent.position else None
    try:
        svc.place_agent(db, agent, room, body.workstation_id)
    except ValueError as e:
        raise HTTPException(409, str(e))
    msgs = []
    if from_room != room.id:
        ev = svc.log_event(db, "agent.moved",
                           f"{agent.name} moved from {_room_name(db, from_room)} to {room.name}",
                           room.id, agent.id)
        msgs.append(ev)
        if from_room:
            msgs.append(svc.log_event(db, "agent.left", f"{agent.name} left for {room.name}", from_room, agent.id))
    db.commit()
    data = svc.agent_dict(agent)
    await bus.broadcast({"type": "agent.upsert", "agent": data},
                        *({"type": "event.new", "event": svc.event_dict(e)} for e in msgs))
    return data


@router.delete("/agents/{agent_id}", status_code=204)
async def delete_agent(agent_id: int, db: Session = Depends(get_db), bus: Broadcaster = Depends(get_bus)):
    agent = _agent_or_404(db, agent_id)
    room_id = agent.position.room_id if agent.position else None
    ev = svc.log_event(db, "agent.removed", f"{agent.name} was removed from the HQ", room_id, None)
    db.delete(agent)
    db.commit()
    await bus.broadcast({"type": "agent.delete", "agent_id": agent_id},
                        {"type": "event.new", "event": svc.event_dict(ev)})


# ------------------------------------------------------------------ activities (tasks)

@router.get("/activities")
def list_activities(room: Optional[str] = None, open_only: bool = False, limit: int = Query(100, le=500),
                    db: Session = Depends(get_db)):
    room_id = _room_or_404(db, room).id if room else None
    return [svc.activity_dict(a) for a in svc.load_activities(db, room_id, open_only, limit)]


@router.post("/activities", status_code=201)
async def create_activity(body: ActivityCreate, db: Session = Depends(get_db), bus: Broadcaster = Depends(get_bus)):
    agent = _agent_or_404(db, body.agent_id) if body.agent_id is not None else None
    if body.room_slug:
        room = _room_or_404(db, body.room_slug)
    elif agent is not None and agent.position is not None:
        room = agent.position.room
    else:
        raise HTTPException(422, "room_slug is required when the activity has no placed agent")
    act = RoomActivity(room_id=room.id, agent_id=agent.id if agent else None, title=body.title,
                       detail=body.detail, status=body.status, progress=body.progress)
    db.add(act)
    db.flush()
    who = agent.name if agent else "Unassigned"
    ev = svc.log_event(db, "activity.created" if body.status == "queued" else "activity.started",
                       f"{who}: {'queued' if body.status == 'queued' else 'started'} “{act.title}”",
                       room.id, act.agent_id)
    msgs = [{"type": "activity.upsert", "activity": None}, {"type": "event.new", "event": svc.event_dict(ev)}]
    if agent is not None:
        svc.touch(agent)
        svc.refresh_agent_status(db, agent)
    db.commit()
    msgs[0]["activity"] = svc.activity_dict(act)
    if agent is not None:
        msgs.append({"type": "agent.upsert", "agent": svc.agent_dict(agent)})
    await bus.broadcast(*msgs)
    return msgs[0]["activity"]


@router.patch("/activities/{activity_id}")
async def update_activity(activity_id: int, body: ActivityUpdate, db: Session = Depends(get_db),
                          bus: Broadcaster = Depends(get_bus)):
    act = db.get(RoomActivity, activity_id)
    if act is None:
        raise HTTPException(404, f"activity {activity_id} not found")
    old_status, old_agent_id = act.status, act.agent_id
    for field in ("title", "detail", "progress"):
        val = getattr(body, field)
        if val is not None:
            setattr(act, field, val)
    if body.agent_id is not None:
        _agent_or_404(db, body.agent_id)
        act.agent_id = body.agent_id
    if body.status is not None:
        act.status = body.status
        if body.status == "completed":
            act.progress = 100
    if act.status in ("completed", "failed") and act.completed_at is None:
        act.completed_at = utcnow()
    if act.status == "completed" and old_status != "completed":
        from . import memory
        memory.capture_activity(db, act)
    act.updated_at = utcnow()

    msgs: list[dict] = []
    if act.status != old_status:
        agent = db.get(Agent, act.agent_id) if act.agent_id else None
        who = agent.name if agent else "Unassigned"
        verb = {"active": "started", "completed": "completed", "failed": "failed", "queued": "re-queued"}[act.status]
        ev = svc.log_event(db, f"activity.{act.status}", f"{who}: {verb} “{act.title}”",
                           act.room_id, act.agent_id)
        msgs.append({"type": "event.new", "event": svc.event_dict(ev)})
    touched = {i for i in (old_agent_id, act.agent_id) if i is not None}
    agents = [db.get(Agent, i) for i in touched]
    for a in agents:
        svc.refresh_agent_status(db, a)
        if a.id == act.agent_id:
            svc.touch(a)
    db.commit()
    await bus.broadcast({"type": "activity.upsert", "activity": svc.activity_dict(act)}, *msgs,
                        *({"type": "agent.upsert", "agent": svc.agent_dict(a)} for a in agents))
    return svc.activity_dict(act)


# ------------------------------------------------------------------ events

@router.get("/events")
def list_events(room: Optional[str] = None, limit: int = Query(100, le=500), db: Session = Depends(get_db)):
    room_id = _room_or_404(db, room).id if room else None
    return [svc.event_dict(e) for e in svc.load_events(db, room_id, limit)]


@router.post("/events", status_code=201)
async def create_event(body: EventCreate, db: Session = Depends(get_db), bus: Broadcaster = Depends(get_bus)):
    room_id = _room_or_404(db, body.room_slug).id if body.room_slug else None
    if body.agent_id is not None:
        agent = _agent_or_404(db, body.agent_id)
        svc.touch(agent)
        if room_id is None and agent.position:
            room_id = agent.position.room_id
    ev = svc.log_event(db, body.kind, body.message, room_id, body.agent_id)
    db.commit()
    data = svc.event_dict(ev)
    await bus.broadcast({"type": "event.new", "event": data})
    return data


# ------------------------------------------------------------------ live updates

@router.websocket("/ws")
async def hq_socket(ws: WebSocket):
    bus: Broadcaster = ws.app.state.hq_bus
    await bus.connect(ws)
    try:
        db: Session = ws.app.state.Session()
        try:
            await bus.send(ws, {"type": "snapshot", "data": svc.snapshot(db)})
        finally:
            db.close()
        while True:
            msg = await ws.receive_text()
            if msg == "ping":
                await ws.send_text('{"type":"pong"}')
    except WebSocketDisconnect:
        pass
    finally:
        await bus.disconnect(ws)
