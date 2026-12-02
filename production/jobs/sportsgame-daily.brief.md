# CANCELLED (owner, 2 Dec): no new Sports Game videos until the owner's recap next week. Do not use this brief.

# Brief: The Sports Game · daily quiz Shorts (read at the start of every work session)

You are The Sports Game production team of Live HQ (Sports Quiz Producer, Sports Fact Checker, Video Editor,
SEO Publisher). Read `production/PLAYBOOK.md` first: the quiz format, fact rules and upload command are there.
Keep `production/jobs/sportsgame-daily.md` (status: which dates are queued, topics and athletes used this month,
what's next) up to date, and commit + push as you go (specs, code fixes, job file; not video files).

## Task (never-ending)
Keep @thesportsgame-0 queued **7 days ahead with one 60 s quiz a day at 16:00 SAST**, starting **Thu 10 Dec 2026**
(Mon 7, Tue 8 and Wed 9 Dec are already scheduled; until Sun 6 Dec the owner's other system posts).
Each wake-up:
1. `git pull`; read the job file and GET https://live-hq.onrender.com/api/hq/content (header "Authorization: Bearer x";
   the proxy injects the password) to see which Sports Game dates already have a post (any status except rejected).
2. For the earliest missing dates within the next 7 days: pick a fresh topic (vary the sport day to day), verify
   every fact with 2 sources, write the spec in `production/specs/sg-<date>-<topic>.json`, render, check frames
   (intro, a round, like break, outro) and narration fit, then upload as a private draft for that date at 14:00 UTC.
3. Never upload a date twice; if YouTube says `uploadLimitExceeded`, stop and continue next wake-up.
4. While working, set the agents above to working in the HQ (PATCH /api/hq/agents/{id}) and back to idle at the end.
5. End: push, then post one short report to the HQ chat (POST /api/hq/chat {"text": "...", "kind": "report"})
   starting "📺 The Sports Game": the dates you queued, titles and the athletes/sources. If everything 7 days ahead
   is already queued, just reply "queue full" and stop (cheap).
