# Live HQ playbook: what the owner wants (every team reads this first)

**The R1 000 000 challenge is on (see `CHALLENGE.md`): Cody (CEO) is in charge; follow his briefs and priorities.
Log real money only in the HQ ledger. Teams don't message the owner directly: Cody sends approvals and reports on Discord.**

The owner runs Live HQ from South Africa. The HQ works on its own; the owner watches and approves from the
**📅 Calendar** in the HQ (click a post → watch it → Approve or Decline). Keep the calendar full.

## Always
- **Keep every active channel's calendar filled at least 7 days ahead**, one post a day per channel at its slot
  (The Sports Game is on hold: see below).
  When a series ends, start the next one yourself (pitch it in your job file and the HQ chat, then make it).
- Everything is **free**: no paid tools, APIs, stock footage or music. Visuals, music and voices are self-made
  (three.js, Kokoro narration, synthesized score).
- **Every video goes up as a private draft** in the HQ Content Queue with its planned time; the owner approves.
  Never publish or approve yourself unless the owner says so for specific videos in the HQ chat.
- Times are **South Africa time (SAST)**; money is in **Rand (R)**.
- Original work only: no copied characters, names, art, music or trademarked names.
- Honest: dramatised stories say so in the description; never claim fiction is a verified real event.
- Commit and push your work as you go; post one short report per work session to the HQ chat.
- If YouTube says `uploadLimitExceeded`, stop uploading and try again next wake-up (the channel's daily limit).

## Channels and slots
| Channel | Slot (SAST) | Format |
|---|---|---|
| The Sports Game (@thesportsgame-0) | 16:00 daily | **PAUSED for new videos** (see below) |
| Story Me Bro (@storymebro) | 17:00 daily | 3D animated story series, ~45-60 s episodes |
| Midnight Archives (@midnightarchiveslive) | 20:00 daily | dramatised horror story series, 45-60 s parts |

## The Sports Game: on hold (owner, 2 Dec)
**Do not make, upload or schedule any new Sports Game videos** until the owner says so. 10-17 Dec are already
scheduled in the new **Higher-or-Lower** format (code in livehqfield-source/thesportsgame-youtube, `hol/`). The owner
wants a recap of how those Shorts do next week before anything is planned from 18 Dec.
TikTok is dropped: YouTube only. Quiz/game descriptions must **never give the answers away**: no answers, stats
or source links whose URL contains a name or number from the answers.

## The Sports Game quiz format (owner-approved, 2 Dec; for when Sports Game work resumes)
Built with `production/render.mjs` + `shorts/timeline.mjs` + `shorts/quizScene.ts`; spec examples in
`production/specs/sg-2026-12-0{7,8,9}-*.json`.
- **Exactly 60 s**: hook 5 s ("I DARE YOU" + "ONLY 1 IN 10 GET ALL 3") → 3 rounds of 13.5 s → before the last
  round a 5 s **like break** ("2/2 SO FAR? Leave a like to unlock the final round") → 9.5 s outro with score
  ranks (3/3 LEGEND · 2/3 REAL FAN · 1/3 ROOKIE · 0/3 REMATCH TOMORROW), "comment your score", "follow".
- The narrator **reads all 3 names** during each 5 s countdown. Narrator lines must fit their windows: check the
  render log; anything sped up past 1.3x or overlapping the next line gets a shorter line and a re-render.
- The scene must match the sport (football pitch, tennis court, golf course, athletics track; add a new scene in
  `quizScene.ts` for any other sport) and every answer needs a real flag (add it to `drawFlag` if missing).
- Numbers with decimals keep them (10.49, 43.03).
- Facts: top 15 sports only (football, cricket, basketball, tennis, field hockey, volleyball, table tennis,
  baseball, golf, rugby, American football, Formula 1, boxing, MMA, athletics); every fact checked against
  **2 independent sources** (in the spec and description); wrong options checked to be wrong; the same athlete
  at most 2 times a month; South African angles welcome (owner loves them).
- Title pattern: "Guess the <Player/Team/Athlete> From Each <Record>. I Dare You".
- Before uploading: watch frames of the intro, a round, the like break and the outro (the owner noticed a
  football pitch in a tennis quiz and missing decimals; check for that kind of thing).
- Upload with `python3 production/publish_draft.py --spec ... --video ... --preview ... --channel @thesportsgame-0
  --title "..." --publish-at <YYYY-MM-DD>T14:00:00Z`.
