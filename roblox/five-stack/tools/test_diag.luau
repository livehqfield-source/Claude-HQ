-- Flight recorder test (python3 tools/run_luau.py tools/test_diag.luau 90): start Diag with 2 bots in an
-- Action phase, end the round, and check the snapshot was saved with bot samples (key server-<job>).
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local rf = Instance.new("Folder")
rf.Name = "Remotes"
for _, n in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope", "VoteMap" }) do
	local e = Instance.new("RemoteEvent")
	e.Name = n
	e.Parent = rf
end
rf.Parent = RS
local MapBuilder = require(SSS.Server.MapBuilder)
local Bots = require(SSS.Server.Bots)
local map = MapBuilder.build("Foundry")
Bots.spawn("Attackers", 1, MapBuilder.spawnPoint(map.spawns.Attackers, 1), nil, "Diag A")
Bots.spawn("Defenders", 2, MapBuilder.spawnPoint(map.spawns.Defenders, 1), nil, "Diag B")
state:SetAttribute("Phase", "Action")
require(SSS.Server.Diag).start(Bots)
task.wait(1)
warn("[DiagTest] a warning to record") -- well before the save, so log delivery timing can't race it
task.wait(10)
state:SetAttribute("Phase", "RoundEnd")
task.wait(4)
local ds = game:GetService("DataStoreService"):GetDataStore("FiveStackDiag")
local d = ds:GetAsync("server-" .. string.sub(game.JobId, 1, 8))
local fails = 0
local out = {}
local function check(ok, msg)
	table.insert(out, (ok and "PASS " or "FAIL ") .. msg)
	if not ok then
		fails += 1
	end
end
check(d ~= nil, "snapshot saved")
if d then
	check(d.placeVersion == game.PlaceVersion, "place version recorded: " .. tostring(d.placeVersion))
	check(#d.samples >= 2 and #d.samples[#d.samples].bots == 2, "bot samples recorded: " .. #d.samples .. " samples, " .. (d.samples[1] and #d.samples[1].bots or 0) .. " bots")
	local logged = false
	for _, l in ipairs(d.log) do
		logged = logged or (l:find("DiagTest") ~= nil)
	end
	check(logged, "server warnings recorded")
	table.insert(out, "sample: " .. tostring(d.samples[#d.samples] and d.samples[#d.samples].bots[1]))
end
-- don't leave test data as "latest"
pcall(function()
	ds:RemoveAsync("latest")
end)
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
