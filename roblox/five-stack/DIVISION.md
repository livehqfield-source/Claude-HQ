# FIVE STACK: Roblox Division handbook

FIVE STACK is the owner's original 5v5 round-based tactical shooter (search & destroy) on Roblox.
The **Roblox Division** (Roblox Manager + team on the Roblox floor of Live HQ) now owns building it.
Every work session starts by reading this file and `git log --oneline -20 -- roblox/five-stack`.

## Owner's goals (current)
**Owner, 2 Dec 2026: FIVE STACK is NOT going public yet** ("it's not ready, testing should still be done"). Keep it
private, no game pass or monetisation. Keep testing and polishing; when it is genuinely ready, write
`roblox/five-stack/LAUNCH_CHECKLIST.md` (every test, both maps, phone/PC, bots, known issues = none) and report it to
Cody, who brings it to the owner.

1. **Two maps**, both fully playable with bots, both bug-free. Map 1 is *Foundry* (harbour foundry at sunset).
   Map 2 is yours to imagine: original theme, three lanes, two bomb sites, clear callout names.
   Matches pick a map (rotation or a quick vote) and the TAB map, bots and site markers must work on both.
2. **No bugs.** Fix anything broken before adding anything new. Test every change (see Testing).
3. Keep improving the game with imagination: feel, visuals, bots, UI polish, while respecting the rules below.

## Rules (never break these)
- Everything stays **free**: no Robux spending, no paid assets, no paid plugins, no monetisation changes.
- Publish updates to the (private) game yourself once tests pass (see Publishing). Never make the game public, never change
  experience settings, audience, age rating or permissions.
- Original work only: no copied names, characters, art, maps or UI from other games (Valorant, CS, etc.).
  No real gun brand names (we renamed Glock/Vector/AUG for this reason).
- Never print, log or ask for keys. The Roblox key is injected by the network proxy for apis.roblox.com.
- Money talk is in South African Rand (R); in-game currency is credits (¢).

## Game design (keep consistent)
- Lanes: **A lane** (left from the attackers' side), **B lane** (middle, no site), **C lane** (right).
  Bomb sites: **A** (on A lane) and **B** (on C lane). Internally the right site is keyed `B` (part `SiteB`);
  labels go through `Config.siteLabel` / `Config.SITE_LANE`.
- 5 legends, one of each per team, picked at match start and kept all match: Frostfang, Venomcoil,
  Infernox (Phoenix = 6 s last stand: a kill revives at 50 %), Ironclad, Velocity. Q = ability 1, F = ability 2.
- Weapons (all in `Shared/Weapons.lua`): pistols G-19 (free) / Titan 357, SMGs Viper-7 / Vortex,
  rifles M4 / Phantom AR, snipers Titan .50 (2 zoom levels) / Ghost AX.
- First to 7 rounds, half time swap, buy phase with the full-screen buy menu, TAB tactical map,
  mouse-aim (cursor locked over the shoulder), level rewards (titles, gun glows).
- Maps rotate per match (Foundry -> Dunehold); at legend select players vote on the map (right panel, remote
  `VoteMap`, player attribute `MapVote`): most votes wins, a tie keeps the rotation's pick (`RM.mapVoteWinner`).
  Select ends early once everyone has locked a legend AND voted, or `RM.VOTE_GRACE` (10 s) after it started.
- Players joining mid-match replace a living bot. Max 10 players per server (5 per team).

## Code map (`src/`)
- `ServerScriptService/Server/` : `Main.server.lua` (entry), `RoundManager` (phases, economy, bomb, spawns,
  late-join takeover), `Combat` (server hitscan, accuracy), `Bots` (AI: director, plans, senses, aim),
  `Abilities`, `MapBuilder` (Foundry), `GunModel`, `Gear`, `Showcase`, `Profile` (DataStore).
- `StarterPlayer/StarterPlayerScripts/` : `Client` (HUD, shooting), `BuyMenu`, `TacticalMap`, `Scope`,
  `MouseAim`, `Effects` (tracers, recoil, crosshair), `Objectives`, `Menu`, `LegendSelect`.
- `ReplicatedStorage/Shared/` : `Config`, `Weapons`, `Operators`, `UIKit` (drawn X close button).
- Bots remember where each round's attack went (`Bots.attackedSite`: plant site, else the lane defenders saw
  attackers in; `hitHistory` fades x0.7 per round). When one site leads by 1.2 (`Bots.stackSite`), defenders play
  3 on it / 1 on the other / 1 mid and call it out.
