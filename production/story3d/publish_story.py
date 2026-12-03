#!/usr/bin/env python3
"""Upload a rendered Story 3D episode to YouTube as a PRIVATE draft and add it to the HQ Content Queue
with its planned publish time. Skips the upload if the Content Queue already has this title.

    python3 story3d/publish_story.py --ep story3d/episodes/ep01.json --video out/storymebro/ep01/ep01.mp4 \
        --preview out/storymebro/ep01/preview.txt --when 2026-12-03T15:00:00Z [--channel @storymebro]

The HQ password reaches the HQ as a bearer token injected by the session's network proxy. Nothing becomes
public here: the owner approves in the HQ, which then schedules the video on YouTube.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
SERIES_TAGS = ["level 1 human", "story me bro", "animated story", "3d animation", "level up", "stats", "underdog",
               "anime style", "shorts", "animation", "storytime", "power up", "rpg in real life"]


def hq(method, base, path, body=None):
    headers = {"Content-Type": "application/json", "User-Agent": "LiveHQ-Production/1.0", "Authorization": "Bearer x"}
    req = urllib.request.Request(base + path, method=method, headers=headers,
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        sys.exit(f"HQ {method} {path} -> {e.code}: {e.read().decode()[:300]}")


UNDERDOGS_TAGS = ["the underdogs", "story me bro", "soccer story", "football story", "animated story", "3d animation",
                  "underdog story", "school soccer", "comeback", "south africa", "shorts", "sports drama", "episode"]


def describe(spec):
    n = spec["ep"]
    if spec.get("series"):
        last = n >= 10
        lines = [spec.get("description", ""), "",
                 "Season 2 coming soon. Follow so you don't miss it!" if last else f"Episode {n + 1} tomorrow at 17:00. Follow for the next episode!",
                 "", f"{spec['series'].title()} is an original Story Me Bro series. Story, characters and 3D animation are original; "
                 "names, schools and events are fictional.", "",
                 f"#Shorts #TheUnderdogs #SoccerStory #Football #Episode{n}"]
        return "\n".join(lines)[:4900]
    lines = [spec.get("description") or f"Milo Banda woke up able to see everyone's stats. His were the lowest in the city: Level 1. "
             f"Episode {n} of Level 1 Human, an original animated series.", ""]
    lines.append("Next episode tomorrow. Follow to level up with him!" if n < 10 else "Season 2 coming soon. Follow so you don't miss it!")
    lines += ["", "Level 1 Human is an original Story Me Bro series. Story, characters and 3D animation are original; "
              "names and events are fictional.", "",
              f"#Shorts #Level1Human #AnimatedStory #LevelUp #Episode{n}"]
    return "\n".join(lines)[:4900]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    ap.add_argument("--video", required=True)
    ap.add_argument("--preview", default="")
    ap.add_argument("--when", required=True, help="planned publish time, ISO UTC")
    ap.add_argument("--channel", default="@storymebro")
    ap.add_argument("--hq", default="https://live-hq.onrender.com")
    ap.add_argument("--approve", action="store_true", help="also schedule it (only for videos the owner told us to schedule)")
    a = ap.parse_args()
    spec = json.load(open(a.ep))
    sj = os.path.join(os.path.dirname(os.path.abspath(a.ep)), "series.json")
    if os.path.exists(sj):
        spec = {**json.load(open(sj)), **spec}
    base = a.hq.rstrip("/") + "/api/hq"
    title = spec["title"][:100]

    existing = hq("GET", base, "/content?" + urllib.parse.urlencode({"channel": a.channel}))
    for c in existing:
        if c.get("title") == title and c.get("status") != "rejected":
            print(json.dumps({"skipped": True, "content_id": c["id"], "reason": "already in the Content Queue"}))
            return

    tok = hq("GET", base, "/content/upload-token?" + urllib.parse.urlencode({"channel": a.channel}))["access_token"]
    tags = (UNDERDOGS_TAGS if spec.get("series") else SERIES_TAGS) + [f"episode {spec['ep']}"]
    meta = {
        "snippet": {"title": title, "description": describe(spec), "categoryId": "1", "tags": tags},  # 1 = Film & Animation
        "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False},
    }
    size = os.path.getsize(a.video)
    init = urllib.request.Request(UPLOAD, method="POST", data=json.dumps(meta).encode(), headers={
        "Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)})
    try:
        with urllib.request.urlopen(init, timeout=60) as r:
            location = r.headers["Location"]
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:600]
        if "uploadLimitExceeded" in body:
            sys.exit("UPLOAD_LIMIT: YouTube daily upload limit reached, try again next session")
        sys.exit(f"YouTube refused the upload: {e.code} {body}")
    with open(a.video, "rb") as f:
        put = urllib.request.Request(location, method="PUT", data=f.read(), headers={"Content-Type": "video/mp4", "Content-Length": str(size)})
    with urllib.request.urlopen(put, timeout=900) as r:
        video = json.loads(r.read())
    vid = video["id"]
    print("uploaded private draft:", vid, video.get("status", {}).get("privacyStatus"))

    preview = open(a.preview).read().strip() if a.preview and os.path.exists(a.preview) else ""
    item = hq("POST", base, "/content", {
        "channel": a.channel, "kind": "short", "title": title, "description": describe(spec), "tags": tags,
        "youtube_video_id": vid, "preview_jpeg": preview, "publish_at": a.when})
    status = "draft"
    if a.approve:
        ok = hq("POST", base, f"/content/{item['id']}/approve", {})
        status = ok.get("status", "?")
    print(json.dumps({"video_id": vid, "content_id": item["id"], "publish_local": item["publish_local"], "status": status}))


if __name__ == "__main__":
    main()
