"""Owner unlock + 'Connect YouTube account' flow, with Google faked out."""
import urllib.parse

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

UC = "UC" + "m" * 22
CALLS = []


def fake_fetch(endpoint, params, token=None):
    CALLS.append((endpoint, params, token))
    assert token == "access-1", "private calls must use the OAuth token, not an API key"
    if endpoint == "channels":
        return {"items": [{"id": UC, "snippet": {"title": "Midnight Archives", "customUrl": "@midnightarchiveslive",
                                                 "thumbnails": {"high": {"url": "https://x/a.jpg"}}},
                           "statistics": {"subscriberCount": "2100", "viewCount": "54000", "videoCount": "37"},
                           "contentDetails": {"relatedPlaylists": {"uploads": "UUx"}}}]}
    if endpoint == "playlistItems":
        return {"items": []}
    if endpoint == "analytics":
        if "dimensions" in params:
            return {"columnHeaders": [{"name": "video"}, {"name": "views"}, {"name": "estimatedMinutesWatched"}],
                    "rows": [["v1", 900, 3000], ["v2", 400, 1200]]}
        if "estimatedRevenue" in params["metrics"]:
            raise RuntimeError("YouTube API: Forbidden")  # channel not monetised
        return {"columnHeaders": [{"name": n} for n in params["metrics"].split(",")],
                "rows": [[5000, 16000, 190, 120, 8]]}
    if endpoint == "videos":
        return {"items": [{"id": "v1", "snippet": {"title": "Ghost story #1", "thumbnails": {}}},
                          {"id": "v2", "snippet": {"title": "Ghost story #2", "thumbnails": {}}}]}
    raise AssertionError(endpoint)


def fake_post(url, data):
    CALLS.append(("post", url, data))
    if "revoke" in url:
        return {}
    if data["grant_type"] == "authorization_code":
        assert data["code"] == "good-code"
        return {"access_token": "access-1", "refresh_token": "refresh-SECRET", "expires_in": 3600}
    return {"access_token": "access-1", "expires_in": 3600}


@pytest.fixture()
def client(monkeypatch, db_url):
    CALLS.clear()
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "open sesame")
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "123-abc.apps.googleusercontent.com")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "GOCSPX-test_secret")
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    app = create_app(db_url)
    app.state.youtube_fetch = fake_fetch
    app.state.google_post = fake_post
    with TestClient(app, base_url="https://live-hq.example") as c:
        yield c


def unlock(c):
    assert c.post("/api/hq/admin/login", json={"password": "open sesame"}).json()["admin"] is True


def connect(c):
    r = c.get("/api/hq/youtube/oauth/start", follow_redirects=False)
    assert r.status_code == 302
    q = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers["location"]).query)
    assert q["access_type"] == ["offline"] and "yt-analytics.readonly" in q["scope"][0]
    assert q["redirect_uri"] == ["https://live-hq.example/api/hq/youtube/oauth/callback"]
    return c.get("/api/hq/youtube/oauth/callback", params={"code": "good-code", "state": q["state"][0]},
                 follow_redirects=False)


def test_admin_login(client):
    assert client.get("/api/hq/admin/me").json() == {"configured": True, "admin": False}
    assert client.post("/api/hq/admin/login", json={"password": "nope"}).status_code == 401
    unlock(client)
    assert client.get("/api/hq/admin/me").json()["admin"] is True
    client.post("/api/hq/admin/logout")
    assert client.get("/api/hq/admin/me").json()["admin"] is False


def test_private_routes_need_unlock(client):
    assert client.get("/api/hq/youtube/private").status_code == 401
    assert client.get("/api/hq/youtube/oauth/start", follow_redirects=False).status_code == 401


def test_connect_adds_channel_with_private_stats(client):
    # a channel added earlier by handle gets linked, not duplicated
    client.post("/api/hq/youtube/channels", json={"channel": "@midnightarchiveslive"})
    unlock(client)
    r = connect(client)
    assert r.status_code == 302 and r.headers["location"] == "/?youtube=connected"

    pub = client.get("/api/hq/youtube").json()
    assert len(pub["channels"]) == 1
    ch = pub["channels"][0]
    assert (ch["title"], ch["subscriber_count"], ch["connected"]) == ("Midnight Archives", 2100, True)
    assert "private_stats" not in ch and "revenue" not in str(pub)  # nothing private in public payload

    priv = client.get("/api/hq/youtube/private").json()
    s = priv["stats"][str(ch["id"])]
    assert (s["views"], s["watch_minutes"], s["subscribers_gained"], s["subscribers_lost"]) == (5000, 16000, 120, 8)
    assert s["revenue"] is None  # not monetised -> unknown, never invented
    assert [v["title"] for v in s["top_videos"]] == ["Ghost story #1", "Ghost story #2"]
    assert priv["accounts"][0]["label"] == "Midnight Archives"


def test_tokens_are_encrypted_at_rest(client):
    unlock(client)
    connect(client)
    from app.hq.youtube import YouTubeAccount
    with client.app.state.Session() as db:
        acct = db.query(YouTubeAccount).one()
        assert "refresh-SECRET" not in acct.refresh_token_enc and acct.refresh_token_enc


def test_callback_rejects_bad_state(client):
    unlock(client)
    client.get("/api/hq/youtube/oauth/start", follow_redirects=False)
    r = client.get("/api/hq/youtube/oauth/callback", params={"code": "good-code", "state": "forged"},
                   follow_redirects=False)
    assert "youtube=error" in r.headers["location"]


def test_disconnect_revokes_and_clears_private_data(client):
    unlock(client)
    connect(client)
    acct_id = client.get("/api/hq/youtube/private").json()["accounts"][0]["id"]
    out = client.delete(f"/api/hq/youtube/accounts/{acct_id}").json()
    assert out == {"accounts": [], "stats": {}}
    assert any(c[0] == "post" and "revoke" in c[1] for c in CALLS)
    assert client.get("/api/hq/youtube").json()["channels"][0]["connected"] is False


def test_oauth_secret_in_api_key_slot_is_explained(client, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "GOCSPX-oops")
    assert "GOOGLE_CLIENT_SECRET" in client.get("/api/hq/youtube").json()["api_key_problem"]


def test_reconnecting_updates_the_same_connection(client):
    unlock(client)
    connect(client)
    connect(client)  # e.g. to grant new permissions
    priv = client.get("/api/hq/youtube/private").json()
    assert len(priv["accounts"]) == 1
    assert client.get("/api/hq/youtube").json()["connected_accounts"] == 1
