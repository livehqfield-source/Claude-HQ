import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture()
def client(db_url):
    app = create_app(db_url)
    with TestClient(app) as c:
        yield c


def test_layout_is_seeded_with_all_rooms(client):
    rooms = client.get("/api/hq/rooms").json()
    slugs = [r["slug"] for r in rooms]
    assert slugs == ["dna-lab", "war-room", "brain-room", "temporal-room", "dream-chamber",
                     "breeding-arena", "open-office", "vault", "calendar", "youtube-studio", "memory-vault",
                     "youtube-creation", "youtube-publisher", "animation-studio", "discord", "tiktok-studio", "tiktok-posting", "tiktok-games",
                     "roblox-studio", "roblox-game-lab", "roblox-marketplace", "outreach-hq", "gmail-outreach", "web-studio"]
    office = next(r for r in rooms if r["slug"] == "open-office")
    assert len(office["workstations"]) == 16 + 9  # desks + board table seats
    assert all(r["assets"] for r in rooms)


def test_no_fake_agents_or_activities_seeded(client):
    snap = client.get("/api/hq/snapshot").json()
    assert snap["agents"] == [] and snap["activities"] == [] and snap["events"] == []


def test_agent_lifecycle(client):
    a = client.post("/api/hq/agents", json={"name": "Nova", "role": "Researcher"}).json()
    assert a["status"] == "idle"
    assert a["position"]["workstation_id"] is not None  # seated in the open office

    # move to the War Room -> takes a console there
    war = client.get("/api/hq/rooms/war-room").json()
    moved = client.post(f"/api/hq/agents/{a['id']}/move", json={"room_slug": "war-room"}).json()
    assert moved["position"]["room_id"] == war["id"]
    assert moved["position"]["workstation_id"] in {w["id"] for w in war["workstations"]}

    # start a task -> agent becomes working
    act = client.post("/api/hq/activities", json={"agent_id": a["id"], "title": "Plan Q1 launch"}).json()
    assert act["room_id"] == war["id"] and act["status"] == "active"
    agent = client.get("/api/hq/agents").json()[0]
    assert agent["status"] == "working" and agent["status_message"] == "Plan Q1 launch"

    # progress + complete -> agent idle again
    client.patch(f"/api/hq/activities/{act['id']}", json={"progress": 50})
    done = client.patch(f"/api/hq/activities/{act['id']}", json={"status": "completed"}).json()
    assert done["progress"] == 100 and done["completed_at"]
    assert client.get("/api/hq/agents").json()[0]["status"] == "idle"

    room = client.get("/api/hq/rooms/war-room").json()
    kinds = [e["kind"] for e in room["events"]]
    assert "agent.moved" in kinds and "activity.started" in kinds and "activity.completed" in kinds
    assert room["stats"]["agents"] == 1


def test_full_room_falls_back_to_standing(client):
    ids = [client.post("/api/hq/agents", json={"name": f"A{i}", "room_slug": "breeding-arena"}).json()
           for i in range(4)]
    seated = [a for a in ids if a["position"]["workstation_id"]]
    standing = [a for a in ids if not a["position"]["workstation_id"]]
    assert len(seated) == 2 and len(standing) == 2
    assert (standing[0]["position"]["x"], standing[0]["position"]["z"]) != \
           (standing[1]["position"]["x"], standing[1]["position"]["z"])


def test_occupied_workstation_conflict(client):
    a = client.post("/api/hq/agents", json={"name": "A"}).json()
    b = client.post("/api/hq/agents", json={"name": "B"}).json()
    r = client.post(f"/api/hq/agents/{b['id']}/move",
                    json={"room_slug": "open-office", "workstation_id": a["position"]["workstation_id"]})
    assert r.status_code == 409


def test_websocket_receives_snapshot_and_live_updates(client):
    with client.websocket_connect("/api/hq/ws") as ws:
        snap = ws.receive_json()
        assert snap["type"] == "snapshot" and len(snap["data"]["rooms"]) == 24
        client.post("/api/hq/agents", json={"name": "Echo"})
        m1, m2 = ws.receive_json(), ws.receive_json()
        assert m1["type"] == "agent.upsert" and m1["agent"]["name"] == "Echo"
        assert m2["type"] == "event.new" and m2["event"]["kind"] == "agent.joined"


def test_delete_agent_frees_workstation(client):
    a = client.post("/api/hq/agents", json={"name": "A", "room_slug": "vault"}).json()
    ws_id = a["position"]["workstation_id"]
    assert client.delete(f"/api/hq/agents/{a['id']}").status_code == 204
    b = client.post("/api/hq/agents", json={"name": "B", "room_slug": "vault"}).json()
    assert b["position"]["workstation_id"] == ws_id


