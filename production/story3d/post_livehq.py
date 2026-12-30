#!/usr/bin/env python3
"""Schedule a finished Story 3D episode on YouTube + TikTok through the LiveHQ app.

    python3 story3d/post_livehq.py --series worstsuper --ep 1 --at 2026-12-23T15:00:00Z

Creates a LiveHQ post for the brand's YouTube and TikTok accounts, uploads the full video to YouTube
(private until it publishes), attaches a TikTok-sized copy (<8 MB) that TikTok Direct Post publishes to the
profile at the scheduled time, then sets the post to scheduled. The LiveHQ API key is injected by the proxy.
"""
import argparse
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

API = os.environ.get("LIVEHQ_API", "https://hqlive.hq-live-639.workers.dev/api")
HERE = os.path.dirname(os.path.abspath(__file__))
PROD = os.path.dirname(HERE)


def req(method, path, data=None, headers=None, raw=None):
    h = {"Content-Type": raw or "application/json", "User-Agent": "curl/8.5.0"}  # Cloudflare blocks Python's default agent
    if raw:
        h["x-livehq-upload"] = "1"
    h.update(headers or {})
    body = data if isinstance(data, (bytes, type(None))) else json.dumps(data).encode()
    r = urllib.request.Request(API + path, method=method, data=body, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=600) as res:
            return json.loads(res.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code} {e.read()[:400]!r}")


def tiktok_copy(src, dst):
    """Re-encode to fit LiveHQ's 8 MB clip limit (720x1280, two-pass bitrate for the length)."""
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).strip())
    vk = int((7.4 * 8 * 1024) / dur) - 96  # kbit/s left for video after 96k audio
    for p in (1, 2):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", "scale=720:1280", "-c:v", "libx264", "-b:v", f"{vk}k", "-pass", str(p),
                        "-passlogfile", dst + ".log", "-preset", "slow"] + (["-an", "-f", "mp4", "/dev/null"] if p == 1 else ["-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", dst]), check=True)
    if os.path.getsize(dst) > 8 * 1024 * 1024:
        raise SystemExit(f"TikTok copy still too big: {os.path.getsize(dst)}")
    return dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", required=True); ap.add_argument("--ep", type=int, required=True); ap.add_argument("--at", required=True)
    ap.add_argument("--brand", default="br_qKNXV2sk34gN")
    a = ap.parse_args()
    d = os.path.join(HERE, a.series)
    spec = {**json.load(open(os.path.join(d, "series.json"))), **json.load(open(os.path.join(d, f"ep{a.ep:02d}.json")))}
    video = os.path.join(PROD, "out", spec["slug"], f"ep{a.ep:02d}", f"ep{a.ep:02d}.mp4")
    if not os.path.exists(video):
        raise SystemExit(f"missing {video}")
    name = spec["series"].title().replace("'S", "'s")
    tag = "".join(w.capitalize() for w in spec["series"].replace("'", "").split())
    last = a.ep == spec.get("episodes", 10)
    text = (f"{spec['description']}\n\n" + (spec.get("lastText", "Season 2 coming soon. Follow so you don't miss it!") if last else spec.get("dailyText", "New episode every day at 17:00. Follow so you don't miss the next one!"))
            + "\n\n" + spec.get("aboutText", f"{name} is an original Story Me Bro series. Story, characters and 3D animation are original; names and events are fictional.")
            + f"\n\n#Shorts #{tag} #AnimatedStory " + spec.get("tags", "#Superhero #Comedy") + f" #Episode{a.ep}")
    # skip if this episode is already in LiveHQ
    for p in req("GET", f"/posts?brand={a.brand}&from=2026-12-01&to=2027-03-01"):
        if (p.get("youtube") or {}).get("title") == spec["title"]:
            if p["status"] == "scheduled" and p.get("clip"):
                print("already scheduled:", p["id"], p["scheduledAt"]); return
            if not (p.get("youtube") or {}).get("videoId"):
                upload_yt(p["id"], video, spec["title"])
            finish(p["id"], video); return
    post = req("POST", "/posts", {"brandId": a.brand, "text": text, "platforms": ["yt", "tt"], "scheduledAt": a.at, "status": "draft",
                                  "youtubeTitle": spec["title"],
                                  "tiktok": {"mode": os.environ.get("TIKTOK_MODE", "inbox"), "privacy": "PUBLIC_TO_EVERYONE", "comment": True, "duet": True, "stitch": True,
                                             "disclose": False, "yourBrand": False, "branded": False}})
    pid = post["id"]; print("post", pid)
    upload_yt(pid, video, spec["title"])
    finish(pid, video)


def upload_yt(pid, video, title):
    size = os.path.getsize(video)
    req("POST", f"/posts/{pid}/youtube/upload", {"size": size, "type": "video/mp4", "title": title})
    off, CH = 0, 8 * 1024 * 1024
    with open(video, "rb") as f:
        while off < size:
            f.seek(off)
            r = req("PUT", f"/posts/{pid}/youtube/chunk", f.read(CH), {"x-offset": str(off)}, raw="application/octet-stream")
            if r.get("videoId"):
                print("youtube", r["videoId"]); break
            off = r["received"]


def finish(pid, video):
    tt = tiktok_copy(video, video.replace(".mp4", ".tiktok.mp4"))
    print("tiktok clip", req("PUT", f"/posts/{pid}/clip", open(tt, "rb").read(), raw="video/mp4").get("url"))
    p = req("PATCH", f"/posts/{pid}", {"status": "scheduled"})
    print("scheduled", p["status"], p["scheduledAt"], (p.get("youtube") or {}).get("videoId"), "tiktok:", bool(p.get("clip")))


if __name__ == "__main__":
    main()
