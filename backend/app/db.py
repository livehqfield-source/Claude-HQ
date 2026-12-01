"""Database setup. Each app instance owns its own engine + sessionmaker (stored on app.state)."""
from __future__ import annotations

import os
import re
from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "hq.db"


class Base(DeclarativeBase):
    pass


_PG_URL = re.compile(r"postgres(?:ql)?(?:\+\w+)?://[^\s'\"`]+")


class DatabaseURLError(ValueError):
    """Raised with a password-free explanation when the configured URL can't be used."""


def normalise_url(url: str) -> str:
    """Accept provider-style Postgres URLs and use psycopg 3.

    Forgiving about how the value was pasted into a dashboard: surrounding quotes,
    a leading "KEY=" or "Key:", extra lines or spaces are ignored; the first
    postgres:// or postgresql:// URL found is used.
    """
    url = url.strip()
    if url.startswith("sqlite"):
        return url
    m = _PG_URL.search(url)
    if not m:
        raise DatabaseURLError(
            "HQ_DATABASE_URL is set but contains no postgresql://... address. "
            "Paste only the connection string from Neon into the VALUE box."
        )
    found = m.group(0).rstrip(".,;")
    scheme, rest = found.split("://", 1)
    if "@" not in rest:
        raise DatabaseURLError("HQ_DATABASE_URL is missing the user/password part (user:password@host).")
    return "postgresql+psycopg://" + rest


def redact(url: str) -> str:
    """URL with the password hidden, safe for logs."""
    return re.sub(r"(://[^:/@]+:)[^@]*@", r"\1****@", url)


def default_database_url() -> str:
    url = os.environ.get("HQ_DATABASE_URL") or os.environ.get("DATABASE_URL")
    if url:
        return normalise_url(url)
    DEFAULT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{DEFAULT_DB_PATH}"


def make_engine(url: str) -> Engine:
    url = normalise_url(url)
    kwargs: dict = {}
    if not url.startswith("sqlite"):
        # Hosted Postgres (e.g. Neon) drops idle connections: test before use, recycle often.
        # prepare_threshold=None keeps psycopg from using server-side prepared statements,
        # so pooled (PgBouncer, "-pooler") addresses work too.
        kwargs.update(pool_pre_ping=True, pool_recycle=300, pool_size=5, max_overflow=5,
                      connect_args={"prepare_threshold": None})
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
        if url in ("sqlite://", "sqlite:///:memory:"):
            kwargs["poolclass"] = StaticPool
    try:
        engine = create_engine(url, **kwargs)
    except Exception as e:  # never echo the password
        raise DatabaseURLError(f"Can't use database URL {redact(url)}: {type(e).__name__}") from None

    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _fk_on(dbapi_conn, _):  # pragma: no cover - trivial
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.close()

    return engine


def make_sessionmaker(engine: Engine) -> sessionmaker:
    return sessionmaker(bind=engine, expire_on_commit=False)


# Columns added after the first release: (table, column, DDL type + default).
ADDED_COLUMNS = [
    ("hq_rooms", "extra_doors", "JSON DEFAULT '[]'"),
    ("hq_youtube_channels", "account_id", "INTEGER"),
    ("hq_youtube_channels", "private_stats", "JSON"),
    ("hq_rooms", "y", "FLOAT DEFAULT 0"),
    ("hq_tiktok_accounts", "scope", "TEXT DEFAULT ''"),
    ("hq_tiktok_accounts", "youtube_channel_id", "INTEGER"),
    ("hq_content", "tiktok_status", "VARCHAR(30) DEFAULT ''"),
    ("hq_content", "tiktok_publish_id", "VARCHAR(80)"),
    ("hq_agents", "always_on", "BOOLEAN DEFAULT FALSE"),
]


def upgrade_schema(engine: Engine) -> None:
    """Add columns that newer code expects to tables created by older versions."""
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    with engine.begin() as conn:
        for table, column, ddl in ADDED_COLUMNS:
            if table in tables and column not in {c["name"] for c in insp.get_columns(table)}:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