def test_watchdog_marks_stale_agents_offline(client):
    from datetime import timedelta

    from app.hq.models import Agent, utcnow
    from app.hq.watchdog import sweep

    a = client.post("/api/hq/agents", json={"name": "Stale"}).json()
    app = client.app
    with app.state.Session() as db:
        db.get(Agent, a["id"]).last_seen_at = utcnow() - timedelta(minutes=30)
        db.commit()
    msgs = sweep(app, timeout_s=60)
    assert any(m["type"] == "agent.upsert" and m["agent"]["status"] == "offline" for m in msgs)
    # heartbeat brings it back
    assert client.post(f"/api/hq/agents/{a['id']}/heartbeat").json()["status"] == "idle"


def test_existing_building_gains_new_rooms_without_losing_agents(tmp_path):
    """A database seeded before a room existed gets that room on the next start."""
    from sqlalchemy import select

    from app.hq import seed
    from app.hq.models import Room, RoomAsset

    url = f"sqlite:///{tmp_path / 'hq.db'}"
    original = seed.LAYOUT
    seed.LAYOUT = [r for r in original if r["slug"] != "youtube-studio"]
    try:
        with TestClient(create_app(url)) as c:
            a = c.post("/api/hq/agents", json={"name": "Keeper", "room_slug": "vault"}).json()
            with c.app.state.Session() as db:  # simulate the old office entrance decor
                office = db.scalar(select(Room).where(Room.slug == "open-office"))
                db.add(RoomAsset(room_id=office.id, kind="entrance", x=0, z=9.5))
                db.commit()
    finally:
        seed.LAYOUT = original
    with TestClient(create_app(url)) as c:
        rooms = {r["slug"]: r for r in c.get("/api/hq/rooms").json()}
        assert "youtube-studio" in rooms and len(rooms["youtube-studio"]["workstations"]) == 4
        assert not [x for x in rooms["open-office"]["assets"] if x["kind"] == "entrance"]
        agents = c.get("/api/hq/agents").json()
        assert [x["id"] for x in agents] == [a["id"]]
        assert agents[0]["position"]["room_id"] == rooms["vault"]["id"]
        moved = c.post(f"/api/hq/agents/{a['id']}/move", json={"room_slug": "youtube-studio"}).json()
        assert moved["position"]["workstation_id"] in {w["id"] for w in rooms["youtube-studio"]["workstations"]}


def test_old_database_is_upgraded_with_office_front_door(tmp_path):
    """A database from before extra_doors existed gains the column and the office front door."""
    from sqlalchemy import text

    url = f"sqlite:///{tmp_path / 'old.db'}"
    with TestClient(create_app(url)) as c:
        c.post("/api/hq/agents", json={"name": "Keeper"})
        with c.app.state.engine.begin() as conn:
            conn.execute(text("ALTER TABLE hq_rooms DROP COLUMN extra_doors"))
    with TestClient(create_app(url)) as c:
        rooms = {r["slug"]: r for r in c.get("/api/hq/rooms").json()}
        assert rooms["open-office"]["extra_doors"] == ["s"]
        assert rooms["youtube-studio"]["extra_doors"] == []
        assert [a["name"] for a in c.get("/api/hq/agents").json()] == ["Keeper"]


def test_tiktok_level_is_lower(client):
    rooms = {r["slug"]: r for r in client.get("/api/hq/rooms").json()}
    assert rooms["tiktok-studio"]["y"] < 0 == rooms["youtube-studio"]["y"]
    a = client.post("/api/hq/agents", json={"name": "Tok", "room_slug": "tiktok-games"}).json()
    assert a["position"]["room_id"] == rooms["tiktok-games"]["id"] and a["position"]["workstation_id"]


def test_always_on_agent_never_idles(client):
    a = client.post("/api/hq/agents", json={"name": "Cody"}).json()
    on = client.patch(f"/api/hq/agents/{a['id']}", json={"always_on": True, "status": "idle"}).json()
    assert on["status"] == "working" and on["status_message"].startswith("On duty") and on["always_on"]
    busy = client.patch(f"/api/hq/agents/{a['id']}", json={"status": "working", "status_message": "Boardroom money meeting"}).json()
    assert busy["status_message"] == "Boardroom money meeting"
    back = client.patch(f"/api/hq/agents/{a['id']}", json={"status": "idle", "status_message": ""}).json()
    assert back["status"] == "working" and back["status_message"].startswith("On duty")
