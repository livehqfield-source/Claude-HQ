-- Fake play test (run with: python3 tools/run_luau.py tools/test_fakes.luau 200).
-- On each map, force a "fake" plan on site A: for Bots.FAKE_TIME seconds every attacker bot walks to the B stage,
-- then they rotate and walk to the A stage. Physics does not run, so we check the bots' walk goals (zone of goal).
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local LogService = game:GetService("LogService")
local Config = require(RS.Shared.Config)
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local remotesFolder = Instance.new("Folder")
remotesFolder.Name = "Remotes"
local r = {}
for _, name in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope", "VoteMap" }) do
	local ev = Instance.new("RemoteEvent")
	ev.Name = name
	ev.Parent = remotesFolder
	r[name] = ev
end
remotesFolder.Parent = RS
local Server = SSS.Server
local MapBuilder = require(Server.MapBuilder)
local Combat = require(Server.Combat)
local Bots = require(Server.Bots)
local Abilities = require(Server.Abilities)
Combat.remotes = r
Combat.canShoot = function()
	return true
end
Abilities.install()
Abilities.fighters = function()
	return Bots.all()
end
Abilities.active = function()
	return true
end
local warnings = {}
LogService.MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and msg:find("%[Bots%]") then
		table.insert(warnings, msg)
	end
end)

local out, fails = {}, 0
local function check(ok, msg)
	table.insert(out, (ok and "PASS " or "FAIL ") .. msg)
	if not ok then
		fails += 1
	end
end
local MapIntel = require(Server.MapIntel)
Bots.FAKE_TIME = 4 -- shorter for the test
for _, name in ipairs(MapBuilder.order) do
	local map = MapBuilder.build(name)
	Bots.setMap(name)
	local I = MapIntel[name]
	local phase = "Buy"
	local function setPhase(p)
		phase = p
		state:SetAttribute("Phase", p)
		state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 100)
	end
	setPhase("Buy")
	Bots.remotes = r
	Bots.game = {
		sites = map.sites,
		phase = function()
			return phase
		end,
		plantedSite = function()
			return nil
		end,
		corePos = function()
			return Vector3.zero
		end,
		droppedCorePos = function()
			return nil
		end,
		siteAt = function(pos)
			return MapBuilder.siteAt(map.sites, pos)
		end,
		botAction = function() end,
		pickupCore = function() end,
	}
	Bots.newMatch()
	local attackers = {}
	for _, side in ipairs(Config.SIDES) do
		for i = 1, 5 do
			local b = Bots.spawn(side, side == "Attackers" and 1 or 2, MapBuilder.spawnPoint(map.spawns[side], i), nil, nil)
			if side == "Attackers" then
				table.insert(attackers, b)
			end
		end
	end
	local function goals()
		local c = { A = 0, B = 0, none = 0 }
		for _, m in ipairs(attackers) do
			local info = Bots.debugInfo(m)
			local z = info and info.goal and I.zone(info.goal) or "none"
			c[z] += 1
		end
		return c
	end
	Bots.nextPlan = { kind = "fake", site = "A" }
	setPhase("Action")
	task.wait(1.5)
	local g1 = goals()
	check(g1.B == 5, string.format("%s fake: all 5 attackers head to the B stage first (B %d, A %d, mid/none %d)", name, g1.B, g1.A, g1.none))
	task.wait(Bots.FAKE_TIME + 1.5)
	local g2 = goals()
	check(g2.A == 5, string.format("%s fake: after %ds they rotate to A (A %d, B %d, mid/none %d)", name, Bots.FAKE_TIME, g2.A, g2.B, g2.none))
	check(Bots.nextPlan == nil, name .. " forced plan is used once")
	Bots.removeAll()
	setPhase("Buy")
	task.wait(0.3)
end
check(#warnings == 0, "no [Bots] warnings" .. (#warnings > 0 and (":\n    " .. table.concat(warnings, "\n    ")) or ""))
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
