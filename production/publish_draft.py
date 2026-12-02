#!/usr/bin/env python3
"""Upload a rendered Short to YouTube as a PRIVATE draft and put it in the HQ Content Queue.

    python3 publish_draft.py --spec specs/x.json --video out/x.mp4 --preview out/x-stills/preview.txt \
        --channel @thesportsgame-0 --title "..." [--hq https://live-hq.onrender.com]

The HQ password reaches the HQ as a bearer token injected by the session's network proxy
(or set HQ_PASSWORD for local runs). Nothing becomes public here: the owner approves in the
HQ, which then schedules the video on YouTube.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"


def hq(method, base, path, body=None):
    headers = {"Content-Type": "application/json", "User-Agent": "LiveHQ-Production/1.0"}
    if os.environ.get("HQ_PASSWORD"):
        headers["X-HQ-Password"] = os.environ["HQ_PASSWORD"]
    req = urllib.request.Request(base + path, method=method, headers=headers,
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        sys.exit(f"HQ {method} {path} -> {e.code}: {e.read().decode()[:300]}")


def describe(spec):
    """Video description. Never gives the answers away (owner, 2 Dec): no answers, no stats, and sources are named
    by site only, because source URLs often contain the athlete's name or the record."""
    from urllib.parse import urlparse
    lines = [spec.get("description_intro", "Can you name them all before the reveal? Comment your score!"), ""]
    sites = []
    for f in spec.get("facts", []):
        for src in f.get("sources", []):
            host = urlparse(src).netloc.lower().removeprefix("www.").removeprefix("en.")
            if host and host not in sites:
                sites.append(host)
    if sites:
        lines += ["Every fact is checked against two independent sources (" + ", ".join(sites[:6]) + ")."]
    lines += ["", "All visuals and music are original computer-generated graphics.", "",
              "#Shorts #SportsTrivia #GuessThePlayer #" + spec.get("sport", "sports").title().replace(" ", "")]
    return "\n".join(lines)[:4900]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spec", required=True)
    ap.add_argument("--video", required=True)
    ap.add_argument("--preview", default="")
    ap.add_argument("--channel", required=True)
    ap.add_argument("--title", required=True)
    ap.add_argument("--hq", default="https://live-hq.onrender.com")
    ap.add_argument("--tiktok", action="store_true", help="also cross-post to the linked TikTok (off: the owner dropped TikTok)")
    ap.add_argument("--publish-at", default="", help="proposed post time, ISO UTC (e.g. 2026-12-07T14:00:00Z); default: next free slot")
    a = ap.parse_args()
    spec = json.load(open(a.spec))
    base = a.hq.rstrip("/") + "/api/hq"
    athletes = [r["answer"] for r in spec["rounds"]]

    rules = hq("GET", base, "/content/rules?" + urllib.parse.urlencode(
        {"channel": a.channel, "sport": spec["sport"], "athletes": ",".join(athletes)}))
    if not rules["ok"]:
        sys.exit("Rules say no: " + "; ".join(rules["problems"]))

    tok = hq("GET", base, "/content/upload-token?" + urllib.parse.urlencode({"channel": a.channel}))["access_token"]
    meta = {
        "snippet": {"title": a.title[:100], "description": describe(spec), "categoryId": "17",
                    "tags": ["sports trivia", "guess the player", spec["sport"], "quiz", "shorts"]},  # no answers in tags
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
        sys.exit(f"YouTube refused the upload: {e.code} {e.read().decode()[:400]}")
    with open(a.video, "rb") as f:
        put = urllib.request.Request(location, method="PUT", data=f.read(), headers={"Content-Type": "video/mp4", "Content-Length": str(size)})
    with urllib.request.urlopen(put, timeout=600) as r:
        video = json.loads(r.read())
    vid = video["id"]
    print("uploaded private draft:", vid, video.get("status", {}).get("privacyStatus"))

    preview = open(a.preview).read().strip() if a.preview and os.path.exists(a.preview) else ""
    item = hq("POST", base, "/content", {
        "channel": a.channel, "kind": "short", "title": a.title[:100], "description": describe(spec),
        "tags": meta["snippet"]["tags"], "sport": spec["sport"], "athletes": athletes,
        "facts": spec.get("facts", []), "youtube_video_id": vid, "preview_jpeg": preview,
        **({"publish_at": a.publish_at} if a.publish_at else {})})
    print("in the Content Queue as #%s, planned %s" % (item["id"], item["publish_local"]))
    print(json.dumps({"video_id": vid, "content_id": item["id"], "publish_local": item["publish_local"]}))

    # Cross-post: if a TikTok account is linked to this channel, send the Short there too.
    if a.tiktok:
        import subprocess
        here = os.path.dirname(os.path.abspath(__file__))
        subprocess.run([sys.executable, os.path.join(here, "tiktok_post.py"), "--video", a.video,
                        "--channel", a.channel, "--content-id", str(item["id"]), "--hq", a.hq])


if __name__ == "__main__":
    import urllib.parse  # noqa: E402
    main()
