"""Live HQ API.

Run:  uvicorn app.main:app --reload   (from the backend/ directory)
"""
from __future__ import annotations

import asyncio
import os
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .db import Base, default_database_url, make_engine, make_sessionmaker, redact, upgrade_schema
from .hq import models as _hq_models  # noqa: F401  (register tables)
from .hq.realtime import Broadcaster
from .hq.router import router as hq_router
from .hq.seed import seed_layout
from .hq.watchdog import offline_watchdog
from .hq import admin, chat, content, memory, money, tiktok, youtube


def create_app(database_url: Optional[str] = None, agent_timeout_s: Optional[float] = None) -> FastAPI:
    engine = make_engine(database_url or default_database_url())
    Session = make_sessionmaker(engine)
    if agent_timeout_s is None:
        agent_timeout_s = float(os.environ.get("HQ_AGENT_TIMEOUT_S", "0"))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            Base.metadata.create_all(engine)
        except Exception as e:  # explain connection problems without leaking the password
            raise RuntimeError(
                f"Could not connect to the database at {redact(str(engine.url.render_as_string(hide_password=True)))}: "
                f"{type(e).__name__}: {str(e).splitlines()[0][:300] if str(e) else ''}. "
                "Check the password in HQ_DATABASE_URL (Neon: Connect > Show password)."
            ) from None
        upgrade_schema(engine)
        with Session() as db:
            seed_layout(db)
            memory.backfill(db)  # remember anything important from before the vault existed
        tasks = []
        if agent_timeout_s > 0:
            tasks.append(asyncio.create_task(offline_watchdog(app, agent_timeout_s)))
        tasks.append(asyncio.create_task(
            youtube.refresher(app, float(os.environ.get("YOUTUBE_REFRESH_MIN", "30")))))
        tasks.append(asyncio.create_task(
            tiktok.refresher(app, float(os.environ.get("TIKTOK_REFRESH_MIN", "30")))))
        # keep the free Render instance awake (Render sets RENDER_EXTERNAL_URL; HQ_KEEP_AWAKE=0 turns it off)
        public = os.environ.get("RENDER_EXTERNAL_URL", "").rstrip("/")
        if public and os.environ.get("HQ_KEEP_AWAKE", "1") != "0":
            from .hq.watchdog import keep_awake
            tasks.append(asyncio.create_task(keep_awake(public + "/api/health", 600.0)))
        yield
        for task in tasks:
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
    app.include_router(youtube.router)
    app.include_router(tiktok.router)
    app.include_router(chat.router)
    app.include_router(admin.router)
    app.include_router(memory.router)
    app.include_router(content.router)
    app.include_router(money.router)

    @app.get("/api/health")
    def health():
        # "database" shows which engine is live (sqlite = temporary on Render's free plan)
        return {"ok": True, "ws_clients": app.state.hq_bus.client_count, "database": engine.dialect.name}

    # Serve the built frontend (single-service deploys). Mounted last so /api wins.
    static_dir = Path(os.environ.get("HQ_STATIC_DIR") or Path(__file__).resolve().parents[2] / "frontend" / "dist")
    if (static_dir / "index.html").is_file():
        app.mount("/", StaticFiles(directory=static_dir, html=True), name="frontend")

    return app


app = create_app()
