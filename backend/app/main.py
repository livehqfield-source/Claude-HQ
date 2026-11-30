"""Live HQ API.

Run:  uvicorn app.main:app --reload   (from the backend/ directory)
"""
from __future__ import annotations

import asyncio
import os
from contextlib import asynccontextmanager, suppress
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import Base, default_database_url, make_engine, make_sessionmaker
from .hq import models as _hq_models  # noqa: F401  (register tables)
from .hq.realtime import Broadcaster
from .hq.router import router as hq_router
from .hq.seed import seed_layout
from .hq.watchdog import offline_watchdog


def create_app(database_url: Optional[str] = None, agent_timeout_s: Optional[float] = None) -> FastAPI:
    engine = make_engine(database_url or default_database_url())
    Session = make_sessionmaker(engine)
    if agent_timeout_s is None:
        agent_timeout_s = float(os.environ.get("HQ_AGENT_TIMEOUT_S", "0"))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        Base.metadata.create_all(engine)
        with Session() as db:
            seed_layout(db)
        task = None
        if agent_timeout_s > 0:
            task = asyncio.create_task(offline_watchdog(app, agent_timeout_s))
        yield
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        engine.dispose()

    app = FastAPI(title="Live HQ", lifespan=lifespan)
    app.state.engine = engine
    app.state.Session = Session
    app.state.hq_bus = Broadcaster()
    app.add_middleware(
        CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
    )
    app.include_router(hq_router)

    @app.get("/api/health")
    def health():
        return {"ok": True, "ws_clients": app.state.hq_bus.client_count}

    return app


app = create_app()
