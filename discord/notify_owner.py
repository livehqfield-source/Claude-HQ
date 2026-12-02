#!/usr/bin/env python3
"""Discord messages to the owner from Cody / the HQ (the owner asked: "when there is something to be approved
send me a discord message"). The FIVE STACK HQ bot DMs the owner of the FIVE STACK server; if DMs are blocked it
posts in the private #cody-reports staff channel instead. The bot token is injected by the network proxy.

    python3 notify_owner.py message "text" [--title "..."]     # any message (reports, decisions needed)
    python3 notify_owner.py approvals                          # new videos waiting for approval (each sent once)
"""
import argparse
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from setup_five_stack import call  # noqa: E402

GUILD = "1577363304886571151"
HQ = "https://live-hq.onrender.com"
STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "notified.json")  # queue ids already announced
COLORS = {"Thesportsgame": 0x22C55E, "Midnight Archives Live": 0xA78BFA, "Story Me Bro": 0xFB923C}


def _owner_channel() -> str:
    owner = call("GET", f"/guilds/{GUILD}")["owner_id"]
    try:
        return call("POST", "/users/@me/channels", {"recipient_id": owner})["id"]
    except RuntimeError:
        return _fallback_channel()


def _fallback_channel() -> str:
    chans = call("GET", f"/guilds/{GUILD}/channels")
    for c in chans:
        if c["name"] == "cody-reports":
            return c["id"]
    staff = next((c["id"] for c in chans if c["type"] == 4 and "STAFF" in c["name"]), None)
    everyone = GUILD
    return call("POST", f"/guilds/{GUILD}/channels", {
        "name": "cody-reports", "type": 0, "parent_id": staff, "topic": "Cody's reports and approval requests for the owner.",
        "permission_overwrites": [{"id": everyone, "type": 0, "deny": str(1 << 10)}]})["id"]


def send(text: str, title: str = "", embeds=None) -> None:
    ch = _owner_channel()
    body = {"content": (f"**{title}**\n" if title else "") + text[:1800]}
    if embeds:
        body["embeds"] = embeds[:10]
    try:
        call("POST", f"/channels/{ch}/messages", body)
    except RuntimeError:  # DMs closed: use the private staff channel
        call("POST", f"/channels/{_fallback_channel()}/messages", body)


def approvals() -> int:
    req = urllib.request.Request(f"{HQ}/api/hq/content", headers={"Authorization": "Bearer x"})
    items = json.load(urllib.request.urlopen(req, timeout=90))
    seen = set(json.load(open(STATE))) if os.path.exists(STATE) else set()
    new = sorted([c for c in items if c["status"] == "draft" and c.get("publish_at") and c["id"] not in seen],
                 key=lambda c: c["publish_at"])
    if not new:
        print("nothing new to approve")
        return 0
    embeds = [{"title": c["title"][:250], "color": COLORS.get(c["channel"].strip(), 0x38BDF8),
               "description": f"{c['channel'].strip()} · posts **{c['publish_local']}** (SA time)",
               "url": f"https://youtu.be/{c['youtube_video_id']}" if c.get("youtube_video_id") else HQ} for c in new]
    for i in range(0, len(embeds), 10):
        send(f"{len(new)} new video(s) need your approval. Open the HQ → 📅 Calendar → click a post → "
             f"watch it → Approve or Decline.\n{HQ}", title="🎬 Waiting for your approval" if i == 0 else "",
             embeds=embeds[i:i + 10])
    seen.update(c["id"] for c in new)
    json.dump(sorted(seen), open(STATE, "w"))
    print(f"sent {len(new)} approval request(s)")
    return len(new)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("message")
    m.add_argument("text")
    m.add_argument("--title", default="")
    sub.add_parser("approvals")
    a = ap.parse_args()
    if a.cmd == "message":
        send(a.text, a.title)
        print("sent")
    else:
        approvals()
