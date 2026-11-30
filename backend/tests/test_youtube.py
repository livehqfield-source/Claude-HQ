import pytest
from fastapi.testclient import TestClient

from app.hq.youtube import normalise
from app.main import create_app

UC = "UC" + "a" * 22


def fake_youtube(endpoint, params, token=None):
    """Stand-in for the YouTube Data API (no network in tests)."""
    if endpoint == "channels":
        if params.get("forHandle", "").lower() == "@missing":
            return {"items": []}
        return {"items": [{
            "id": UC,
            "snippet": {"title": "Test Channel", "customUrl": "@testchannel",
                        "thumbnails": {"high": {"url": "https://yt3.example/avatar.jpg"}}},
            "statistics": {"subscriberCount": "12345", "viewCount": "987654", "videoCount": "42",
                           "hiddenSubscriberCount": False},
            "contentDetails": {"relatedPlaylists": {"uploads": "UU" + "a" * 22}},
        }]}
    if endpoint == "playlistItems":
        return {"items": [{"snippet": {"title": f"Video {i}", "publishedAt": "2026-11-0%dT10:00:00Z" % (i + 1),
                                       "resourceId": {"videoId": f"vid{i}"},
                                       "thumbnails": {"medium": {"url": f"https://i.ytimg.example/{i}.jpg"}}}}
                          for i in range(3)]}
    raise AssertionError(endpoint)


@pytest.fixture()
def client(monkeypatch, db_url):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    app = create_app(db_url)
    app.state.youtube_fetch = fake_youtube
    with TestClient(app) as c:
        yield c


@pytest.mark.parametrize("raw,expected", [
    ("https://www.youtube.com/@MyChannel", "@MyChannel"),
    ("youtube.com/@my.channel/videos", "@my.channel"),
    ("@MyChannel", "@MyChannel"),
    ("MyChannel", "@MyChannel"),
    (f"https://www.youtube.com/channel/{UC}", UC),
    (UC, UC),
])
def test_normalise(raw, expected):
    assert normalise(raw) == expected


def test_normalise_rejects_video_links():
    with pytest.raises(ValueError):
        normalise("https://www.youtube.com/watch?v=abc")


def test_without_api_key_channel_is_listed_without_stats(client):
    data = client.post("/api/hq/youtube/channels", json={"channel": "@MyChannel"}).json()
    assert data["api_key_configured"] is False
    ch = data["channels"][0]
    assert ch["title"] == "@MyChannel" and ch["subscriber_count"] is None and ch["view_count"] is None
    assert "YOUTUBE_API_KEY" in ch["sync_error"]


def test_with_api_key_stats_and_latest_videos_are_loaded(client, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "AIza" + "T" * 35)
    with client.websocket_connect("/api/hq/ws") as ws:
        snap = ws.receive_json()
        assert snap["data"]["youtube"]["channels"] == []
        client.post("/api/hq/youtube/channels", json={"channel": "https://youtube.com/@testchannel"})
        msg = ws.receive_json()
    assert msg["type"] == "youtube.state"
    ch = msg["youtube"]["channels"][0]
    assert (ch["title"], ch["handle"], ch["subscriber_count"], ch["view_count"], ch["video_count"]) == \
        ("Test Channel", "@testchannel", 12345, 987654, 42)
    assert [v["id"] for v in ch["latest_videos"]] == ["vid0", "vid1", "vid2"]
    assert ch["sync_error"] == "" and ch["thumbnail_url"].endswith("avatar.jpg")


def test_unknown_channel_is_kept_with_error(client, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "AIza" + "T" * 35)
    ch = client.post("/api/hq/youtube/channels", json={"channel": "@missing"}).json()["channels"][0]
    assert "No YouTube channel found" in ch["sync_error"]


def test_duplicate_and_delete(client):
    client.post("/api/hq/youtube/channels", json={"channel": "@MyChannel"})
    assert client.post("/api/hq/youtube/channels", json={"channel": "mychannel"}).status_code == 409
    cid = client.get("/api/hq/youtube").json()["channels"][0]["id"]
    assert client.delete(f"/api/hq/youtube/channels/{cid}").json()["channels"] == []


def test_studio_has_channel_wall_instead_of_thumbnail_screen(client):
    studio = client.get("/api/hq/rooms/youtube-studio").json()
    kinds = [a["kind"] for a in studio["assets"]]
    assert "channel_wall" in kinds and "wall_screen" not in kinds


def test_existing_studio_is_upgraded_to_channel_wall(tmp_path):
    from sqlalchemy import select

    from app.hq.models import Room, RoomAsset

    url = f"sqlite:///{tmp_path / 'hq.db'}"
    with TestClient(create_app(url)) as c:  # simulate the earlier studio layout
        with c.app.state.Session() as db:
            studio = db.scalar(select(Room).where(Room.slug == "youtube-studio"))
            for a in [a for a in studio.assets if a.kind == "channel_wall"]:
                db.delete(a)
            db.add(RoomAsset(room_id=studio.id, kind="wall_screen", x=-3.2, z=-4.38, props={"pattern": "thumbs"}))
            db.commit()
    with TestClient(create_app(url)) as c:
        kinds = [a["kind"] for a in c.get("/api/hq/rooms/youtube-studio").json()["assets"]]
        assert kinds.count("channel_wall") == 1 and "wall_screen" not in kinds


KEY = "AIza" + "B" * 35


@pytest.mark.parametrize("pasted", [
    KEY, f" {KEY}\n", f'"{KEY}"', f"YOUTUBE_API_KEY={KEY}",
    f"API key created\nUse this key in your application\n{KEY}\nCopy",
])
def test_api_key_picked_out_of_pasted_text(monkeypatch, pasted):
    from app.hq.youtube import api_key, api_key_problem
    monkeypatch.setenv("YOUTUBE_API_KEY", pasted)
    assert api_key() == KEY and api_key_problem() == ""


def test_non_google_key_is_explained(client, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "client_secret_123.apps.googleusercontent.com")
    d = client.post("/api/hq/youtube/channels", json={"channel": "@MyChannel"}).json()
    assert "AIza" in d["api_key_problem"] and "AIza" in d["channels"][0]["sync_error"]
