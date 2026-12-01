#!/usr/bin/env python3
"""Read new FIVE STACK feedback from Discord (#improvements, #bug-reports, #suggestions).

Prints every message from people (not bots) posted in the last N hours, and downloads attached
screenshots so they can be looked at. Read-only: it never posts or changes anything in Discord.
The bot token is injected by the session's network proxy for discord.com.

    python3 read_feedback.py [hours=13] [out_dir=feedback_shots]
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from setup_five_stack import call  # noqa: E402

GUILD = "1577363304886571151"
CHANNELS = ["improvements", "bug-reports", "suggestions"]
UA = {"User-Agent": "DiscordBot (livehq, 1.0)"}


def main():
    hours = float(sys.argv[1]) if len(sys.argv) > 1 else 13
    out = sys.argv[2] if len(sys.argv) > 2 else "feedback_shots"
    os.makedirs(out, exist_ok=True)
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    ids = {c["name"]: c["id"] for c in call("GET", f"/guilds/{GUILD}/channels")}
    total = 0
    for name in CHANNELS:
        if name not in ids:
            continue
        msgs = call("GET", f"/channels/{ids[name]}/messages?limit=100") or []
        fresh = [m for m in reversed(msgs) if not m["author"].get("bot")
                 and datetime.fromisoformat(m["timestamp"]) >= since]
        print(f"\n## #{name}: {len(fresh)} new message(s)")
        for m in fresh:
            total += 1
            print(f"\n- {m['timestamp'][:16]} by {m['author'].get('global_name') or m['author']['username']}:")
            print("  " + (m["content"] or "(no text)").replace("\n", "\n  "))
            for a in m.get("attachments", []):
                path = os.path.join(out, f"{m['id']}_{a['filename']}")
                try:
                    with urllib.request.urlopen(urllib.request.Request(a["url"], headers=UA), timeout=30) as r:
                        open(path, "wb").write(r.read())
                    print(f"  [screenshot saved: {path}]")
                except Exception as e:  # keep going if one download fails
                    print(f"  [attachment {a['filename']} could not be downloaded: {e}]")
    print(json.dumps({"new_messages": total, "since": since.isoformat()}))


if __name__ == "__main__":
    main()
