-- Walking simulator test (python3 tools/run_luau.py tools/test_walk.luau 400).
-- Roblox test servers don't run physics, so this test walks the bots itself: every frame each bot moves toward
-- its Humanoid.WalkToPoint at its WalkSpeed; if its body would go into a wall it slides along it (like a real
-- character) or stops; while a bot jumps it clears obstacles up to ~4 studs. That reproduces bots grinding on building corners, which the real game showed on Dunehold.
-- Per map: 5 attackers alone (they stage, execute and plant) and 5 defenders alone (they walk to their holds),
-- no enemies so nobody stops to fight. Counted: "stuck" = 3 s without getting 1 stud closer to the goal while
-- still more than 8 studs from it. Run once with unsticking off (baseline) and once with it on.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local RunService = game:GetService("RunService")
local LogService = game:GetService("LogService")
local Config = require(RS.Shared.Config)
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local rf = Instance.new("Folder")
rf.Name = "Remotes"
local r = {}
for _, n in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope", "VoteMap" }) do
	local e = Instance.new("RemoteEvent")
	e.Name = n
	e.Parent = rf
	r[n] = e
end
rf.Parent = RS
local MapBuilder = require(SSS.Server.MapBuilder)
local Bots = require(SSS.Server.Bots)
local Combat = require(SSS.Server.Combat)
local Abilities = require(SSS.Server.Abilities)
Combat.remotes = r
Combat.canShoot = function()
	return false
end
Abilities.install()
Abilities.fighters = function()
	return Bots.all()
end
Abilities.active = function()
	return false -- no slows/stuns from utility in this test
end
local warnings = {}
LogService.MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and msg:find("%[Bots%]") then
		table.insert(warnings, msg)
	end
end)

local RUN_TIME = 25
local out, fails = {}, 0
local function check(ok, msg)
	table.insert(out, (ok and "PASS " or "FAIL ") .. msg)
	if not ok then
		fails += 1
	end
end

-- kinematic walker: move roots toward WalkToPoint, blocked by collidable map parts
local walkers = {}
local mapModel
local op = OverlapParams.new()
op.FilterType = Enum.RaycastFilterType.Include
op.RespectCanCollide = true
local BODY = Vector3.new(2, 3.6, 2)
local JUMP_BODY = Vector3.new(2, 1.2, 2)
local airborne = {}
local function free(pos: Vector3, jumping: boolean?): boolean
	-- body box from 1.4 studs above the feet (low steps/kerbs are stepped over) to head height;
	-- mid-jump only the top of the body counts (a real jump clears sandbags, crates under ~4 studs)
	local parts = jumping and workspace:GetPartBoundsInBox(CFrame.new(pos.X, pos.Y + 1.4, pos.Z), JUMP_BODY, op)
		or workspace:GetPartBoundsInBox(CFrame.new(pos.X, pos.Y + 0.2, pos.Z), BODY, op)
	return #parts == 0
end
RunService.Heartbeat:Connect(function(dt)
	dt = math.min(dt, 0.05)
	for m in pairs(walkers) do
		local hum = m:FindFirstChildOfClass("Humanoid")
		local root = m:FindFirstChild("HumanoidRootPart")
		if hum and root and m.Parent and hum.Health > 0 and hum.WalkSpeed > 0 then
			local p = root.Position
			local to = Vector3.new(hum.WalkToPoint.X - p.X, 0, hum.WalkToPoint.Z - p.Z)
			local dist = to.Magnitude
			if hum.Jump then
				hum.Jump = false
				airborne[m] = os.clock() + 0.7 -- airtime of a normal jump
			end
			local jumping = airborne[m] and os.clock() < airborne[m]
			if dist > 0.3 then
				local step = to.Unit * math.min(dist, hum.WalkSpeed * dt)
				local moved = nil
				for _, s in ipairs({ step, Vector3.new(step.X, 0, 0), Vector3.new(0, 0, step.Z) }) do
					if s.Magnitude > 0.01 and free(p + s, jumping) and (jumping or free(p + s)) then
						moved = s
						break
					end
				end
				if moved then
					m:PivotTo(CFrame.new(p + moved) * (root.CFrame - root.Position))
				end
			end
		end
	end
end)

