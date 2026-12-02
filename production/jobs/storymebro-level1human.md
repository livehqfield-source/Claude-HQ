STATUS: DONE

# Story Me Bro · "Level 1 Human" (job status)

## Status
- [x] Series bible (below) · [x] 10 scripts (`production/story3d/episodes/ep01-10.json`)
- [x] Renderer `production/story3d/` (render.mjs, render_all.sh, score.py, publish_story.py) · [x] Episodes rendered · [x] Episodes uploaded (see table)

| Ep | Title | Publish (SAST) | Rendered | Uploaded (Content Queue #) |
|----|-------|----------------|----------|----------------------------|
| 1 | I Can See Everyone's Stats... Mine Are the Lowest (Ep 1) | Thu 3 Dec 17:00 | 47 s ✔ | #16 (Z_KnySA5xr0) |
| 2 | The Strongest Guy in the Gym Laughed at My Stats (Ep 2) | Fri 4 Dec 17:00 | 48 s ✔ | #17 (jbHHI4CCcQY) |
| 3 | Speed 4 vs the Fastest Courier in the City (Ep 3) | Sat 5 Dec 17:00 | 43.5 s ✔ | #18 (2p6e3p95y4E) |
| 4 | My Best Friend Had 24 Hours Left. So I Fought a Level 6 (Ep 4) | Sun 6 Dec 17:00 | 43.5 s ✔ | #19 (3O6Cnd8MFOw) |
| 5 | I Fought a Level 8 in an Underground Arena (Ep 5) | Mon 7 Dec 17:00 | 43 s ✔ | #26 (C2RWrt082CE) |
| 6 | Another Kid Can See Stats... And She's Level 9 (Ep 6) | Tue 8 Dec 17:00 | 44.3 s ✔ | #27 (BlzOdScb8BM) |
| 7 | We Fought Two Level 10s at the Same Time (Ep 7) | Wed 9 Dec 17:00 | 41.3 s ✔ | #20 (4AHSPmJ2VVo) |
| 8 | The Bully I Beat in Episode 1 Came Back... To Help Me (Ep 8) | Thu 10 Dec 17:00 | 39.7 s ✔ | #21 (iVu92IOEiQw) |
| 9 | Everyone I Ever Beat Joined My Team (Ep 9) | Fri 11 Dec 17:00 | 44.2 s ✔ | #22 (O7kq8qbnZRc) |
| 10 | Level 1 vs Level 50: The Final Fight (Ep 10) | Sat 12 Dec 17:00 | 45.4 s ✔ | #28 (T9f1diEQPn0) |

## Next step
None: all 10 episodes are private drafts in the HQ Content Queue (#16-#22, #26-#28); Eps 1-4 already approved by the owner. Rendered media lives only in the container (production/out/storymebro/); re-render any episode with `node story3d/render.mjs --ep story3d/episodes/epNN.json`.

## Reference video
https://www.youtube.com/watch?v=vqLTPaBxTBY: the watch page could not be read from the container (header overflow);
oEmbed says it is "There's A NEW AI Animation Method To Create 3D Animated Stories" (Mira AI), a how-to for
3D animated story Shorts. Format lessons taken (no story/characters/art): a stylised 3D character in the first frame,
first-person narration, one new shot every 2-4 s, big centred word-by-word captions with highlighted keywords, a
cliffhanger before the end card.

---

# Series bible

**Logline.** Milo Banda, 17, the most ordinary kid in the city, wakes up able to see everybody's stats floating over
their heads. His are the lowest: Level 1. Every episode he reads a stronger opponent's weak spot, wins, levels up and
unlocks a new ability, until he faces the man who has been stealing everyone's levels.

**Tone.** Upbeat underdog comedy-action, first-person narration by Milo (energetic, am_puck), PG fights (no blood, no
weapons), every win comes from brains + one new trick, never from luck.

## Characters (all original)
| Who | Look | Role |
|-----|------|------|
| **Milo Banda** (hero, 17) | slim, brown skin, black curls, teal hoodie, backpack | narrator; sees stats ("the Overlay") |
| **Jaya** | yellow jacket, long black ponytail | Milo's best friend, the brains; joins the team in Ep 9 |
| **Brick** | big, ginger buzz cut, red varsity jacket | school bully (Ep 1), comes back as an ally (Ep 8) |
| **Tank** | huge, bald, grey tank top | gym strongman (Ep 2), team (Ep 9) |
| **Vex** | slim, purple helmet, orange courier vest | fastest courier in the city (Ep 3), team (Ep 9) |
| **Cobra** | green mohawk, black jacket | alley thug working for Vale (Ep 4, 9) |
| **Hammer** | huge, beard, red vest | underground Pit champion (Ep 5, 9) |
| **Nova** | white short hair, violet-trim suit | another Seer; Vale stole her levels (30 -> 9 -> 1) |
| **Ox & Lynx** | blue-masked twins | Vale's enforcers (Ep 7) |
| **The Warden** | tall, grey coat, red visor | Vale's right hand (Ep 8) |
| **Silas Vale, "the Collector"** | tall, silver hair, charcoal suit, gold eyes | villain, Level 50; his stats read ??? until Ep 8; drains levels with a touch |

## The Overlay (stat-screen look)
Amber/gold holographic cards with cut corners and a hex-grid shimmer (not blue "system" windows). Five stats:
**LV · STR · SPD · INT · NRV** (nerve). Small floating tags over every head ("LV 3"). Big panels: STATS card,
SCAN card (opponent + "WEAK SPOT: ..." in cyan), LEVEL UP (gold burst, numbers roll old -> new with +N in green),
ABILITY UNLOCKED (rotating hex badge), QUEST (red alert variant for danger), DRAIN (red, numbers roll down).

## Power curve
| Ep | Opponent (LV) | Win by | Milo after (LV STR SPD INT NRV) | New ability | Cliffhanger |
|----|---------------|--------|----------------------------------|-------------|-------------|
| start | | | 1 · 2 · 3 · 4 · 1 | | |
| 1 | Brick (3) | dodge, bad knee | 2 · 2 · 4 · 6 · 3 | READ (see weak spots) | a man with "???" stats stares at him |
| 2 | Tank (4) arm wrestle | outlast stamina 2 | 3 · 4 · 4 · 6 · 4 | SECOND WIND | red quest: win the courier race or lose a level |
| 3 | Vex (5) race | alley shortcuts + Second Wind | 4 · 4 · 7 · 6 · 5 | DASH | Jaya's stats flash "DANGER · 24 HOURS" |
| 4 | Cobra (6) | dodge 3 punches, counter | 5 · 6 · 7 · 8 · 7 | FOCUS (slow time) | "The Collector will want you"; black card: THE PIT |
| 5 | Hammer (8) | Second Wind + Focus | 6 · 9 · 8 · 8 · 8 | COUNTER | the ??? man is Silas Vale |
| 6 | Nova (9) rooftop | counter on landing | 7 · 9 · 11 · 9 · 9 | WALL RUN | Vale steals levels; Nova was level 30 |
| 7 | Ox & Lynx (10+10) | split the twins | 8 · 12 · 11 · 10 · 10 | IRON SKIN | Vale drains Nova to level 1 |
| 8 | The Warden (13) | Brick distracts, hit from behind | 10 · 14 · 13 · 12 · 13 | SHARE | Vale is level 50 |
| 9 | Hammer + Cobra, then Vale | team + Share | 12 · 26 · 25 · 23 · 20 | PARTY LINK | Vale drains Milo to level 1 |
| 10 | Silas Vale (50) | hidden UNDERDOG (gap 49 = x49) | LV 1, potential infinite | UNDERDOG | levels return to everyone; "Season 2 unlocked" |

**Final payoff.** The title was the twist: Milo's real power was always being the lowest level in the room.

## Episode format (every episode, ~55-60 s, 1080x1920)
1. Hook in the first 2 s (spoken + big caption + title badge "LEVEL 1 HUMAN · EPISODE N").
2. Setup -> opponent SCAN card -> trouble -> READ weak spot -> the win (slow-mo + impact).
3. LEVEL UP card (old -> new numbers) + ABILITY UNLOCKED card.
4. Cliffhanger -> end card: "EPISODE N+1 TOMORROW" + "FOLLOW TO LEVEL UP WITH HIM".

Scripts: `production/story3d/episodes/epNN.json` (beats: set, camera, cast + poses, narration with *keywords*,
HUD panels, fx, sfx). Narrator am_puck.

## Publishing
Private drafts via `production/story3d/publish_story.py`, channel @storymebro, 17:00 SAST (15:00 UTC) daily from
Thu 3 Dec to Sat 12 Dec. Check the Content Queue first (no duplicates).

## Log
- 2 Dec 03:40 UTC: session 1 started. Bible + 10 scripts written.
- 2 Dec 10:45 UTC: Eps 5, 6, 10 (final renders) uploaded; all 10 episodes in the Content Queue. Job done.
- 2 Dec 06:45 UTC: Eps 1-4 uploaded as private drafts (Content Queue #16-#19). Eps 5-10 rendering (5 and 6 get a second render with softer arena lights).
- 2 Dec 05:45 UTC: renderer built and checked on Ep 1 (47 s, 1080x1920, am_puck narration, original score). Rendering all 10.
