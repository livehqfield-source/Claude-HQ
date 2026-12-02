"""Content queue, the owner's rules, slot rotation, YouTube scheduling and the time experiment."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

UC = "UC" + "s" * 22
CALLS = []


def fake_fetch(endpoint, params, token=None):
    if endpoint == "channels":
        return {"items": [{"id": UC, "snippet": {"title": "Thesportsgame", "customUrl": "@thesportsgame-0"},
                           "statistics": {"subscriberCount": "19"}, "contentDetails": {"relatedPlaylists": {}}}]}
    if endpoint == "videos" and params.get("part") == "statistics":
        return {"items": [{"statistics": {"viewCount": "321", "likeCount": "12", "commentCount": "3"}}]}
    if endpoint == "analytics":
        return {"columnHeaders": [], "rows": []}
    return {"items": []}


def fake_post(url, data):
    return {"access_token": "tok", "refresh_token": "r", "expires_in": 3600}


def fake_json(method, url, body, token):
    CALLS.append((method, url, body, token))
    if method == "GET":
        return {"items": [{"snippet": {"title": "YT title", "description": "YT description", "tags": ["quiz"]}}]}
    return {"id": body["id"], "status": body["status"]}


@pytest.fixture()
def client(monkeypatch, db_url):
    CALLS.clear()
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "pw")
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "1-a.apps.googleusercontent.com")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "GOCSPX-x")
    app = create_app(db_url)
    app.state.youtube_fetch, app.state.google_post, app.state.youtube_json = fake_fetch, fake_post, fake_json
    with TestClient(app, base_url="https://hq.example", headers={"X-HQ-Password": "pw"}) as c:
        # connect the channel through the real OAuth callback
        c.post("/api/hq/admin/login", json={"password": "pw"})
        import urllib.parse
        r = c.get("/api/hq/youtube/oauth/start", follow_redirects=False)
        state = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers["location"]).query)["state"][0]
        c.get("/api/hq/youtube/oauth/callback", params={"code": "x", "state": state}, follow_redirects=False)
        yield c


def draft(c, athlete="Siya Kolisi", sport="rugby", **kw):
    return c.post("/api/hq/content", json={"channel": "@thesportsgame-0", "title": f"Guess {athlete}", "sport": sport,
                                           "athletes": [athlete], "youtube_video_id": "vid123", **kw})


def test_needs_unlock_or_agent_password(client):
    assert client.get("/api/hq/content", headers={"X-HQ-Password": ""}).status_code in (200, 401)
    client.post("/api/hq/admin/logout")
    assert client.get("/api/hq/content", headers={"X-HQ-Password": "wrong"}).status_code == 401


def test_rules_top15_and_two_per_athlete_per_month(client):
    assert draft(client, sport="darts").status_code == 409
    assert draft(client, sport="Soccer", athlete="Lionel Messi").status_code == 201  # alias -> football
    month = datetime.now(timezone.utc).replace(day=15, hour=12)
    for _ in range(2):
        assert draft(client, publish_at=month.isoformat()).status_code == 201
    r = draft(client, publish_at=month.isoformat())
    assert r.status_code == 409 and "max 2" in r.json()["detail"]
    nxt = (month.replace(day=1) + timedelta(days=40)).replace(day=10)
    assert draft(client, publish_at=nxt.isoformat()).status_code == 201  # next month is fine
    chk = client.get("/api/hq/content/rules", params={"channel": "@thesportsgame-0", "sport": "rugby",
                                                      "athletes": "Siya Kolisi", "when": month.isoformat()}).json()
    assert chk["ok"] is False


def test_slots_rotate_and_are_not_reused(client):
    s = client.get("/api/hq/content/slots", params={"channel": "@thesportsgame-0", "count": 8}).json()
    assert len(s) == 8 and len({x["publish_at"] for x in s}) == 8
    assert len({x["slot"] for x in s}) == 4  # all 4 candidate times get used across days
    d = draft(client).json()
    assert d["publish_at"] == s[0]["publish_at"]  # draft takes the next free slot
    s2 = client.get("/api/hq/content/slots", params={"channel": "@thesportsgame-0", "count": 1}).json()
    assert s2[0]["publish_at"] != d["publish_at"]


def test_approve_schedules_on_youtube(client):
    d = draft(client).json()
    out = client.post(f"/api/hq/content/{d['id']}/approve", json={}).json()
    assert out["status"] == "scheduled"
    method, url, body, token = CALLS[-1]
    assert method == "PUT" and "videos?part=status" in url and token == "tok"
    assert body["status"]["privacyStatus"] == "private" and body["status"]["publishAt"].endswith("Z")
    # a scheduled item can be moved to a new time (re-approve)
    later = (datetime.now(timezone.utc) + timedelta(hours=5)).replace(microsecond=0)
    again = client.post(f"/api/hq/content/{d['id']}/approve", json={"publish_at": later.isoformat()}).json()
    assert again["status"] == "scheduled"
    assert CALLS[-1][2]["status"]["publishAt"] == later.strftime("%Y-%m-%dT%H:%M:%SZ")


def test_preview_makes_draft_unlisted_and_reject_hides_it(client):
    d = draft(client).json()
    out = client.post(f"/api/hq/content/{d['id']}/preview").json()
    assert out["playable"] is True and out["video_id"] == d["youtube_video_id"]
    assert out["title"] == "YT title" and out["description"] == "YT description" and out["tags"] == ["quiz"]
    put = [c for c in CALLS if c[0] == "PUT"][-1]
    assert put[2]["status"]["privacyStatus"] == "unlisted" and "publishAt" not in put[2]["status"]
    rej = client.post(f"/api/hq/content/{d['id']}/reject").json()
    assert rej["status"] == "rejected"
    assert CALLS[-1][2]["status"]["privacyStatus"] == "private"


def test_plan_and_experiment_stats(client):
    client.put("/api/hq/content/plan", params={"channel": "@thesportsgame-0"},
               json={"times": ["18:00", "08:15"], "per_day": 1, "mode": "experiment"})
    d = draft(client).json()
    assert d["slot"] in ("08:15", "18:00")
    client.post(f"/api/hq/content/{d['id']}/approve", json={})
    # pretend it went live 3 days ago
    from app.hq.content import ContentItem
    with client.app.state.Session() as db:
        db.get(ContentItem, d["id"]).publish_at = datetime.now(timezone.utc) - timedelta(days=3)
        db.commit()
    assert client.post("/api/hq/content/collect-stats").json()["snapshots"] == 2
    ex = client.get("/api/hq/content/experiment", params={"channel": "@thesportsgame-0"}).json()
    assert ex["slots"][0]["avg_views_24h"] == 321 and ex["best_24h"] == d["slot"]


def test_upload_token_for_production(client):
    t = client.get("/api/hq/content/upload-token", params={"channel": "@thesportsgame-0"}).json()
    assert t["access_token"] == "tok" and t["channel_id"] == UC


def test_scheduled_items_show_published_once_due(client):
    d = draft(client).json()
    client.post(f"/api/hq/content/{d['id']}/approve", json={})
    from app.hq.content import ContentItem
    with client.app.state.Session() as db:
        db.get(ContentItem, d["id"]).publish_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    assert [c["status"] for c in client.get("/api/hq/content").json() if c["id"] == d["id"]] == ["published"]
