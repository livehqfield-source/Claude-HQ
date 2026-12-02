-- Adaptive defenders test (run with: python3 tools/run_luau.py tools/test_defenders.luau 200).
-- On each map: first round defenders play 2 A / 2 B / 1 mid; after three rounds where the attackers planted
-- at B, Bots.stackSite() is "B" and the next setup puts 3 defenders on B and 1 on A; one A round after
-- makes it even again, and three A rounds move the stack to A (older rounds fade).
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

for _, name in ipairs(MapBuilder.order) do
	local map = MapBuilder.build(name)
	Bots.setMap(name)
	local phase, planted = "Buy", nil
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
			return planted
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
	local defenders = {}
	for _, side in ipairs(Config.SIDES) do
		for i = 1, 5 do
			local b = Bots.spawn(side, side == "Attackers" and 1 or 2, MapBuilder.spawnPoint(map.spawns[side], i), nil, nil)
			if side == "Defenders" then
				table.insert(defenders, b)
			end
		end
	end
	local function setup()
		local c = { A = 0, B = 0, mid = 0 }
		for _, d in ipairs(defenders) do
			local info = Bots.debugInfo(d)
			local a = info and info.holdArea
			if a then
				c[a] += 1
			end
		end
		return c
	end
	-- one round: action (plan is made), optional plant, round end
	local function playRound(site)
		setPhase("Buy")
		task.wait(0.3)
		planted = nil
		setPhase("Action")
		task.wait(0.6)
		local c = setup()
		planted = site
		task.wait(0.5)
		Bots.roundEnded("Defenders")
		planted = nil
		return c
	end
	local c1 = playRound("B")
	check(c1.A == 2 and c1.B == 2, string.format("%s first round: no stack (A %d, B %d, mid %d)", name, c1.A, c1.B, c1.mid))
	check(Bots.stackSite() == nil, name .. " one round is not a pattern: " .. tostring(Bots.stackSite()))
	playRound("B")
	check(Bots.stackSite() == "B", name .. " after 2 plants at B, stackSite = " .. tostring(Bots.stackSite()))
	playRound("B")
	local c4 = playRound("A")
	check(c4.B == 3 and c4.A == 1, string.format("%s stacked setup: B %d, A %d, mid %d (want B 3, A 1)", name, c4.B, c4.A, c4.mid))
	check(Bots.stackSite() == nil, name .. " one A round after 3 B rounds: back to 2 / 1 / 2: " .. tostring(Bots.stackSite()))
	playRound("A")
	playRound("A")
	check(Bots.stackSite() == "A", name .. " after 3 A rounds the stack moves to A: " .. tostring(Bots.stackSite()))
	-- no plant: the defenders' sightings decide
	Bots.newMatch()
	check(Bots.attackedSite() == nil, name .. " attackedSite is nil with no plant and no sightings")
	Bots.removeAll()
	setPhase("Buy")
	task.wait(0.3)
end
check(#warnings == 0, "no [Bots] warnings" .. (#warnings > 0 and (":\n    " .. table.concat(warnings, "\n    ")) or ""))
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
