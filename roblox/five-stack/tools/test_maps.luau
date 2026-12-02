-- Map test on a real Roblox server (run with: python3 tools/run_luau.py tools/test_maps.luau 240).
-- For every map in MapBuilder.order:
--   * the map builds without errors, has sites A + B and both spawn pads, and a MapIntel entry
--   * every bot intel point (site, plant, stage, entry, hold, retake, postplant, mid, lurk) stands on a floor
--     and is not inside a wall, and plant spots are inside their site pad
--   * the intel zone/area functions name the sites correctly
--   * pathfinding finds a walkable route from both spawns to both sites and to every intel point
--   * 5 v 5 bots spawn, buy, get a plan and are told to walk (WalkToPoint) toward their goals
--   * no warnings or errors from [Bots] / [MapBuilder] while that happens
-- Physics does not run in Luau execution, so we check logic and geometry, not actual movement.
-- Prints PASS / FAIL lines and returns a summary; any FAIL means: do not publish live.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local PFS = game:GetService("PathfindingService")
local LogService = game:GetService("LogService")
local Config = require(RS.Shared.Config)

-- what Main.server.lua normally sets up
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local remotesFolder = Instance.new("Folder")
remotesFolder.Name = "Remotes"
local r = {}
for _, name in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope" }) do
	local ev = Instance.new("RemoteEvent")
	ev.Name = name
	ev.Parent = remotesFolder
	r[name] = ev
end
remotesFolder.Parent = RS

local Server = SSS.Server
local MapBuilder = require(Server.MapBuilder)
local MapIntel = require(Server.MapIntel)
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

local out = {}
local fails = 0
local function check(ok: boolean, msg: string)
	if ok then
		table.insert(out, "PASS " .. msg)
	else
		fails += 1
		table.insert(out, "FAIL " .. msg)
	end
end
local function fmt(v: Vector3)
	return string.format("(%.0f, %.0f)", v.X, v.Z)
end

local warnings = {}
LogService.MessageOut:Connect(function(msg, kind)
	if kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError then
		if msg:find("%[Bots%]") or msg:find("%[MapBuilder%]") or msg:find("Server%.") then
			table.insert(warnings, msg)
		end
	end
end)

-- floor + clearance at a ground position: a floor within 6 studs below/above y and no solid part in the body box
local function standable(map: Model, p: Vector3): (boolean, string)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { map }
	local hit = workspace:Raycast(Vector3.new(p.X, p.Y + 6, p.Z), Vector3.new(0, -14, 0), params)
	if not hit then
		return false, "no floor"
	end
	local floorY = hit.Position.Y
	if hit.Normal.Y < 0.7 then
		return false, "floor is steep / a wall top at y " .. string.format("%.1f", floorY)
	end
	local op = OverlapParams.new()
	op.FilterType = Enum.RaycastFilterType.Include
	op.FilterDescendantsInstances = { map }
	op.RespectCanCollide = true
	local parts = workspace:GetPartBoundsInBox(CFrame.new(p.X, floorY + 3, p.Z), Vector3.new(2, 4.6, 2), op)
	if #parts > 0 then
		return false, "inside " .. parts[1]:GetFullName()
	end
	return true, string.format("floor y %.1f", floorY)
end

local function route(a: Vector3, b: Vector3): (boolean, string)
	local path = PFS:CreatePath({ AgentRadius = 2.2, AgentHeight = 5, AgentCanJump = true })
	local ok, err = pcall(function()
		path:ComputeAsync(a, b)
	end)
	if not ok then
		return false, tostring(err)
	end
	if path.Status ~= Enum.PathStatus.Success then
		return false, tostring(path.Status)
	end
	return true, #path:GetWaypoints() .. " waypoints"
end

