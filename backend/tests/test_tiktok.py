"""TikTok accounts: add by @handle, 'Connect TikTok' (Login Kit), with TikTok faked out."""
import urllib.parse

import pytest
from fastapi.testclient import TestClient

from app.hq import tiktok
from app.main import create_app

CALLS = []


def fake_call(method, url, body=None, token=None):
    CALLS.append((method, url, body, token))
    if url == tiktok.TOKEN_URL:
        if body["grant_type"] == "authorization_code":
            assert body["code"] == "good-code" and body["client_key"] == "awkey123"
            return {"access_token": "act.1", "refresh_token": "rft.SECRET", "expires_in": 86400, "open_id": "oid-1"}
        return {"access_token": "act.2", "expires_in": 86400, "open_id": "oid-1"}
    if url == tiktok.REVOKE_URL:
        return {}
    assert token in ("act.1", "act.2")
    if "/user/info/" in url:
        return {"data": {"user": {"open_id": "oid-1", "username": "TheSportsGame", "display_name": "The Sports Game",
                                  "avatar_url": "https://p16/a.jpg", "follower_count": 1200, "following_count": 3,
                                  "likes_count": 45000, "video_count": 61, "is_verified": False}},
                "error": {"code": "ok"}}
    if "/video/list/" in url:
        return {"data": {"videos": [{"id": "7", "title": "Quiz", "cover_image_url": "https://p16/c.jpg",
                                     "share_url": "https://www.tiktok.com/@x/video/7", "view_count": 900}]},
                "error": {"code": "ok"}}
    raise AssertionError(url)


@pytest.fixture()
def client(monkeypatch, db_url):
    CALLS.clear()
    monkeypatch.setenv("HQ_ADMIN_PASSWORD", "open sesame")
    monkeypatch.setenv("TIKTOK_CLIENT_KEY", "awkey123")
    monkeypatch.setenv("TIKTOK_CLIENT_SECRET", "tt-secret")
    app = create_app(db_url)
    app.state.tiktok_call = fake_call
    with TestClient(app, base_url="https://live-hq.example") as c:
        yield c


def login(c):
    assert c.post("/api/hq/admin/login", json={"password": "open sesame"}).json()["admin"] is True


def connect(c):
    r = c.get("/api/hq/tiktok/oauth/start", follow_redirects=False)
    q = urllib.parse.parse_qs(urllib.parse.urlparse(r.headers["location"]).query)
    assert q["client_key"] == ["awkey123"] and "user.info.stats" in q["scope"][0]
    assert q["redirect_uri"] == ["https://live-hq.example/api/hq/tiktok/oauth/callback"]
    return c.get("/api/hq/tiktok/oauth/callback", params={"code": "good-code", "state": q["state"][0]},
                 follow_redirects=False)


def test_normalise():
    assert tiktok.normalise("@TheSportsGame") == "@thesportsgame"
    assert tiktok.normalise("https://www.tiktok.com/@story.me_bro?lang=en") == "@story.me_bro"
    with pytest.raises(ValueError):
        tiktok.normalise("not a handle!")


def test_add_by_handle_needs_owner(client):
    assert client.post("/api/hq/tiktok/accounts", json={"account": "@thesportsgame"}).status_code == 401
    login(client)
    st = client.post("/api/hq/tiktok/accounts", json={"account": "@TheSportsGame"}).json()
    assert st["accounts"][0]["handle"] == "@thesportsgame" and st["accounts"][0]["connected"] is False
    assert client.post("/api/hq/tiktok/accounts", json={"account": "thesportsgame"}).status_code == 409
    assert client.get("/api/hq/snapshot").json()["tiktok"]["accounts"][0]["handle"] == "@thesportsgame"


def test_connect_merges_with_handle_and_loads_stats(client):
    login(client)
    client.post("/api/hq/tiktok/accounts", json={"account": "@thesportsgame"})
    r = connect(client)
    assert r.status_code == 302 and "tiktok=connected" in r.headers["location"]
    accts = client.get("/api/hq/tiktok").json()["accounts"]
    assert len(accts) == 1
    a = accts[0]
    assert a["connected"] and a["followers"] == 1200 and a["likes"] == 45000 and a["videos"] == 61
    assert a["latest_videos"][0]["views"] == 900
    assert "SECRET" not in str(client.get("/api/hq/snapshot").json())
    # reconnecting updates the same account
    connect(client)
    assert len(client.get("/api/hq/tiktok").json()["accounts"]) == 1


def test_callback_rejects_bad_state(client):
    login(client)
    client.get("/api/hq/tiktok/oauth/start", follow_redirects=False)
    r = client.get("/api/hq/tiktok/oauth/callback", params={"code": "good-code", "state": "forged"},
                   follow_redirects=False)
    assert "tiktok=error" in r.headers["location"]


def test_remove_revokes(client):
    login(client)
    connect(client)
    aid = client.get("/api/hq/tiktok").json()["accounts"][0]["id"]
    assert client.delete(f"/api/hq/tiktok/accounts/{aid}").json()["accounts"] == []
    assert any(c[1] == tiktok.REVOKE_URL for c in CALLS)


def test_cross_post_link_and_token(client):
    from app.hq.youtube import YouTubeChannel
    with client.app.state.Session() as db:
        db.add(YouTubeChannel(query="@thesportsgame-0", channel_id="UC" + "s" * 22, title="The Sports Game", handle="@thesportsgame-0"))
        db.commit()
        yt_id = db.query(YouTubeChannel).one().id
    login(client)
    assert client.get("/api/hq/content/tiktok-token", params={"channel": "@thesportsgame-0"}).status_code == 404
    connect(client)
    aid = client.get("/api/hq/tiktok").json()["accounts"][0]["id"]
    st = client.put(f"/api/hq/tiktok/accounts/{aid}/link", json={"youtube_channel_id": yt_id}).json()
    assert st["accounts"][0]["youtube_channel_id"] == yt_id
    # signed in before upload permission was granted -> asks to reconnect
    assert client.get("/api/hq/content/tiktok-token", params={"channel": "@thesportsgame-0"}).status_code == 409
    from app.hq.tiktok import TikTokAccount
    with client.app.state.Session() as db:
        db.query(TikTokAccount).one().scope = "user.info.basic,video.upload"
        db.commit()
    t = client.get("/api/hq/content/tiktok-token", params={"channel": "@thesportsgame-0"}).json()
    assert t["handle"] == "@thesportsgame" and t["access_token"].startswith("act.")
