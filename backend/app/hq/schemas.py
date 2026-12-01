from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

AgentStatus = Literal["idle", "working", "offline"]
ActivityStatus = Literal["queued", "active", "completed", "failed"]
HEX = r"^#[0-9a-fA-F]{6}$"


class AgentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    role: str = Field(default="", max_length=120)
    color: Optional[str] = Field(default=None, pattern=HEX)
    room_slug: Optional[str] = None  # defaults to the open office


class AgentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    role: Optional[str] = Field(default=None, max_length=120)
    color: Optional[str] = Field(default=None, pattern=HEX)
    status: Optional[AgentStatus] = None
    status_message: Optional[str] = None
    always_on: Optional[bool] = None


class AgentMove(BaseModel):
    room_slug: str
    workstation_id: Optional[int] = None


class ActivityCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    detail: str = ""
    agent_id: Optional[int] = None
    room_slug: Optional[str] = None  # defaults to the agent's current room
    status: ActivityStatus = "active"
    progress: int = Field(default=0, ge=0, le=100)


class ActivityUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    detail: Optional[str] = None
    status: Optional[ActivityStatus] = None
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    agent_id: Optional[int] = None


class EventCreate(BaseModel):
    kind: str = Field(default="note", min_length=1, max_length=40)
    message: str = Field(min_length=1)
    room_slug: Optional[str] = None
    agent_id: Optional[int] = None
