#!/usr/bin/env python3
"""Build the FIVE STACK Discord server: roles, categories, channels, permissions and the first messages.
Safe to re-run (existing roles/channels are reused by name). The bot token is injected by the session's
network proxy for discord.com, so no token appears here.

    python3 setup_five_stack.py <guild_id>
"""
import json
import sys
import time
import urllib.error
import urllib.request

API = "https://discord.com/api/v10"
VIEW, SEND, CONNECT = 1 << 10, 1 << 11, 1 << 20


def call(method, path, body=None):
    for _ in range(6):
        req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Content-Type": "application/json", "User-Agent": "DiscordBot (livehq, 1.0)"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(float(json.loads(e.read()).get("retry_after", 2)) + 0.3)
                continue
            raise RuntimeError(f"{method} {path} -> {e.code}: {e.read().decode()[:300]}")
    raise RuntimeError("rate limited too long")


ORANGE, CYAN, GREEN, GREY = 0xFF7A1A, 0x1FE0FF, 0x57F287, 0x99AAB5
ROLES = [
    ("Developer", ORANGE, True), ("Moderator", GREEN, True), ("Tester", CYAN, True),
    ("❄️ Frostfang", 0x96E1FF, False), ("🐍 Venomcoil", 0x78FF5A, False), ("🔥 Infernox", 0xFF5A28, False),
    ("🛡️ Ironclad", 0xE6BE5A, False), ("⚡ Velocity", 0xFFEB3C, False), ("Member", GREY, False),
]
READ_ONLY = {"welcome", "rules", "announcements", "patch-notes", "faq"}
LAYOUT = [
    ("📢 INFO", [("welcome", 0, "Start here: what FIVE STACK is and how to join in."), ("rules", 0, "Server rules: read before chatting."),
                ("announcements", 0, "News about FIVE STACK and our channels."), ("patch-notes", 0, "What changed in each game update."),
                ("faq", 0, "Frequently asked questions.")]),
    ("💬 COMMUNITY", [("general", 0, "Talk about anything (keep it friendly)."), ("clips-and-highlights", 0, "Share your best FIVE STACK moments."),
                     ("memes", 0, "Memes, keep them clean."), ("suggestions", 0, "Ideas for the game and the server.")]),
    ("🎮 FIVE STACK", [("looking-for-squad", 0, "Find players for a 5-stack: say your legend and region."),
                      ("legends-strategy", 0, "Frostfang, Venomcoil, Infernox, Ironclad, Velocity: tips and combos."),
                      ("bug-reports", 0, "Found a bug? What happened, where on the map, phone or PC."),
                      ("test-nights", 0, "Testers: test night plans and feedback.")]),
    ("💡 IMPROVEMENTS", [("improvements", 0, "Ideas to make FIVE STACK better: what to add, change or fix. One idea per message.")]),
    ("🏆 EVENTS", [("events", 0, "Upcoming community events."), ("giveaways", 0, "Giveaways (free prizes only).")]),
    ("🔊 VOICE", [("Lobby", 2, None), ("Squad 1", 2, 5), ("Squad 2", 2, 5), ("Squad 3", 2, 5), ("Squad 4", 2, 5), ("Test Night", 2, None)]),
    ("🛠 STAFF", [("mod-chat", 0, "Staff only."), ("mod-log", 0, "Staff only: moderation notes.")]),
]

