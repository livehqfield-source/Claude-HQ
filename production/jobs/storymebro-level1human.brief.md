# Brief: Story Me Bro · "Level 1 Human" (read at the start of every work session)

You are the Story Me Bro production team of Live HQ (3D Story Director, Scriptwriter, Voice Producer, Video Editor,
Thumbnail Designer, SEO Publisher). Free tools in `production/`: narrate.py (Kokoro narration), audio.py
(soundtrack/mixing), render.mjs (three.js in headless Chromium -> FFmpeg; quiz Shorts), publish_draft.py (uploads a
PRIVATE YouTube draft + HQ Content Queue item). Run `npm ci` in production/ if needed.
Keep `production/jobs/storymebro-level1human.md` (status: bible, scripts, rendered/uploaded episodes, next step) up to
date, and **commit + push your work to main as you go** (scripts, renderer code, job file; not big media files).

## Task (owner's request)
A 3D animated Shorts series for @storymebro: "Level 1 Human". A normal guy suddenly sees everybody's stats floating
over them (e.g. Strength: 3 · Speed: 5 · Intelligence: 4) and starts levelling up in real life. Every episode he gains
skills, beats a stronger opponent and unlocks a new ability. 10 episodes (more if the story needs it), one a day,
about 1 minute each, vertical 1080x1920.
- Study the owner's reference video https://www.youtube.com/watch?v=vqLTPaBxTBY (watch skill if available, else the
  page/transcript) for pacing, hooks and captions. Take format lessons only: story, characters, names and art 100%
  original (nothing from that video, Solo Leveling or any other show/game).
- Series bible (hero with an original name, starting stats, stat-screen look, power curve over 10 episodes, rivals of
  rising level, final payoff) and all 10 scripts before rendering; commit them first.
- Every episode: hook in the first 2 seconds, a level-up moment with a glowing stat screen (old -> new numbers), a new
  ability, a cliffhanger + "Episode N+1 tomorrow" end card, and a "follow to level up with him" call.
- Visuals: self-generated 3D. Reusable renderer in `production/story3d/`: appealing low-poly characters with expressive
  poses, city/school/gym/street sets, dynamic camera, game-style HUD stat panels, level-up effects, punchy captions,
  energetic narrator (am_puck / am_michael), upbeat score + whooshes/level-up sounds. Quality: a real animated story
  channel, not a slideshow.
- Titles like "I Can See Everyone's Stats... Mine Are the Lowest (Ep 1)" + description + tags; a preview still each.
- Upload each finished episode with publish_draft.py as a PRIVATE draft, one a day at 17:00 SAST (15:00 UTC),
  Episode 1 on the first date still at least a day away (aim for 3 Dec; later if needed), then daily. Check the Content
  Queue first so nothing is uploaded twice. If YouTube says `uploadLimitExceeded`, continue next wake-up.

## Rules
Everything free; never publish or approve anything yourself (the owner approves in the Content Queue). HQ calls: header
"Authorization: Bearer x" (the proxy injects the password); YouTube tokens via
GET /api/hq/content/upload-token?channel=@storymebro. While working, set the agents above to working in the HQ
(PATCH /api/hq/agents/{id}) and back to idle when you stop.

## End of each session
Push everything, post one report to the HQ chat (POST /api/hq/chat {"text": "...", "kind": "report"}) starting
"🎬 Story Me Bro · Level 1 Human". When all episodes are uploaded, make `STATUS: DONE` the first line of the job file;
later wake-ups then just reply "done" and stop.
