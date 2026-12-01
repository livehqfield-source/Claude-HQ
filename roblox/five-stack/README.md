# FIVE STACK (Roblox)

Our original 5v5 round-based tactical shooter. Built from code with [Rojo](https://rojo.space), published to the
private experience with Roblox Open Cloud (no Studio needed).

- Experience 10780189745, place 122144075036419 (private until the owner releases it)
- `src/` maps to the game (see `default.project.json`): `ReplicatedStorage/Shared` (config, weapons),
  `ServerScriptService/Server` (map, rounds, combat, bots), `StarterPlayer` (HUD + input)
- Check: `selene src` · Build + upload: `./publish.sh` (key injected by the cloud session's proxy)

v0.1: map "Foundry" (3 lanes, sites A/B), attackers vs defenders, buy phase with credits, 5 weapons + armour,
plant/defuse the core, first to 7 with a half-time swap, bots fill empty slots, phone/PC HUD.
