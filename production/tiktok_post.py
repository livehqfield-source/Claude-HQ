#!/usr/bin/env python3
"""Send a finished Short to the TikTok account linked to a YouTube channel.

    python3 tiktok_post.py --video out/x.mp4 --channel @thesportsgame-0 --content-id 12

It lands in that account's TikTok inbox as a draft (TikTok app: notification "Your video is
ready"); the owner adds a sound if they like and posts it at the planned time. The caption to
paste is shown in the HQ Content Queue. Uses TikTok's official Content Posting API.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

from publish_draft import hq

API = "https://open.tiktokapis.com/v2"


def tiktok(path, body, token):
    req = urllib.request.Request(API + path, method="POST", data=json.dumps(body).encode(), headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=UTF-8"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.loads(r.read())
    except urllib.error.HTTPError as e:
        out = json.loads(e.read() or b"{}")
    err = out.get("error") or {}
    if err.get("code") not in (None, "", "ok"):
        raise RuntimeError(f"{err.get('code')}: {err.get('message')}")
    return out.get("data", {})


def send(video, token):
    size = os.path.getsize(video)
    if size > 64 * 1024 * 1024:
        raise RuntimeError("video over 64 MB; re-encode smaller")
    init = tiktok("/post/publish/inbox/video/init/", {"source_info": {
        "source": "FILE_UPLOAD", "video_size": size, "chunk_size": size, "total_chunk_count": 1}}, token)
    with open(video, "rb") as f:
        put = urllib.request.Request(init["upload_url"], method="PUT", data=f.read(), headers={
            "Content-Type": "video/mp4", "Content-Length": str(size), "Content-Range": f"bytes 0-{size - 1}/{size}"})
    with urllib.request.urlopen(put, timeout=600):
        pass
    pid = init["publish_id"]
    status = "PROCESSING_UPLOAD"
    for _ in range(40):  # wait until TikTok has it in the inbox
        st = tiktok("/post/publish/status/fetch/", {"publish_id": pid}, token)
        status = st.get("status", status)
        if status in ("SEND_TO_USER_INBOX", "PUBLISH_COMPLETE"):
            return pid, "sent_to_inbox"
        if status == "FAILED":
            raise RuntimeError(st.get("fail_reason") or "TikTok rejected the video")
        time.sleep(6)
    return pid, "processing"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True)
    ap.add_argument("--channel", required=True, help="YouTube channel the Short was made for")
    ap.add_argument("--content-id", type=int, required=True)
    ap.add_argument("--hq", default="https://live-hq.onrender.com")
    a = ap.parse_args()
    base = a.hq.rstrip("/") + "/api/hq"
    t = hq("GET", base, "/content/tiktok-token?" + urllib.parse.urlencode({"channel": a.channel}))
    try:
        pid, status = send(a.video, t["access_token"])
    except Exception as e:
        hq("POST", base, f"/content/{a.content_id}/tiktok", {"status": f"failed: {e}"[:300]})
        sys.exit(f"TikTok upload failed: {e}")
    hq("POST", base, f"/content/{a.content_id}/tiktok", {"status": status, "publish_id": pid})
    print(f"TikTok {t['handle']}: {status} ({pid})")


if __name__ == "__main__":
    import urllib.parse  # noqa: E402
    main()
