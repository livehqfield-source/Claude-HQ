#!/usr/bin/env python3
"""Upload one rendered story part as a PRIVATE YouTube draft and add it to the HQ Content Queue
(the story-series counterpart of ../publish_draft.py, which is built for quiz Shorts).

    python3 horror/publish_story.py --part horror/parts/part-11.json --video out/fh/part-11.mp4 \
        --preview out/fh/s11/preview.txt --channel @midnightarchiveslive --publish-at 2026-12-13T18:00:00Z

Nothing becomes public here: the owner approves in the HQ. Refuses to upload a title that is already
in the Content Queue. Exits with code 3 on YouTube's uploadLimitExceeded so callers can stop for the day.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from publish_draft import UPLOAD, hq  # noqa: E402

SERIES = "The Abandoned Farmhouse"
SUMMARY = ("Four teenagers explore a farmhouse that has been empty for eighteen years, "
           "and find recent family photos of themselves on the walls.")
TAGS = ["horror story", "scary stories", "creepy story", "abandoned farmhouse", "abandoned house", "horror shorts",
        "scary shorts", "true horror style", "found photos", "midnight archives", "story series", "shorts"]


ROOM9 = ("Room 9 at the Lowmoor Motor Lodge has been boarded up since 1987. A nineteen-year-old night clerk works the "
         "desk alone, and every night something new happens at 3:07. Each night is a complete story.")


def describe(p):
    """YouTube/HQ description for a story part. Room 9 parts carry series 'ROOM 9'; anything else is the farmhouse."""
    n = p["part"]
    fine = ("Dramatised horror story. Names and events are fictional.\n"
            "Told in the style of a first-person true-life horror story. All visuals, narration and music are original and computer-generated.\n\n")
    if p.get("series") == "THE D.B. COOPER CASE":
        start = f"Start at Part 1: {p['part1_url']}\n\n" if p.get("part1_url") and n > 1 else ""
        nxt = "The final part. Thanks for following the case." if n >= 12 else "A new part every day at 20:00 South Africa time."
        return (f"{p['hook']}\n\nThe D.B. Cooper Case, Part {n} of 12. A real, unsolved 1971 hijacking, retold from public records. "
                "Where sources disagree, we leave it out.\n\n" + start + f"{nxt}\n\n"
                "True case. Visuals, narration and music are an original, computer-generated dramatised reconstruction; "
                "people are shown as silhouettes.\nMain source: FBI, https://www.fbi.gov/news/stories/2006/november/dbcooper_112406\n\n"
                "#Shorts #TrueCrime #DBCooper #Unsolved #Mystery #MidnightArchives")
    if p.get("series") == "ROOM 9":
        nxt = "The last night at the Lowmoor." if n >= 15 else "A new night every day at 20:00 South Africa time."
        return (f"{p['hook']}\n\nRoom 9, Night {n}. {ROOM9}\n\n{nxt}\n\n" + fine +
                "#Shorts #HorrorStory #ScaryStories #CreepyStories #Motel #Room9 #MidnightArchives")
    nxt = "The final part. Thanks for following the story." if p.get("final") else "A new part every day at 20:00 South Africa time."
    return (f"{p['hook']}\n\n{SERIES}, Part {n} of 15. {SUMMARY}\n\n{nxt}\n\n" + fine +
            "#Shorts #HorrorStory #ScaryStories #CreepyStories #AbandonedFarmhouse #MidnightArchives")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--part", required=True); ap.add_argument("--video", required=True); ap.add_argument("--preview", default="")
    ap.add_argument("--channel", default="@midnightarchiveslive"); ap.add_argument("--publish-at", required=True)
    ap.add_argument("--hq", default="https://live-hq.onrender.com"); ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    p = json.load(open(a.part)); base = a.hq.rstrip("/") + "/api/hq"
    title = p["title"][:100]; desc = describe(p)
    existing = hq("GET", base, "/content") or []
    if any(i.get("title") == title for i in existing):
        sys.exit(f"already in the Content Queue: {title}")
    if a.dry_run:
        print(title); print(desc); return
    tok = hq("GET", base, "/content/upload-token?" + urllib.parse.urlencode({"channel": a.channel}))["access_token"]
    meta = {"snippet": {"title": title, "description": desc, "categoryId": "24", "tags": TAGS},
            "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False}}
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
            print("YouTube daily upload limit reached (uploadLimitExceeded)"); sys.exit(3)
        sys.exit(f"YouTube refused the upload: {e.code} {body}")
    with open(a.video, "rb") as f:
        put = urllib.request.Request(location, method="PUT", data=f.read(), headers={"Content-Type": "video/mp4", "Content-Length": str(size)})
    with urllib.request.urlopen(put, timeout=900) as r:
        video = json.loads(r.read())
    vid = video["id"]; print("uploaded private draft:", vid, video.get("status", {}).get("privacyStatus"))
    preview = open(a.preview).read().strip() if a.preview and os.path.exists(a.preview) else ""
    item = hq("POST", base, "/content", {"channel": a.channel, "kind": "short", "title": title, "description": desc, "tags": TAGS,
                                        "youtube_video_id": vid, "preview_jpeg": preview, "publish_at": a.publish_at})
    print(json.dumps({"video_id": vid, "content_id": item.get("id"), "publish_at": item.get("publish_at"), "publish_local": item.get("publish_local")}))


if __name__ == "__main__":
    main()
