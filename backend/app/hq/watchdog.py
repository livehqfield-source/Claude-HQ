"""Marks agents offline when they stop sending heartbeats (enable with HQ_AGENT_TIMEOUT_S)."""
from __future__ import annotations

import asyncio
import logging
from datetime import timedelta, timezone

from fastapi import FastAPI
from sqlalchemy import select

from . import service as svc
from .models import Agent, utcnow

log = logging.getLogger(__name__)


def sweep(app: FastAPI, timeout_s: float) -> list[dict]:
    """Flag stale agents offline; returns websocket messages to broadcast."""
    cutoff = utcnow() - timedelta(seconds=timeout_s)
    msgs: list[dict] = []
    with app.state.Session() as db:
        for agent in db.scalars(select(Agent).where(Agent.status != "offline", Agent.last_seen_at.is_not(None))):
            seen = agent.last_seen_at
            if seen.tzinfo is None:
                seen = seen.replace(tzinfo=timezone.utc)
            if seen < cutoff:
                agent.status = "offline"
                room_id = agent.position.room_id if agent.position else None
                ev = svc.log_event(db, "agent.status", f"{agent.name} went offline (no heartbeat)", room_id, agent.id)
                msgs.append({"type": "event.new", "event": svc.event_dict(ev)})
                msgs.append(agent)
        db.commit()
        return [m if isinstance(m, dict) else {"type": "agent.upsert", "agent": svc.agent_dict(m)} for m in msgs]


async def offline_watchdog(app: FastAPI, timeout_s: float) -> None:
    interval = max(5.0, min(60.0, timeout_s / 4))
    idle_every = 15 * 60  # with nobody watching, sweep rarely so the free database can sleep
    last = 0.0
    while True:
        await asyncio.sleep(interval)
        now = asyncio.get_running_loop().time()
        if app.state.hq_bus.client_count == 0 and now - last < idle_every:
            continue  # nobody has the HQ open: keep the database idle (uptime pings stay cheap)
        last = now
        try:
            msgs = await asyncio.to_thread(sweep, app, timeout_s)
            if msgs:
                await app.state.hq_bus.broadcast(*msgs)
        except Exception:  # keep the watchdog alive
            log.exception("offline watchdog sweep failed")


async def keep_awake(url: str, every_s: float = 600.0) -> None:
    """Render's free plan sleeps after 15 min without visitors: visit our own public health URL every 10 min.
    /api/health doesn't touch the database, so the free database can still sleep."""
    import urllib.request
    while True:
        await asyncio.sleep(every_s)
        try:
            await asyncio.to_thread(lambda: urllib.request.urlopen(url, timeout=30).read())
        except Exception:  # never let the pinger die
            log.warning("keep-awake ping to %s failed", url)