-- every intel point with a readable name
local function intelPoints(I)
	local pts = {}
	local function add(name, v)
		table.insert(pts, { name = name, p = v })
	end
	for s, v in pairs(I.site) do
		add("site " .. s, v)
	end
	for s, list in pairs(I.plant) do
		for i, v in ipairs(list) do
			add("plant " .. s .. i, v)
		end
	end
	for s, t in pairs(I.stage) do
		for via, v in pairs(t) do
			add("stage " .. s .. " " .. via, v)
		end
	end
	for s, t in pairs(I.entry) do
		for via, v in pairs(t) do
			add("entry " .. s .. " " .. via, v)
		end
	end
	for s, list in pairs(I.hold) do
		for i, pair in ipairs(list) do
			add("hold " .. s .. i, pair[1])
		end
	end
	for s, v in pairs(I.retake) do
		add("retake " .. s, v)
	end
	for s, list in pairs(I.postplant) do
		for i, v in ipairs(list) do
			add("postplant " .. s .. i, v)
		end
	end
	add("mid", I.mid)
	for s, v in pairs(I.lurk) do
		add("lurk " .. s, v)
	end
	return pts
end

check(#MapBuilder.order >= 2, "at least two maps in the rotation (" .. table.concat(MapBuilder.order, ", ") .. ")")

for _, name in ipairs(MapBuilder.order) do
	table.insert(out, "== " .. name)
	local okBuild, map = pcall(MapBuilder.build, name)
	check(okBuild, name .. " builds" .. (okBuild and "" or (": " .. tostring(map))))
	if not okBuild then
		continue
	end
	check(map.name == name and workspace:FindFirstChild("Map") ~= nil, name .. " is workspace.Map with the right name")
	check(map.sites.A ~= nil and map.sites.B ~= nil, name .. " has site pads A and B")
	check(map.spawns.Attackers ~= nil and map.spawns.Defenders ~= nil, name .. " has both spawn pads")
	local I = MapIntel[name]
	check(I ~= nil, name .. " has a MapIntel entry")
	if not I then
		continue
	end
	local model = map.model

	-- intel points
	local bad = {}
	for _, pt in ipairs(intelPoints(I)) do
		local ok, why = standable(model, pt.p)
		if not ok then
			table.insert(bad, pt.name .. " " .. fmt(pt.p) .. ": " .. why)
		end
	end
	check(#bad == 0, name .. " all intel points stand on a floor, clear of walls" .. (#bad > 0 and (":\n    " .. table.concat(bad, "\n    ")) or ""))

	-- plant spots inside their site
	local badPlant = {}
	for s, list in pairs(I.plant) do
		for i, v in ipairs(list) do
			if MapBuilder.siteAt(map.sites, v) ~= s then
				table.insert(badPlant, s .. i .. " " .. fmt(v))
			end
		end
		if MapBuilder.siteAt(map.sites, I.site[s]) ~= s then
			table.insert(badPlant, "site centre " .. s)
		end
	end
	check(#badPlant == 0, name .. " plant spots are inside their site pad" .. (#badPlant > 0 and (": " .. table.concat(badPlant, ", ")) or ""))

	-- zone / area
	check(I.zone(I.site.A) == "A" and I.zone(I.site.B) == "B" and I.zone(I.mid) == nil, name .. " zone() gives A / B / mid correctly")
	local aA, aB = I.area(I.site.A), I.area(I.site.B)
	check(aA:find("A site") ~= nil and aB:find("B site") ~= nil, name .. " area() names sites: '" .. aA .. "', '" .. aB .. "'")
	check(I.area(map.spawns.Attackers.Position) == "attacker spawn" and I.area(map.spawns.Defenders.Position) == "defender spawn", name .. " area() names both spawns")

	-- spawn standing points
	local badSpawn = {}
	for side, pad in pairs(map.spawns) do
		for i = 1, 5 do
			local p = MapBuilder.spawnPoint(pad, i) - Vector3.new(0, 3, 0)
			local ok, why = standable(model, p)
			if not ok then
				table.insert(badSpawn, side .. i .. " " .. fmt(p) .. ": " .. why)
			end
		end
	end
	check(#badSpawn == 0, name .. " all 10 spawn points are clear" .. (#badSpawn > 0 and (":\n    " .. table.concat(badSpawn, "\n    ")) or ""))

	-- routes
	local badRoute = {}
	local nRoutes = 0
	for side, pad in pairs(map.spawns) do
		local from = MapBuilder.spawnPoint(pad, 3)
		for s, v in pairs(I.site) do
			nRoutes += 1
			local ok, why = route(from, v + Vector3.new(0, 3, 0))
			if not ok then
				table.insert(badRoute, side .. " spawn -> site " .. s .. ": " .. why)
			end
		end
	end
	local aFrom = MapBuilder.spawnPoint(map.spawns.Attackers, 3)
	local dFrom = MapBuilder.spawnPoint(map.spawns.Defenders, 3)
	for _, pt in ipairs(intelPoints(I)) do
		nRoutes += 1
		local from = (pt.name:find("^hold") or pt.name:find("^retake")) and dFrom or aFrom
		local ok, why = route(from, pt.p + Vector3.new(0, 3, 0))
		if not ok then
			table.insert(badRoute, "spawn -> " .. pt.name .. " " .. fmt(pt.p) .. ": " .. why)
		end
	end
	check(#badRoute == 0, name .. " " .. nRoutes .. " routes found" .. (#badRoute > 0 and (":\n    " .. table.concat(badRoute, "\n    ")) or ""))

	-- bots on this map
	Bots.setMap(name)
	check(Bots.intel() == I, name .. " Bots.setMap switches intel")
	local phase = "Buy"
	state:SetAttribute("Phase", phase)
	state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 100)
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
	local bots = {}
	local okSpawn, errSpawn = pcall(function()
		for _, side in ipairs(Config.SIDES) do
			for i = 1, 5 do
				local b = Bots.spawn(side, side == "Attackers" and 1 or 2, MapBuilder.spawnPoint(map.spawns[side], i), nil, nil)
				b:SetAttribute("Credits", 3500)
				Bots.buy(b)
				table.insert(bots, { m = b, side = side, start = b:GetPivot().Position })
			end
		end
	end)
	check(okSpawn, name .. " 10 bots spawn and buy" .. (okSpawn and "" or (": " .. tostring(errSpawn))))
	task.wait(1)
	phase = "Action"
	state:SetAttribute("Phase", phase)
	state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 100)
	task.wait(6)
	local idle = {}
	for _, b in ipairs(bots) do
		-- physics doesn't run, so WalkToPoint stays on the first waypoint: check the bot's goal and that it
		-- has a walk order (WalkToPoint set away from where it stands)
		local hum = b.m:FindFirstChildOfClass("Humanoid")
		local wtp = hum and hum.WalkToPoint or Vector3.zero
		local info = Bots.debugInfo(b.m)
		local goal = info and info.goal
		local far = goal and (Vector3.new(goal.X, 0, goal.Z) - Vector3.new(b.start.X, 0, b.start.Z)).Magnitude or 0
		local ordered = hum and (wtp - b.start).Magnitude > 0.5
		if not ordered or far < 20 then
			table.insert(idle, b.side .. " " .. b.m.Name .. " goal " .. (goal and fmt(goal) or "none") .. " walk-to " .. fmt(wtp))
		elseif #out < 400 then
			table.insert(out, "     " .. b.side .. " " .. b.m.Name .. " (" .. tostring(info.role) .. ") -> " .. I.area(goal) .. " " .. fmt(goal))
		end
	end
	check(#idle == 0, name .. " every bot has a goal away from spawn and a walk order" .. (#idle > 0 and (":\n    " .. table.concat(idle, "\n    ")) or ""))
	Bots.removeAll()
	phase = "Buy"
	task.wait(0.5)
end

check(#warnings == 0, "no [Bots]/[MapBuilder]/server warnings" .. (#warnings > 0 and (":\n    " .. table.concat(warnings, "\n    ")) or ""))
table.insert(out, string.format("RESULT: %d failure(s)", fails))
local text = table.concat(out, "\n")
print(text)
return text
