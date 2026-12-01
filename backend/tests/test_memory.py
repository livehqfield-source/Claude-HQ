import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture()
def client(monkeypatch, db_url):
    monkeypatch.delenv("HQ_ADMIN_PASSWORD", raising=False)
    with TestClient(create_app(db_url)) as c:
        yield c


def mems(c, **q):
    return c.get("/api/hq/memories", params=q).json()


def test_meetings_tasks_and_team_changes_are_remembered(client):
    keeper = client.post("/api/hq/agents", json={"name": "Memory Keeper", "room_slug": "memory-vault"}).json()
    cody = client.post("/api/hq/agents", json={"name": "Cody", "role": "CEO"}).json()
    client.post("/api/hq/events", json={"kind": "meeting", "agent_id": cody["id"], "room_slug": "youtube-studio",
                                        "message": "Cody asked YouTube Manager what agents he needs"})
    client.post("/api/hq/events", json={"kind": "progress", "message": "routine chatter"})  # not important
    act = client.post("/api/hq/activities", json={"agent_id": cody["id"], "title": "Team plan"}).json()
    client.patch(f"/api/hq/activities/{act['id']}", json={"status": "completed", "detail": "12 agents needed"})

    by_kind = {m["kind"]: m for m in mems(client)}
    assert by_kind["meeting"]["content"].startswith("Cody asked")
    assert by_kind["task"]["title"] == "Done: Team plan" and by_kind["task"]["content"] == "12 agents needed"
    assert "Cody joined" in str([m["title"] for m in mems(client, kind="team")])
    assert not [m for m in mems(client) if "chatter" in m["content"]]

    vault_events = client.get("/api/hq/rooms/memory-vault").json()["events"]
    saved = [e for e in vault_events if e["kind"] == "memory.saved"]
    assert saved and all(e["agent_id"] == keeper["id"] for e in saved)


def test_manual_memory_search_pin_delete(client):
    m = client.post("/api/hq/memories", json={"content": "My favourite rugby team is the Springboks", "tags": ["personal"]}).json()
    assert m["title"].startswith("My favourite rugby team")
    assert [x["id"] for x in mems(client, q="springboks")] == [m["id"]]
    assert mems(client, q="cricket") == []
    assert client.patch(f"/api/hq/memories/{m['id']}", json={"pinned": True}).json()["pinned"] is True
    assert client.delete(f"/api/hq/memories/{m['id']}").status_code == 204


def test_backfill_is_idempotent(client):
    from app.hq import memory
    client.post("/api/hq/events", json={"kind": "decision", "message": "Go weekly on Midnight Archives"})
    before = len(mems(client))
    with client.app.state.Session() as db:
        assert memory.backfill(db) == 0
    assert len(mems(client)) == before


def test_private_vault_needs_unlock(client, monkeypatch):
    client.post("/api/hq/memories", json={"content": "secret plan"})
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "pw")
    assert client.get("/api/hq/memories/status").json() == {"private": True, "can_read": False, "count": 1}
    assert client.get("/api/hq/memories").status_code == 401
    # an agent can use the header; the owner can unlock
    assert client.get("/api/hq/memories", headers={"X-HQ-Password": "pw"}).status_code == 200
    client.post("/api/hq/admin/login", json={"password": "pw"})
    assert client.get("/api/hq/memories").json()[0]["content"] == "secret plan"
    # public event feed doesn't leak titles while private
    client.post("/api/hq/memories", json={"content": "another secret"})
    msgs = [e["message"] for e in client.get("/api/hq/rooms/memory-vault").json()["events"]]
    assert not any("another secret" in x for x in msgs)


def test_bearer_password_for_production_runs(client, monkeypatch):
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "pw")
    assert client.get("/api/hq/memories", headers={"Authorization": "Bearer pw"}).status_code == 200
    assert client.get("/api/hq/memories", headers={"Authorization": "Bearer nope"}).status_code == 401
