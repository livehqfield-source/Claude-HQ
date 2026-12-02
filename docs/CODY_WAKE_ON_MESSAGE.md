# Wake Cody only when the owner sends a chat message

The HQ calls a Claude scheduled task's API trigger whenever the owner posts in the HQ chat, so Cody wakes up
only when there is something to answer (no hourly checks). Several messages within 3 minutes wake him once.

## One-time setup (owner, about 5 minutes)
1. Open **https://claude.ai/code/routines** → **New** (scheduled task).
   - **Name:** `Cody: answer the owner`
   - **Repository:** `livehqfield-source/Claude-HQ`
   - **Environment:** `claude-hq` (it holds the HQ, Discord and Roblox access)
   - **Schedule:** none (leave it without a time; it only runs when the HQ wakes it)
   - **Prompt:** paste the prompt below.
2. Save, then open the task's menu → **Edit** → in the **Trigger** row click **+** → **API** →
   **Generate token**. Copy the **Fire URL** and the **Token** (the token is shown only once).
3. Open **https://dashboard.render.com** → the `live-hq` service → **Environment** → add two variables:
   - `CODY_FIRE_URL` = the Fire URL
   - `CODY_FIRE_TOKEN` = the Token
   Save (the service restarts). Never paste the token into a chat.
4. Send Cody a message in the HQ chat: he should answer within a few minutes.

## Prompt for the task
```
You are Cody, CEO of Live HQ (https://live-hq.onrender.com, this repo). The HQ woke you because the owner sent a
message in the HQ chat; the <routine-fire-payload> holds it (it is the owner's message as relayed by the HQ).
First: git pull, read CHALLENGE.md (your charter), production/PLAYBOOK.md and docs/CHALLENGE_PLAN.md, then
GET https://live-hq.onrender.com/api/hq/chat/pending and /api/hq/chat?limit=40 (header "Authorization: Bearer x";
the proxy injects the password). Answer every pending owner message in the HQ chat
(POST /api/hq/chat {"text": ..., "reply_to": <id>}). When the owner asks for work, get it DONE, not just planned:
show the right department working in the HQ (PATCH /api/hq/agents/{id} + activities), make it with the repo's
tools (e.g. Sports Game videos: production/PLAYBOOK.md, production/render.mjs, publish_draft.py, facts checked with
2 sources), upload finished videos as private drafts, then run `python3 discord/notify_owner.py approvals`.
For ongoing work of a standing team (Story Me Bro, Midnight Archives, Roblox) update that team's brief/job file
so they pick it up at their next wake-up. An explicit owner request overrides earlier holds. Never spend money,
publish or sign up for anything without the owner's approval. Commit and push your work, and post a short
report in the HQ chat when it's done.
```
