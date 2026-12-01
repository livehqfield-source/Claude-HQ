from fastapi.testclient import TestClient
import pytest

from app.main import create_app


@pytest.fixture()
def client(monkeypatch, db_url):
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "pw")
    with TestClient(create_app(db_url)) as c:
        yield c


def test_chat_owner_and_cody(client):
    assert client.get("/api/hq/chat").status_code == 401
    cody = {"Authorization": "Bearer pw"}
    client.post("/api/hq/admin/login", json={"password": "pw"})
    m = client.post("/api/hq/chat", json={"text": "Hold a money meeting"}).json()
    assert m["author"] == "owner"
    client.cookies.clear()
    assert [p["id"] for p in client.get("/api/hq/chat/pending", headers=cody).json()] == [m["id"]]
    r = client.post("/api/hq/chat", headers=cody, json={"text": "On it.", "reply_to": m["id"]}).json()
    assert r["author"] == "cody"
    assert client.get("/api/hq/chat/pending", headers=cody).json() == []
    rep = client.post("/api/hq/chat", headers=cody, json={"text": "Boardroom meeting 08:00\n- idea", "kind": "report"}).json()
    assert rep["kind"] == "report"
    assert len(client.get("/api/hq/chat", headers=cody).json()) == 3
    mems = client.get("/api/hq/memories", headers=cody).json()
    assert any("Cody's report" in x["title"] for x in (mems["items"] if isinstance(mems, dict) else mems))


def test_boardroom_layout(client):
    rooms = {r["slug"]: r for r in client.get("/api/hq/rooms").json()}
    b = rooms["open-office"]
    assert b["name"] == "The Boardroom"
    labels = {w["label"] for w in b["workstations"]}
    assert "CEO Chair" in labels and "Board Seat 8" in labels