WELCOME = {
    "title": "Welcome to FIVE STACK 🔥",
    "description": ("**FIVE STACK** is our 5v5 round-based tactical shooter on Roblox.\n\n"
                    "⚔️ **Attackers** plant the bomb on **A** or **B**. 🛡️ **Defenders** stop the plant or defuse it.\n"
                    "🏆 First team to **7 rounds** wins. Pick your **legend** at the start and play it all match.\n\n"
                    "**Legends:** ❄️ Frostfang · 🐍 Venomcoil · 🔥 Infernox · 🛡️ Ironclad · ⚡ Velocity\n\n"
                    "👉 Read <#RULES>, then say hi in <#GENERAL> and find a squad in <#LFG>.\n"
                    "🧪 The game is in **early testing**: report bugs in <#BUGS>."),
    "color": ORANGE,
}
RULES = {
    "title": "📜 Server rules",
    "description": ("1. **Be respectful.** No harassment, hate speech, racism or bullying.\n"
                    "2. **Keep it clean.** No NSFW, gore or shocking content.\n"
                    "3. **No spam** or self-promotion without asking a moderator.\n"
                    "4. **No cheating, exploits or scams.** Report bugs in #bug-reports instead of abusing them.\n"
                    "5. **Keep personal info private** (yours and others').\n"
                    "6. **Follow Discord's Terms and Roblox's Community Standards.**\n"
                    "7. **Moderators have the final say.** Problems? Message a @Moderator.\n\n"
                    "Breaking the rules can mean a warning, a mute, a kick or a ban."),
    "color": GREEN,
}
FAQ = {
    "title": "❓ FAQ",
    "description": ("**How do I play FIVE STACK?** It is in early testing. Testers get access first; watch #announcements.\n"
                    "**Is it free?** Yes. Cosmetics only later, never pay-to-win.\n"
                    "**Phone, PC or console?** All three.\n"
                    "**What are legends?** Five characters with two abilities each (Q and F). One of each legend per team.\n"
                    "**What does the map look like?** Foundry has 3 lanes: **A lane** (left), **B lane** (middle) and **C lane** (right).\n"
                    "**Where are the bomb sites?** Two sites: **A Bomb** site on A lane and **B Bomb** site on C lane. The middle B lane has no bomb site.\n"
                    "**Is there a map?** Press **TAB** in a match (or tap **MAP** on phone) for a top-down map: walls, lanes A/B/C, bomb sites, you, your teammates and the bomb. Enemies are never shown.\n"
                    "**How do I plant?** Carry the bomb to site A (A lane) or site B (C lane) and hold **E** (or tap PLANT on phone).\n"
                    "**What weapons are there?** 8 guns, 2 of each type:\n"
                    "🔫 **Pistols:** G-19 (free every round, accurate) · Titan 357 (¢500, hard-hitting revolver)\n"
                    "💨 **SMGs:** Viper-7 (¢1100, accurate) · Vortex (¢1500, fastest fire, empties quickly)\n"
                    "🎯 **Assault rifles:** M4 (¢2900, accurate mid range) · Phantom AR (¢3100, harder hitting, longer range)\n"
                    "🔭 **Snipers:** Titan .50 (¢4700, one-shot kill, 2 zoom levels) · Ghost AX (¢2600, faster, headshot kills)\n"
                    "**How do I buy?** The buy menu opens by itself at the start of every buy phase. Hover a gun to see its stats, click to buy. Closed it? Press **B** (or tap BUY) to open it again. Snipers: hold right mouse (or tap SCOPE) to zoom.\n"
                    "**Found a bug?** Post it in #bug-reports: what happened, where, and your device."),
    "color": CYAN,
}
ANNOUNCE = ("📢 **FIVE STACK Discord is open!**\n\nThe 5v5 search & destroy shooter on Roblox is in **early testing**. "
            "Grab a squad in #looking-for-squad, share clips in #clips-and-highlights and tell us what to improve in #suggestions. "
            "Test nights will be posted in #events. See you on Foundry. 💣")


