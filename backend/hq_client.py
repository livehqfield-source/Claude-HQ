"""Tiny stdlib-only client real agents use to report into the Live HQ.

    from hq_client import HQClient

    hq = HQClient("http://localhost:8000")
    me = hq.register("Nova", role="Research analyst", room="open-office")
    task = hq.start_task("Market research: AI tutoring")      # agent -> working
    hq.progress(task, 40)
    hq.move("brain-room")                                     # walks there in 3D
    hq.complete(task)                                         # agent -> idle
    hq.heartbeat()                                            # call periodically

Every call hits the FastAPI backend, which persists it and pushes it live to every
open HQ view over the WebSocket.
"""
from __future__ import annotations

import json
import urllib.request
from typing import Any, Optional


class HQClient:
    def __init__(self, base_url: str = "http://localhost:8000", agent_id: Optional[int] = None):
        self.base = base_url.rstrip("/") + "/api/hq"
        self.agent_id = agent_id

    def _req(self, method: str, path: str, body: Optional[dict] = None) -> Any:
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + path, data=data, method=method,
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read()
            return json.loads(raw) if raw else None

    # -- agent identity
    def register(self, name: str, role: str = "", room: Optional[str] = None, color: Optional[str] = None) -> dict:
        agent = self._req("POST", "/agents", {"name": name, "role": role, "room_slug": room, "color": color})
        self.agent_id = agent["id"]
        return agent

    def heartbeat(self) -> dict:
        return self._req("POST", f"/agents/{self._id()}/heartbeat")

    def set_status(self, status: str, message: Optional[str] = None) -> dict:
        body: dict = {"status": status}
        if message is not None:
            body["status_message"] = message
        return self._req("PATCH", f"/agents/{self._id()}", body)

    def move(self, room: str, workstation_id: Optional[int] = None) -> dict:
        return self._req("POST", f"/agents/{self._id()}/move", {"room_slug": room, "workstation_id": workstation_id})

    # -- tasks
    def start_task(self, title: str, detail: str = "", room: Optional[str] = None) -> int:
        act = self._req("POST", "/activities", {"title": title, "detail": detail, "agent_id": self._id(), "room_slug": room})
        return act["id"]

    def progress(self, task_id: int, percent: int, detail: Optional[str] = None) -> dict:
        body: dict = {"progress": max(0, min(100, int(percent)))}
        if detail is not None:
            body["detail"] = detail
        return self._req("PATCH", f"/activities/{task_id}", body)

    def complete(self, task_id: int) -> dict:
        return self._req("PATCH", f"/activities/{task_id}", {"status": "completed"})

    def fail(self, task_id: int, reason: str = "") -> dict:
        return self._req("PATCH", f"/activities/{task_id}", {"status": "failed", "detail": reason})

    def log(self, message: str, kind: str = "note", room: Optional[str] = None) -> dict:
        return self._req("POST", "/events", {"message": message, "kind": kind, "agent_id": self._id(), "room_slug": room})

    def _id(self) -> int:
        if self.agent_id is None:
            raise RuntimeError("call register() first or pass agent_id")
        return self.agent_id
