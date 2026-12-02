import pytest

from app.main import create_app
from fastapi.testclient import TestClient


@pytest.fixture()
def client(monkeypatch, db_url):
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "pw")
    with TestClient(create_app(db_url)) as c:
        yield c


def test_money_ledger_and_progress(client):
    s = client.get("/api/hq/money/summary").json()
    assert s["goal_zar"] == 1_000_000 and s["total_zar"] == 0 and s["days_left"] > 0
    # adding needs the HQ password
    assert client.post("/api/hq/money", json={"department": "YouTube", "amount_zar": 10}).status_code == 401
    h = {"Authorization": "Bearer pw"}
    a = client.post("/api/hq/money", headers=h, json={"department": "YouTube", "amount_zar": 1250.5, "source": "AdSense payout"})
    assert a.status_code == 201
    client.post("/api/hq/money", headers=h, json={"department": "Roblox", "amount_zar": 300, "source": "DevEx"})
    client.post("/api/hq/money", headers=h, json={"department": "Other", "amount_zar": -50, "source": "domain"})
    s = client.get("/api/hq/money/summary").json()
    assert s["total_zar"] == 1500.5 and s["today_zar"] == 1500.5
    assert s["by_department"]["YouTube"] == 1250.5 and s["remaining_zar"] == 1_000_000 - 1500.5
    assert len(client.get("/api/hq/money", headers=h).json()) == 3
    assert client.post("/api/hq/money", headers=h, json={"department": "YouTube", "amount_zar": 0}).status_code == 422