local function run(name: string, side: string, unstick: boolean)
	local map = MapBuilder.build(name)
	mapModel = map.model
	op.FilterDescendantsInstances = { mapModel }
	Bots.setMap(name)
	Bots.STUCK_TIME = unstick and 1.2 or math.huge
	Bots.unsticks = 0
	local phase = "Buy"
	state:SetAttribute("Phase", phase)
	state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 200)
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
	for i = 1, 5 do
		local b = Bots.spawn(side, side == "Attackers" and 1 or 2, MapBuilder.spawnPoint(map.spawns[side], i), nil, nil)
		walkers[b] = true
		table.insert(bots, { m = b, best = math.huge, bestT = 0, stuck = 0, stuckNow = false, maxStuck = 0, since = 0 })
	end
	task.wait(0.5)
	phase = "Action"
	state:SetAttribute("Phase", phase)
	local t0 = os.clock()
	local spots = {}
	while os.clock() - t0 < RUN_TIME do
		task.wait(0.25)
		local t = os.clock() - t0
		for _, b in ipairs(bots) do
			local info = Bots.debugInfo(b.m)
			local goal = info and info.goal
			if goal then
				local p = b.m:GetPivot().Position
				local d = Vector3.new(goal.X - p.X, 0, goal.Z - p.Z).Magnitude
				if b.goal == nil or (b.goal - goal).Magnitude > 4 then
					b.goal, b.best, b.bestT = goal, d, t
				end
				if d < b.best - 1 then
					b.best, b.bestT = d, t
					if b.stuckNow then
						b.maxStuck = math.max(b.maxStuck, t - b.since)
					end
					b.stuckNow = false
				elseif d > 8 and t - b.bestT > 3 and not b.stuckNow then
					b.stuckNow, b.since = true, b.bestT
					b.stuck += 1
					table.insert(spots, string.format("(%.0f,%.0f)", p.X, p.Z))
				end
			end
		end
	end
	local stuck, worst, reached = 0, 0, 0
	for _, b in ipairs(bots) do
		stuck += b.stuck
		if b.stuckNow then
			b.maxStuck = math.max(b.maxStuck, RUN_TIME - b.since)
		end
		worst = math.max(worst, b.maxStuck)
		local p = b.m:GetPivot().Position
		if b.goal and Vector3.new(b.goal.X - p.X, 0, b.goal.Z - p.Z).Magnitude < 8 then
			reached += 1
		end
		walkers[b.m] = nil
	end
	Bots.removeAll()
	phase = "Buy"
	state:SetAttribute("Phase", phase)
	task.wait(0.3)
	return { stuck = stuck, worst = worst, reached = reached, unsticks = Bots.unsticks, spots = spots }
end

for _, name in ipairs(MapBuilder.order) do
	for _, side in ipairs({ "Attackers", "Defenders" }) do
		local base = run(name, side, false)
		local fixed = run(name, side, true)
		table.insert(out, string.format("     %s %s baseline: %d stuck episodes, worst %.0fs, %d/5 at goal  %s", name, side, base.stuck, base.worst, base.reached,
			table.concat(base.spots, " ")))
		check(fixed.worst < 6 and fixed.stuck <= 2, string.format("%s %s with unstick: %d stuck episodes (worst %.0fs), %d unsticks, %d/5 at goal  %s", name, side,
			fixed.stuck, fixed.worst, fixed.unsticks, fixed.reached, table.concat(fixed.spots, " ")))
	end
end
check(#warnings == 0, "no [Bots] warnings" .. (#warnings > 0 and (":\n    " .. table.concat(warnings, "\n    ")) or ""))
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