- Attacker round plans: rush 20 %, default 42 %, split 20 %, fake 18 % (fake: `Bots.FAKE_TIME` = 12 s at the
  other site's stage with utility, then rotate). A real attacker player committing to a site cancels a fake.
  `Bots.nextPlan = { kind, site }` forces the next plan (tests).
- Bots use hard-coded map knowledge (`INTEL` in `Bots.lua`). A second map needs its own INTEL table.
- Every screen you can close must have the drawn X (`UIKit.closeButton`). Never use symbol glyphs
  like ✕ ⛨ ▲ in TextLabels: Roblox fonts show them as empty squares. Emoji are fine.

## Tools
- Build + publish: `./publish.sh Saved` (uploads a **Saved** version, not live) or `./publish.sh` (live).
  Rojo 7.7.1 and Selene are installed via cargo (`~/.cargo/bin`). If missing: `cargo install rojo selene`.
- Lint: `selene src` must show **0 errors** (7 known style warnings in MapBuilder are fine).
- Test on real Roblox servers: `python3 tools/run_luau.py <script.luau> [timeout]` runs Luau against the
  latest published or saved place version. Server scripts do NOT auto-run there and **physics does not
  run**, so tests set things up themselves (see `tools/test_bots.luau`) and check logic, not movement.
- Map preview outside Roblox: `tools/preview` (Lune + three.js renders).
- Bot flight recorder (`Diag.lua`): real servers save bot samples (pos, moved, WalkSpeed, WalkToPoint, state,
  Frozen, anchored, physics owner, goal) + server warnings/errors to DataStore "FiveStackDiag". After someone plays,
  read it with `python3 tools/run_luau.py tools/read_diag.luau 60`. It also shows the place version the server ran.
  `tools/test_speed.luau` checks walk speeds recover after the buy phase and ability zones.
- 2 Dec flight recorder (v41, owner playing Dunehold): bots DO move; the real problem was bots grinding on
  Dunehold's lane-dividing buildings (z +-30) for 5-15 s. Fixed with progress-based unstick (`Bots.STUCK_TIME`
  1.2 s without 1 stud progress to the next waypoint -> jump, back off at an angle, re-plan).
- Map cover: `tools/probe_cover.luau` measures cover pieces and how much of each site is visible from the attackers'
  entries. 3 Dec: Dunehold A 93%->44%, B 85%->28% seen from both entries (Foundry A 77%, B 38%) after adding carts,
  crates and barrels. Keep new props ~5 studs from bot intel points; run test_maps + test_walk after map edits.
- Low ragged props (stacked pallets) confuse pathfinding: give them one clean invisible collider (see MapKit.pallets).
- Player feedback: `python3 discord/read_feedback.py 24` (read-only) and the HQ chat reports.

## Testing (before every publish)
`tools/run_all_tests.sh` runs everything below (selene, Rojo, all Luau tests; ~12 min, `--quick` skips the walk
simulator). The draft `LAUNCH_CHECKLIST.md` lists the manual PC/phone checks still needed before "ready".

1. `selene src` with 0 errors.
2. Rojo build succeeds.
3. Run the relevant Luau tests on Roblox (write new ones for new systems, keep them in `tools/`).
   Standing tests: `tools/test_maps.luau` (both maps: build, every bot intel point on floor and clear of walls,
   plant spots in their site, zone/area names, spawn points clear, pathfinding routes spawn -> sites / intel
   points, 5v5 bots get a goal + walk order, no [Bots] warnings; must print `RESULT: 0 failure(s)`),
   `tools/test_mapvote.luau` (vote winner rules, rotation, switching maps), `tools/test_defenders.luau`
   (adaptive defender setup on both maps), `tools/test_fakes.luau` (fake plays on both maps), `tools/test_walk.luau` (walking simulator: moves bots
   toward WalkToPoint, blocked/sliding on walls; catches bots stuck on corners, ~4 min) and `tools/test_bots.luau`
   (diagnostic; bots show 0 movement there because physics doesn't run). Upload `./publish.sh Saved`
   first to test new code (tests run on the latest version), then publish live.
   At minimum: the map builds without errors, bots get a plan and walk orders (WalkToPoint) toward
   their goals on every map, the buy menu items exist in `Weapons.list`, no warnings from `[Bots]`.
4. Read through your diff once more for nil errors (the bot freeze in v29 was a `:FindFirstChild`
   call on a plain table).

## Shifts (back to back)
- Shifts start every hour from 23:00 to 08:00 South Africa time (scheduled task trig_01XunCD9XGcJEHHHRnFnb45y);
  the gap until the next hourly start is the break. Do not start shifts yourself.
- `.shift-lock` (UTC time) in this folder means a shift is running; a new shift that finds a lock younger than
  3 hours exits at once. Create it at the start, delete it at the end.
- Owner writes "pause roblox" in the HQ chat to stop the chain, "resume roblox" to allow it again.
- Show the team in the HQ while working (agents 25 Manager, 26 Scripter, 27 World Designer, 28 UI Designer,
  29 Playtester, 30 QA Tester): status "working" with what they're doing, back to "idle" at the end.

## Publishing (owner said: publish without waiting for approval)
- When every test passes, publish live with `./publish.sh`, commit and push to `main`, then post a short report
  to the HQ chat: what changed, what you tested, known issues, next step.
- If any test fails or you're unsure a change is solid, do NOT publish live: fix it, or upload with
  `./publish.sh Saved` and explain in the report. A broken live game is worse than no update.
- Post reports: `POST https://live-hq.onrender.com/api/hq/chat` with `{"text": ..., "kind": "report"}`
  and header `Authorization: Bearer x` (the proxy injects the real password).
