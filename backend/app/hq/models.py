"""Persistent models for the 3D headquarters.

Coordinates: rooms are placed on the building floor plan with world-space centre (x, z)
and a footprint (width along x, depth along z). Workstations, assets and agent positions
use room-local coordinates (relative to the room centre), so a room can be moved without
touching its contents.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Room(Base):
    __tablename__ = "hq_rooms"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    purpose: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(9))  # primary neon colour (#rrggbb)
    accent_color: Mapped[str] = mapped_column(String(9))
    x: Mapped[float] = mapped_column(Float)
    z: Mapped[float] = mapped_column(Float)
    width: Mapped[float] = mapped_column(Float)
    depth: Mapped[float] = mapped_column(Float)
    door_side: Mapped[str] = mapped_column(String(1))  # n | s | e | w
    # Floor height of the room (0 = main level; negative = a lower level reached by stairs).
    y: Mapped[float] = mapped_column(Float, default=0)
    # Additional doorways (sides), e.g. ["s"]; the main door_side is what corridors route through.
    extra_doors: Mapped[list] = mapped_column(JSON, default=list)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    workstations: Mapped[list["Workstation"]] = relationship(
        back_populates="room", cascade="all, delete-orphan", order_by="Workstation.id"
    )
    assets: Mapped[list["RoomAsset"]] = relationship(
        back_populates="room", cascade="all, delete-orphan", order_by="RoomAsset.id"
    )


class RoomAsset(Base):
    """A decorative / functional 3D object placed in a room (rendered by `kind`)."""

    __tablename__ = "hq_room_assets"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("hq_rooms.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(40))
    x: Mapped[float] = mapped_column(Float, default=0)
    z: Mapped[float] = mapped_column(Float, default=0)
    rotation: Mapped[float] = mapped_column(Float, default=0)
    scale: Mapped[float] = mapped_column(Float, default=1)
    props: Mapped[dict] = mapped_column(JSON, default=dict)

    room: Mapped[Room] = relationship(back_populates="assets")


class Workstation(Base):
    """A seat an agent can occupy. Occupancy lives on AgentPosition.workstation_id."""

    __tablename__ = "hq_workstations"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("hq_rooms.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(40))
    kind: Mapped[str] = mapped_column(String(20), default="desk")  # desk | console
    x: Mapped[float] = mapped_column(Float)
    z: Mapped[float] = mapped_column(Float)
    rotation: Mapped[float] = mapped_column(Float, default=0)

    room: Mapped[Room] = relationship(back_populates="workstations")


class Agent(Base):
    __tablename__ = "hq_agents"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    role: Mapped[str] = mapped_column(String(120), default="")
    color: Mapped[str] = mapped_column(String(9))
    status: Mapped[str] = mapped_column(String(20), default="idle")  # idle | working | offline
    status_message: Mapped[str] = mapped_column(Text, default="")
    # Always on duty (e.g. Cody): never shown idle; "idle" means back on duty.
    always_on: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    position: Mapped[Optional["AgentPosition"]] = relationship(
        back_populates="agent", uselist=False, cascade="all, delete-orphan"
    )


class AgentPosition(Base):
    """Where an agent currently is: a room, optionally a workstation, and a room-local spot."""

    __tablename__ = "hq_agent_positions"

    id: Mapped[int] = mapped_column(primary_key=True)
    agent_id: Mapped[int] = mapped_column(
        ForeignKey("hq_agents.id", ondelete="CASCADE"), unique=True, index=True
    )
    room_id: Mapped[int] = mapped_column(ForeignKey("hq_rooms.id", ondelete="CASCADE"), index=True)
    workstation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hq_workstations.id", ondelete="SET NULL"), unique=True, nullable=True
    )
    x: Mapped[float] = mapped_column(Float, default=0)
    z: Mapped[float] = mapped_column(Float, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    agent: Mapped[Agent] = relationship(back_populates="position")
    room: Mapped[Room] = relationship()


class RoomActivity(Base):
    """A unit of work (task) happening in a room, optionally performed by an agent."""

    __tablename__ = "hq_room_activities"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("hq_rooms.id", ondelete="CASCADE"), index=True)
    agent_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hq_agents.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    detail: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="active")  # queued|active|completed|failed
    progress: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class RoomEvent(Base):
    """Append-only log of things that happened in the HQ."""

    __tablename__ = "hq_room_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hq_rooms.id", ondelete="CASCADE"), nullable=True, index=True
    )
    agent_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hq_agents.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[str] = mapped_column(String(40))
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