def main(guild):
    roles = {r["name"]: r for r in call("GET", f"/guilds/{guild}/roles")}
    everyone = guild  # @everyone role id == guild id
    for name, color, hoist in ROLES:
        if name not in roles:
            roles[name] = call("POST", f"/guilds/{guild}/roles", {"name": name, "color": color, "hoist": hoist, "mentionable": name in ("Tester", "Moderator")})
            print("role +", name)
    staff_ids = [roles["Developer"]["id"], roles["Moderator"]["id"]]

    chans = call("GET", f"/guilds/{guild}/channels")
    by = {(c["name"], c.get("parent_id")): c for c in chans}
    cats = {c["name"]: c for c in chans if c["type"] == 4}
    made = {}
    for pos, (cat, items) in enumerate(LAYOUT):
        overwrites = []
        if cat == "🛠 STAFF":
            overwrites = [{"id": everyone, "type": 0, "deny": str(VIEW), "allow": "0"}] + [{"id": rid, "type": 0, "allow": str(VIEW | SEND), "deny": "0"} for rid in staff_ids]
        c = cats.get(cat) or call("POST", f"/guilds/{guild}/channels", {"name": cat, "type": 4, "position": pos, "permission_overwrites": overwrites})
        if cat not in cats:
            print("category +", cat)
        for name, kind, extra in items:
            # reuse Discord's default #general / General voice if present anywhere
            existing = by.get((name, c["id"])) or next((x for x in chans if x["name"].lower() == name.lower() and x["type"] == kind), None)
            body = {"parent_id": c["id"]}
            if kind == 0 and extra:
                body["topic"] = extra
            if kind == 2 and isinstance(extra, int):
                body["user_limit"] = extra
            if name in READ_ONLY:
                body["permission_overwrites"] = [{"id": everyone, "type": 0, "deny": str(SEND), "allow": str(VIEW)}] + [{"id": rid, "type": 0, "allow": str(SEND), "deny": "0"} for rid in staff_ids]
            elif cat == "🛠 STAFF":
                body["permission_overwrites"] = overwrites
            if existing:
                made[name] = call("PATCH", f"/channels/{existing['id']}", body)
            else:
                made[name] = call("POST", f"/guilds/{guild}/channels", {"name": name, "type": kind, **body})
                print("channel +", cat, "/", name)
    # tidy Discord's empty default categories + default "General" voice
    for c in call("GET", f"/guilds/{guild}/channels"):
        if c["type"] == 4 and c["name"].lower() in ("text channels", "voice channels"):
            if not any(x.get("parent_id") == c["id"] for x in call("GET", f"/guilds/{guild}/channels")):
                call("DELETE", f"/channels/{c['id']}")
                print("removed empty default category", c["name"])
        default_cats = [x["id"] for x in call("GET", f"/guilds/{guild}/channels") if x["type"] == 4 and x["name"].lower() in ("text channels", "voice channels")]
        if c["type"] == 2 and c["name"] == "General" and (c.get("parent_id") is None or c.get("parent_id") in default_cats):
            call("DELETE", f"/channels/{c['id']}")
            print("removed default voice 'General' (replaced by Lobby)")

    for c in call("GET", f"/guilds/{guild}/channels"):
        if c["type"] == 4 and c["name"].lower() in ("text channels", "voice channels"):
            if not any(x.get("parent_id") == c["id"] for x in call("GET", f"/guilds/{guild}/channels")):
                call("DELETE", f"/channels/{c['id']}")
                print("removed empty default category", c["name"])

    # server settings: medium verification, scan all media, notifications only for mentions, joins in #general
    call("PATCH", f"/guilds/{guild}", {"verification_level": 2, "explicit_content_filter": 2, "default_message_notifications": 1,
                                       "system_channel_id": made["general"]["id"]})

    # first messages (only if the channel is still empty)
    def post_once(ch, payload):
        if not call("GET", f"/channels/{made[ch]['id']}/messages?limit=1"):
            call("POST", f"/channels/{made[ch]['id']}/messages", payload)
            print("posted in #" + ch)
    w = dict(WELCOME)
    w["description"] = (w["description"].replace("#RULES", made["rules"]["id"]).replace("#GENERAL", made["general"]["id"])
                        .replace("#LFG", made["looking-for-squad"]["id"]).replace("#BUGS", made["bug-reports"]["id"]))
    post_once("welcome", {"embeds": [w]})
    post_once("rules", {"embeds": [RULES]})
    post_once("faq", {"embeds": [FAQ]})
    post_once("announcements", {"content": ANNOUNCE})
    invite = call("POST", f"/channels/{made['welcome']['id']}/invites", {"max_age": 0, "max_uses": 0, "unique": False})
    print("INVITE https://discord.gg/" + invite["code"])


if __name__ == "__main__":
    main(sys.argv[1])
