# FIVE STACK: testing checklist before going public

**Status: NOT READY (draft, 3 Dec 2026, live place version 46).** The game stays private (owner's decision, 2 Dec).
This list is what has to be true before the Roblox Division tells Cody "ready". Every box must be ticked and the
"Known issues" list must be empty.

## 1. Automated tests (Roblox Division, every release)
Run `tools/run_all_tests.sh` (about 12 minutes). Last run: 3 Dec 03:30 UTC, live v46: **all pass**.

| Test | What it proves | Result |
|---|---|---|
| selene + Rojo build | the code lints (0 errors) and builds | PASS |
| test_maps | both maps build; every bot spot is on the floor and not in a wall; bots can walk from both spawns to both sites and all 41 bot spots; 10 spawn points clear; 5v5 bots get orders | PASS |
| test_walk | walking simulator: bots on both maps reach their goals without getting stuck on walls | PASS |
| test_defenders | defenders stack the site attackers keep hitting, then adapt back | PASS |
| test_fakes | attackers' fake plays: go to one site, then rotate | PASS |
| test_mapvote | map vote winner rules, rotation, switching maps | PASS |
| test_speed | walk speeds come back after the buy phase and after every legend's abilities | PASS |
| test_diag | the in-game flight recorder saves bot data from real games | PASS |

The automated tests cannot run physics or real players. That is what section 2 is for.

## 2. Manual play test (owner or Discord testers, e.g. Test Night Fri 4 Dec)
Close Roblox fully before joining so you get a fresh server on the newest version. Play one full match on each map.
Report anything that fails in Discord #bug-reports (a screenshot helps).

**On a PC (mouse + keyboard)**
- [ ] Menu opens; PLAY puts you in the match
- [ ] Legend select: pick and LOCK IN; map vote panel shows votes; the voted map is played
- [ ] Buy menu opens with B and in the buy phase, items buy, the X closes it
- [ ] Shooting feels right (recoil, hit markers, kill feed); R reloads; snipers zoom with right mouse
- [ ] Q and F abilities work for your legend
- [ ] Plant (hold E on a site) and defuse (hold E at the bomb) work
- [ ] TAB map shows walls, sites, you and your team on **both** maps
- [ ] Bots: walk out of spawn every round, push sites, hold sites, retake, plant; none stand still for long
- [ ] Half time swaps sides; the match ends at 7 rounds with the winner screen
- [ ] Money and round numbers are readable, nothing hidden behind Roblox's own buttons
- [ ] No square "missing symbol" boxes anywhere in the UI

**On a phone or tablet**
- [ ] All on-screen buttons are visible and not covered: reload, abilities, plant/defuse, scope, map, BUY
- [ ] Tapping shoots where you tap; holding keeps firing with automatic guns
- [ ] Buy menu: items can be tapped, the X closes it, BUY reopens it
- [ ] Legend select and map vote can be tapped
- [ ] Text is readable on a small screen

**After the play test (Roblox Division)**
- [ ] Read the flight recorder (`python3 tools/run_luau.py tools/read_diag.luau 60`): no bot stuck for more than a
      few seconds, no server errors

## 3. Known issues (must be empty before "ready")
- The wall-stuck fix (3 Dec, v43-v46) is proven in the walking simulator but not yet in a real game.
- Phone controls exist but have not been tested on a real phone.

## 4. Going public (the owner's decision, not ours)
Only when sections 1-3 are done: the owner fills in Roblox's experience questionnaire (age rating), picks the icon,
thumbnail and description, and switches the game to public. No game passes or paid items unless the owner says so.
