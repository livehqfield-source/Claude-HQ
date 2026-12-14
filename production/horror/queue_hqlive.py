#!/usr/bin/env python3
"""Queue a rendered story part in the HQ Live backend (hqlive.hq-live-639.workers.dev, Cloudflare): create a scheduled YouTube post
for the brand, then upload the video through HQ Live in 8 MB pieces (it stays private on YouTube until the post
publishes at its time). The API key is injected by the session's network proxy.

    python3 horror/queue_hqlive.py --part horror/parts/part-11.json --video out/fh/part-11.mp4 \
        --at 2026-12-13T18:00:00Z [--brand br_wjUwJ9o7ouL4] [--status scheduled|draft]

Refuses to create a second post with the same YouTube title.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from publish_story import describe  # noqa: E402

BASE = "https://hqlive.hq-live-639.workers.dev"
CHUNK = 8 * 1024 * 1024


def api(method, path, body=None, raw=None, headers=None, timeout=120):
    h = {"User-Agent": "LiveHQ-Production/1.0", **(headers or {})}
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    if raw is None and body is not None:
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(BASE + path, method=method, data=data, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path} -> {e.code}: {e.read().decode()[:300]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--part", required=True); ap.add_argument("--video", required=True); ap.add_argument("--at", required=True)
    ap.add_argument("--brand", default="br_wjUwJ9o7ouL4"); ap.add_argument("--status", default="scheduled")
    a = ap.parse_args()
    p = json.load(open(a.part)); title = p["title"][:100]
    posts = api("GET", "/api/posts")
    dup = [x for x in posts if x.get("brandId") == a.brand and (x.get("youtube") or {}).get("title") == title]
    if dup and (dup[0].get("youtube") or {}).get("videoId"):
        sys.exit(f"already queued: {title} ({dup[0]['id']})")
    # a new post starts as a draft and is only scheduled once its video is on YouTube (an upload can be refused)
    post = dup[0] if dup else api("POST", "/api/posts", {"brandId": a.brand, "text": describe(p), "platforms": ["yt"],
                                                         "scheduledAt": a.at, "status": "draft", "youtubeTitle": title})
    pid = post["id"]; size = os.path.getsize(a.video)
    print("post", pid, post.get("status"), post.get("scheduledAt"))
    api("POST", f"/api/posts/{pid}/youtube/upload", {"size": size, "type": "video/mp4", "title": title})
    off, tries, vid = 0, 0, None
    with open(a.video, "rb") as f:
        while off < size:
            f.seek(off); piece = f.read(CHUNK)
            try:
                r = api("PUT", f"/api/posts/{pid}/youtube/chunk", raw=piece, timeout=300, headers={
                    "x-livehq-upload": "1", "x-offset": str(off), "content-type": "application/octet-stream"})
            except Exception as e:  # noqa: BLE001
                tries += 1
                if tries >= 4:
                    sys.exit(f"upload stopped at {off}/{size}: {e}")
                time.sleep(3 * tries); continue
            tries = 0
            if r.get("videoId"):
                vid = r["videoId"]; break
            off = r["received"]
            print(f"  {off * 100 // size}%", flush=True)
    if vid and a.status == "scheduled":
        api("PATCH", f"/api/posts/{pid}", {"status": "scheduled", "scheduledAt": a.at})
    print(json.dumps({"post": pid, "videoId": vid, "scheduledAt": post.get("scheduledAt"), "title": title}))


if __name__ == "__main__":
    main()
