-- FIVE STACK bots that play like people: team plans per round (rush / default / split, defender setups,
-- rotations, post-plant and retakes), shared callouts, field of view + hearing, human reaction times,
-- aim that settles, bursts/taps, strafing, falling back to cover, personalities, economy, and a difficulty
-- that adapts to how the real players are doing.
local Players = game:GetService("Players")
local PathfindingService = game:GetService("PathfindingService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Weapons = require(ReplicatedStorage.Shared.Weapons)
local Operators = require(ReplicatedStorage.Shared.Operators)
local Combat = require(script.Parent.Combat)
local Gear = require(script.Parent.Gear)
local Abilities = require(script.Parent.Abilities)

local Bots = {}
Bots.game = nil :: any -- set by the round manager
Bots.remotes = nil :: any

local NAMES = { "Kade", "Nova", "Rook", "Juno", "Vex", "Sable", "Orin", "Tamsin", "Bram", "Lyra", "Dax", "Mira" }
local ROLES = { "entry", "support", "lurker", "anchor", "rotator" }
local WALK_ANIM = "rbxassetid://913402848"
local nameIndex = 0
local brains: { [Model]: any } = {}
local state = ReplicatedStorage:WaitForChild("GameState")

-- ---------------------------------------------------------------- map knowledge (per map, see MapIntel)
local MapIntel = require(script.Parent.MapIntel)
local INTEL = MapIntel.Foundry

-- called by the round manager whenever a map is built
function Bots.setMap(name: string)
	INTEL = MapIntel[name] or MapIntel.Foundry
	if not MapIntel[name] then
		warn("[Bots] no INTEL for map " .. tostring(name) .. ", using Foundry")
	end
end

function Bots.intel()
	return INTEL
end

local function areaName(p: Vector3): string
	local g = Bots.game
	local site = g and g.siteAt(p)
	if site then
		return Config.siteLabel(site) .. " site"
	end
	return INTEL.area(p)
end

-- ---------------------------------------------------------------- team director + adaptive difficulty
local director = {
	skill = 0.55, -- global difficulty, adapts to the real players
	humanKills = 0,
	humanDeaths = 0,
	attackHistory = { A = 0, B = 0 }, -- failed attacks per site (attackers avoid repeating them)
	hitHistory = { A = 0, B = 0 }, -- where the attackers (humans or bots) actually went, fading each round
	roundSite = nil, -- the site this round's attack went for (plant site, else where defenders saw them)
	plan = nil,
	known = { Attackers = {}, Defenders = {} }, -- shared enemy sightings per side: { pos, t, area }
	lastPhase = nil,
	calloutAt = { Attackers = 0, Defenders = 0 },
	rotated = {},
}

local function now()
	return os.clock()
end

local function timeLeft(): number
	return math.max(0, (state:GetAttribute("PhaseEnds") or 0) - workspace:GetServerTimeNow())
end

function Bots.newMatch()
	director.skill = 0.55
	director.humanKills, director.humanDeaths = 0, 0
	director.attackHistory = { A = 0, B = 0 }
	director.hitHistory = { A = 0, B = 0 }
	director.roundSite = nil
end

-- which site did this round's attack go for? the plant site, else the lane the defenders saw most attackers on
function Bots.attackedSite(): string?
	if director.roundSite then
		return director.roundSite
	end
	local count = { A = 0, B = 0 }
	for _, k in ipairs(director.known.Defenders) do
		local z = INTEL.zone(k.pos)
		if z then
			count[z] += 1
		end
	end
	if count.A == count.B then
		return nil
	end
	return count.A > count.B and "A" or "B"
end

-- the site defenders should stack next round (nil = no clear pattern: play 2 / 1 / 2)
function Bots.stackSite(): string?
	local h = director.hitHistory
	if h.A >= h.B + 1.2 then
		return "A"
	elseif h.B >= h.A + 1.2 then
		return "B"
	end
	return nil
end

function Bots.noteKill(killer: Model, victim: Model)
	if Players:GetPlayerFromCharacter(killer) then
		director.humanKills += 1
	end
	if Players:GetPlayerFromCharacter(victim) then
		director.humanDeaths += 1
	end
	local b = brains[victim]
	if b and Bots.game then
		-- the dying bot calls out where it died
		Bots.callout(victim, "I'm down at " .. areaName(victim:GetPivot().Position) .. "!")
	end
end

-- after each round: make the bots sharper if the humans are cruising, softer if they're struggling
function Bots.roundEnded(winnerSide: string)
	local humansWon, humanCount = 0, 0
	for _, p in ipairs(Players:GetPlayers()) do
		if p:GetAttribute("Ready") and p:GetAttribute("Side") then
			humanCount += 1
			if p:GetAttribute("Side") == winnerSide then
				humansWon += 1
			end
		end
	end
	if humanCount > 0 then
		local kd = (director.humanKills + 1) / (director.humanDeaths + 1)
		if humansWon > 0 and kd > 1.3 then
			director.skill = math.min(0.95, director.skill + 0.06)
		elseif humansWon == 0 and kd < 0.8 then
			director.skill = math.max(0.25, director.skill - 0.06)
		end
	end
	if director.plan and winnerSide ~= "Attackers" then
		director.attackHistory[director.plan.site] += 1
	end
	-- remember where the attack went (older rounds fade, so a change of habit is picked up)
	local hit = Bots.attackedSite()
	director.hitHistory.A *= 0.7
	director.hitHistory.B *= 0.7
	if hit then
		director.hitHistory[hit] += 1
	end
	director.roundSite = nil
	director.plan = nil
end

-- shared knowledge: a bot spotting/hearing an enemy tells its team
local function report(side: string, pos: Vector3)
	local list = director.known[side]
	table.insert(list, { pos = pos, t = now(), area = areaName(pos) })
	if #list > 20 then
		table.remove(list, 1)
	end
end

local function recentEnemies(side: string, maxAge: number)
	local out = {}
	for _, k in ipairs(director.known[side]) do
		if now() - k.t <= maxAge then
			table.insert(out, k)
		end
	end
	return out
end

-- callouts to the real players on the same side (shown bottom-left like voice chat)
function Bots.callout(model: Model, text: string)
	local side = Combat.sideOf(model)
	-- Bots.remotes is the round manager's plain table of RemoteEvents (not an Instance)
	local ev = Bots.remotes and Bots.remotes.Callout
	if not side or not ev then
		return
	end
	if now() - (director.calloutAt[side] or 0) < 1.8 then
		return
	end
	director.calloutAt[side] = now()
	local short = model.Name:gsub("^Bot ", "")
	for _, p in ipairs(Players:GetPlayers()) do
		if p:GetAttribute("Side") == side then
			ev:FireClient(p, short, text, Config.SIDE_COLORS[side])
		end
	end
end

-- ---------------------------------------------------------------- spawning + buying
local function rig(_side: string, fixedName: string?): Model
	local desc = Instance.new("HumanoidDescription")
	local model = Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R15)
	if fixedName then
		model.Name = fixedName
	else
		nameIndex = nameIndex % #NAMES + 1
		model.Name = "Bot " .. NAMES[nameIndex]
	end
	local hum = model:FindFirstChildOfClass("Humanoid")
	hum.DisplayName = model.Name
	return model
end

function Bots.newName(used: { [string]: boolean }): string
	for _ = 1, #NAMES do
		nameIndex = nameIndex % #NAMES + 1
		local n = "Bot " .. NAMES[nameIndex]
		if not used[n] then
			used[n] = true
			return n
		end
	end
	return "Bot " .. math.random(100, 999)
end

local function personality(name: string)
	-- stable per name so a bot keeps its style all match
	local seed = 0
	for i = 1, #name do
		seed += string.byte(name, i) * i
	end
	local rng = Random.new(seed)
	return ROLES[(seed % #ROLES) + 1], 0.35 + rng:NextNumber() * 0.55
end

function Bots.spawn(side: string, squad: number, at: Vector3, legend: string?, fixedName: string?): Model
	local model = rig(side, fixedName)
	model:SetAttribute("Bot", true)
	model:SetAttribute("Side", side)
	model:SetAttribute("Squad", squad)
	model:SetAttribute("Credits", Config.START_CREDITS)
	model:PivotTo(CFrame.new(at) * CFrame.Angles(0, side == "Attackers" and -math.pi / 2 or math.pi / 2, 0))
	model.Parent = workspace
	-- the server must simulate bots: if a nearby player's computer takes over their physics,
	-- the server's MoveTo orders are ignored and bots stand still in spawn
	for _, part in ipairs(model:GetDescendants()) do
		if part:IsA("BasePart") and not part.Anchored then
			pcall(function()
				part:SetNetworkOwner(nil)
			end)
		end
	end
	local op = legend or Operators.order[math.random(#Operators.order)]
	Abilities.setup(model, op)
	Gear.apply(model, side, op)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
	local anim = Instance.new("Animation")
	anim.AnimationId = WALK_ANIM
	local ok, track = pcall(function()
		return animator:LoadAnimation(anim)
	end)
	hum.Running:Connect(function(speed)
		if ok and track then
			if speed > 1 and not track.IsPlaying then
				track:Play()
			elseif speed <= 1 and track.IsPlaying then
				track:Stop()
			end
		end
	end)
	model.DescendantAdded:Connect(function(d)
		if d:IsA("BasePart") then
			task.defer(function()
				if d.Parent and not d.Anchored then
					pcall(function()
						d:SetNetworkOwner(nil)
					end)
				end
			end)
		end
	end)
	local role, skill = personality(model.Name)
	brains[model] = {
		role = role, skill = skill, path = nil, wp = 1, goal = nil, repath = 0,
		target = nil, trackSince = 0, reactAt = 0, burst = 0, burstPause = 0,
		strafe = 1, strafeUntil = 0, mode = "objective", holdSpot = nil, lookAt = nil,
		heard = nil, nextAbility = 0, lastSeen = nil, retreatUntil = 0, calledPlant = false,
	}
	return model
end

-- buy like a team player: full buy when rich, save (pistol + maybe armour) when poor
function Bots.buy(model: Model)
	local credits = model:GetAttribute("Credits") or 0
	for _, t in ipairs(model:GetChildren()) do
		if t:IsA("Tool") then
			t:Destroy()
		end
	end
	local brain = brains[model]
	local pistolRound = credits <= Config.START_CREDITS
	local pick = nil
	if not pistolRound then
		if credits >= 3300 then
			if brain and brain.role == "anchor" and credits >= 5100 then
				pick = "Titan .50"
			elseif brain and brain.role == "lurker" and credits >= 3300 and math.random() < 0.4 then
				pick = "Ghost AX"
			else
				pick = (math.random() < 0.5) and "M4" or "Phantom AR"
			end
		elseif credits >= 2200 then
			pick = (brain and brain.role == "entry") and "Vortex" or "Viper-7"
		end -- otherwise: eco round, save for next
	end
	if pick then
		credits -= Weapons.list[pick].cost
		Combat.give(model, pick)
	else
		-- pistol round: some bots grab the Titan 357
		local pistol = Weapons.DEFAULT_SIDEARM
		if pistolRound and credits >= 500 + Config.ARMOR_COST and math.random() < 0.35 then
			pistol = "Titan 357"
			credits -= 500
		end
		Combat.give(model, pistol)
	end
	if credits >= Config.ARMOR_COST and (pistolRound or pick) then
		credits -= Config.ARMOR_COST
		model:SetAttribute("Armor", Config.ARMOR_POINTS)
	end
	model:SetAttribute("Credits", credits)
end

function Bots.removeAll()
	for model in pairs(brains) do
		if model.Parent then
			model:Destroy()
		end
	end
	brains = {}
end

-- for tests: the bot's current walk goal and hold area (read-only view)
function Bots.debugInfo(model: Model)
	local b = brains[model]
	return b and { goal = b.goal, holdArea = b.holdArea, route = b.route, role = b.role } or nil
end

function Bots.all()
	local out = {}
	for m in pairs(brains) do
		if m.Parent then
			table.insert(out, m)
		end
	end
	return out
end

-- ---------------------------------------------------------------- senses
local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude

local function lineOfSight(from: Model, to: Model): boolean
	local a, b = from:FindFirstChild("Head"), to:FindFirstChild("Head") or to:FindFirstChild("UpperTorso")
	if not a or not b then
		return false
	end
	params.FilterDescendantsInstances = { from, workspace:FindFirstChild("LocalEffects") }
	local r = workspace:Raycast(a.Position, b.Position - a.Position, params)
	return r ~= nil and r.Instance:IsDescendantOf(to)
end

local function enemiesOf(model: Model)
	local side = Combat.sideOf(model)
	local out = {}
	for _, p in ipairs(Players:GetPlayers()) do
		local c = p.Character
		if c and Combat.isAlive(c) and Combat.sideOf(c) ~= side then
			table.insert(out, c)
		end
	end
	for m in pairs(brains) do
		if m ~= model and Combat.isAlive(m) and Combat.sideOf(m) ~= side then
			table.insert(out, m)
		end
	end
	return out
end

local function teammates(model: Model)
	local side = Combat.sideOf(model)
	local out = {}
	for m in pairs(brains) do
		if m ~= model and Combat.isAlive(m) and Combat.sideOf(m) == side then
			table.insert(out, m)
		end
	end
	for _, p in ipairs(Players:GetPlayers()) do
		local c = p.Character
		if c and Combat.isAlive(c) and Combat.sideOf(c) == side then
			table.insert(out, c)
		end
	end
	return out
end

-- can this bot notice that enemy? (field of view ~120°, or very close, or just heard it)
local function notices(model: Model, root: BasePart, enemy: Model, brain): (boolean, number)
	local ep = enemy:GetPivot().Position
	local to = ep - root.Position
	local d = to.Magnitude
	if d > 190 then
		return false, d
	end
	if Abilities.isSlithering(enemy) and d > 20 then
		return false, d
	end
	local facing = root.CFrame.LookVector
	local cos = facing:Dot(Vector3.new(to.X, 0, to.Z).Unit)
	local heardIt = brain.heard and (brain.heard.pos - ep).Magnitude < 15 and now() - brain.heard.t < 2
	if cos < 0.5 and d > 9 and not heardIt then
		return false, d
	end
	return lineOfSight(model, enemy), d
end

-- gunshots are loud: bots within 70 studs turn toward them, and the team learns roughly where
Combat.onShot = function(shooter: Model, pos: Vector3)
	local side = Combat.sideOf(shooter)
	for m, b in pairs(brains) do
		if Combat.isAlive(m) and Combat.sideOf(m) ~= side and (m:GetPivot().Position - pos).Magnitude < 70 then
			b.heard = { pos = pos, t = now() }
		end
	end
end

-- ---------------------------------------------------------------- movement helpers
local function moveTo(model: Model, brain, goal: Vector3, t: number)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart")
	if not hum or not root then
		return
	end
	-- each bot aims at its own spot near the goal so a group doesn't jam in one doorway
	local h = 0
	for i = 1, #model.Name do
		h += string.byte(model.Name, i) * i
	end
	goal += Vector3.new((h % 5) - 2, 0, ((h // 5) % 5) - 2)
	-- while a path is still being worked out, keep walking the old one
	if not brain.computing and (not brain.path or not brain.goal or (brain.goal - goal).Magnitude > 4 or t > brain.repath) then
		brain.computing = true
		brain.goal = goal
		-- right after getting stuck, plan with a wider berth so the new route doesn't clip the same corner
		local wide = brain.wideUntil and t < brain.wideUntil
		local path = PathfindingService:CreatePath({ AgentRadius = wide and 3.5 or 2.2, AgentHeight = 5, AgentCanJump = true })
		local ok = pcall(function()
			path:ComputeAsync(root.Position, goal)
		end)
		if wide and not (ok and path.Status == Enum.PathStatus.Success) then
			path = PathfindingService:CreatePath({ AgentRadius = 2.2, AgentHeight = 5, AgentCanJump = true })
			ok = pcall(function()
				path:ComputeAsync(root.Position, goal)
			end)
		end
		if ok and path.Status == Enum.PathStatus.Success then
			brain.path = path:GetWaypoints()
			brain.wp = 2
		else
			brain.path = { { Position = goal } }
			brain.wp = 1
		end
		brain.repath = t + 2.5 + math.random()
		brain.computing = false
		brain.progWp, brain.progBest, brain.progT = nil, nil, t
	end
	if not brain.path then
		return
	end
	-- backing off a wall: keep that move for a moment
	if brain.unstickUntil and t < brain.unstickUntil then
		return
	end
	local wp = brain.path[brain.wp]
	if not wp then
		return
	end
	-- stuck = no real progress toward the current waypoint for a while (grinding on a corner still
	-- wiggles a little, so "did it move at all" is not enough): jump, back off at an angle, re-plan
	local flat = Vector3.new(wp.Position.X - root.Position.X, 0, wp.Position.Z - root.Position.Z)
	local d = flat.Magnitude
	-- (a pause to fight or hold doesn't count as being stuck)
	if brain.progCall and t - brain.progCall > 0.5 then
		brain.progWp = nil
	end
	brain.progCall = t
	if brain.progWp ~= brain.wp then
		brain.progWp, brain.progBest, brain.progT = brain.wp, d, t
	elseif d < brain.progBest - 1 then
		brain.progBest, brain.progT = d, t
	elseif t - brain.progT > Bots.STUCK_TIME and hum.WalkSpeed > 0 then
		brain.stuckCount = (brain.stuckCount or 0) + 1
		Bots.unsticks += 1
		local away = d > 0.1 and -flat.Unit or -root.CFrame.LookVector
		local angle = math.rad((brain.stuckCount % 2 == 0 and 1 or -1) * (40 + math.random(0, 40)))
		local back = CFrame.Angles(0, angle, 0):VectorToWorldSpace(away)
		hum.Jump = true
		hum:MoveTo(root.Position + back * 5)
		brain.unstickUntil = t + 0.6
		brain.wideUntil = t + 6
		brain.repath = 0
		brain.progWp = nil
		return
	end
	hum:MoveTo(wp.Position)
	if wp.Action == Enum.PathWaypointAction.Jump then
		hum.Jump = true
	end
	if d < 3.5 then
		brain.wp += 1
	end
end

local function arrived(model: Model, goal: Vector3, r: number): boolean
	local p = model:GetPivot().Position
	return Vector3.new(p.X - goal.X, 0, p.Z - goal.Z).Magnitude <= r
end

-- the nearest bit of cover between us and a threat (crates, containers, barriers, buildings)
local COVER_NAMES = { Crate = true, Container = true, Barrier = true, BarrierTop = true, Sandbag = true, Barrel = true, Booth = true, Pallet = true, Load = true, Building = true, Wall = true,
	Stall = true, Planter = true, Cart = true, Well = true, Fountain = true, ArchPillar = true }
local function coverFrom(root: BasePart, threat: Vector3): Vector3?
	local map = workspace:FindFirstChild("Map")
	if not map then
		return nil
	end
	local best, bestD = nil, 30
	for _, p in ipairs(map:GetChildren()) do
		if p:IsA("BasePart") and COVER_NAMES[p.Name] and p.CanCollide then
			local d = (p.Position - root.Position).Magnitude
			if d < bestD then
				local away = Vector3.new(p.Position.X - threat.X, 0, p.Position.Z - threat.Z)
				if away.Magnitude > 0.1 then
					local spot = Vector3.new(p.Position.X, 0, p.Position.Z) + away.Unit * (math.max(p.Size.X, p.Size.Z) / 2 + 3)
					best, bestD = spot, d
				end
			end
		end
	end
	return best
end

-- ---------------------------------------------------------------- the round plan
Bots.STUCK_TIME = 1.2 -- seconds without getting 1 stud closer to the next waypoint before a bot backs off and re-plans
Bots.unsticks = 0 -- how often bots had to unstick (tests, flight recorder)
Bots.FAKE_TIME = 12 -- seconds attackers spend selling a fake before rotating
Bots.nextPlan = nil -- { kind = "fake" | "rush" | "default" | "split", site = "A" | "B" } for the next round only
local function makePlan()
	local g = Bots.game
	-- attackers prefer the site that has failed less often this match
	local a, b = director.attackHistory.A, director.attackHistory.B
	local site = (math.random() < (b + 1) / (a + b + 2)) and "A" or "B"
	local r = math.random()
	local kind = r < 0.2 and "rush" or (r < 0.62 and "default" or (r < 0.82 and "split" or "fake"))
	local forced = Bots.nextPlan -- tests (and future features) can pick the next plan
	if forced then
		Bots.nextPlan = nil
		site, kind = forced.site or site, forced.kind or kind
	end
	director.plan = { site = site, kind = kind, executeAt = nil, started = now() }
	if kind == "fake" then
		-- show up loud at the other site first, then rotate to the real one
		director.plan.fakeSite = site == "A" and "B" or "A"
		director.plan.fakeUntil = now() + Bots.FAKE_TIME
	end
	director.known = { Attackers = {}, Defenders = {} }
	director.rotated = {}
	-- defender setup: 2 A, 2 B, 1 mid (anchor/rotator roles decide who goes where); when the attackers keep
	-- hitting one site, 3 hold that site, 1 anchors the other and 1 watches mid
	local stack = Bots.stackSite()
	local cap = { A = 2, B = 2 }
	if stack then
		cap[stack] = 3
		cap[stack == "A" and "B" or "A"] = 1
	end
	local defenders, slot = {}, { A = 0, B = 0, mid = 0 }
	for m, br in pairs(brains) do
		if Combat.sideOf(m) == "Defenders" then
			table.insert(defenders, { m = m, b = br })
		end
	end
	table.sort(defenders, function(x, y)
		return x.m.Name < y.m.Name
	end)
	for i, d in ipairs(defenders) do
		local area = (d.b.role == "rotator" and slot.mid == 0) and "mid" or (i % 2 == 0 and "B" or "A")
		if area ~= "mid" and slot[area] >= cap[area] then
			area = area == "A" and "B" or "A"
		end
		slot[area] += 1
		local spots = INTEL.hold[area]
		local spot = spots[((slot[area] - 1) % #spots) + 1]
		d.b.holdArea, d.b.holdSpot, d.b.lookAt = area, spot[1] + Vector3.new(math.random(-2, 2), 0, math.random(-2, 2)), spot[2]
	end
	-- attacker routes
	local attackers = {}
	for m, br in pairs(brains) do
		if Combat.sideOf(m) == "Attackers" then
			table.insert(attackers, { m = m, b = br })
		end
	end
	table.sort(attackers, function(x, y)
		return x.m.Name < y.m.Name
	end)
	for i, at in ipairs(attackers) do
		local route = "main"
		if kind == "split" and i % 2 == 0 then
			route = "link"
		elseif kind == "default" and at.b.role == "lurker" then
			route = "lurk"
		elseif kind == "default" and i == #attackers and #attackers >= 4 then
			route = "mid"
		end
		at.b.route = route
	end
	if g and stack and defenders[1] then
		Bots.callout(defenders[1].m, "They keep hitting " .. Config.siteLabel(stack) .. ". Three of us hold " .. Config.siteLabel(stack) .. ".")
	end
	if g then
		local any = attackers[1]
		if any then
			local word = kind == "fake" and ("Fake " .. Config.siteLabel(director.plan.fakeSite) .. ", then we rotate " .. Config.siteLabel(site) .. ".") or kind == "rush" and ("Rush " .. Config.siteLabel(site) .. ", go go go!") or (kind == "split" and ("Split " .. Config.siteLabel(site) .. ": lane and courtyard.") or ("Default, then we hit " .. Config.siteLabel(site) .. "."))
			Bots.callout(any.m, word)
		end
	end
end

-- ---------------------------------------------------------------- fighting
local function fight(model: Model, root: BasePart, hum: Humanoid, brain, enemy: Model, dist: number, t: number)
	local skill = math.clamp(brain.skill * (0.6 + director.skill * 0.8), 0.15, 1)
	if brain.target ~= enemy then
		brain.target = enemy
		brain.trackSince = t
		local cos = root.CFrame.LookVector:Dot((enemy:GetPivot().Position - root.Position).Unit)
		local reaction = 0.2 + (1 - skill) * 0.45 + (cos < 0.85 and 0.25 or 0) + math.random() * 0.12
		brain.reactAt = t + reaction
		report(Combat.sideOf(model), enemy:GetPivot().Position)
		local n = #recentEnemies(Combat.sideOf(model), 3)
		Bots.callout(model, (n >= 2 and (n .. " enemies ") or "Enemy ") .. areaName(enemy:GetPivot().Position) .. "!")
	end
	-- face the target
	hum.AutoRotate = false
	local ep = enemy:GetPivot().Position
	root.CFrame = CFrame.lookAt(root.Position, Vector3.new(ep.X, root.Position.Y, ep.Z))

	-- movement during the fight: strafe (A-D), stand still for long shots, fall back when hurt
	local w = Combat.equippedTool(model)
	local wdef = w and Weapons.list[w:GetAttribute("Weapon") or ""]
	local reloading = w and w:GetAttribute("Reloading")
	if (hum.Health < 35 or reloading) and t > brain.retreatUntil then
		local cover = coverFrom(root, ep)
		if cover then
			brain.retreatUntil = t + 2.5
			brain.coverSpot = cover
			if hum.Health < 35 then
				Bots.callout(model, "Low HP, falling back!")
			end
		end
	end
	if t < brain.retreatUntil and brain.coverSpot then
		hum:MoveTo(brain.coverSpot)
	elseif dist > 70 and skill > 0.45 then
		hum:MoveTo(root.Position) -- counter-strafe: stand still to land long shots
	else
		if t > brain.strafeUntil then
			brain.strafe = -brain.strafe
			brain.strafeUntil = t + 0.35 + math.random() * 0.5
			if skill > 0.6 and math.random() < 0.12 then
				hum.Jump = true
			end
		end
		local right = root.CFrame.RightVector
		hum:MoveTo(root.Position + right * brain.strafe * 6 + (dist > 45 and root.CFrame.LookVector * 3 or Vector3.zero))
	end

	-- aim: errors shrink while tracking; more error when moving or far; skilled bots go for heads
	if t < brain.reactAt or reloading then
		return
	end
	local tracking = t - brain.trackSince
	local settle = math.clamp(tracking / 0.7, 0, 1)
	local moving = root.AssemblyLinearVelocity.Magnitude > 4
	local errDeg = (1 - skill) * 7 * (1 - settle * 0.7) + (moving and 2.2 or 0) + dist / 90
	local part = (math.random() < 0.12 + skill * 0.4) and enemy:FindFirstChild("Head") or enemy:FindFirstChild("UpperTorso") or enemy.PrimaryPart
	if not part then
		return
	end
	local lead = part.Position + (part.AssemblyLinearVelocity * 0.06)
	local dir = (lead - root.Position).Unit
	local e = math.rad(errDeg)
	dir = (CFrame.lookAt(Vector3.zero, dir) * CFrame.Angles((math.random() - 0.5) * e * 2, (math.random() - 0.5) * e * 2, 0)).LookVector
	local aimPoint = root.Position + dir * (lead - root.Position).Magnitude

	-- trigger discipline: taps for pistol/sniper, bursts at range, full auto up close
	if t < brain.burstPause then
		return
	end
	if Combat.fire(model, aimPoint, 0) then
		brain.burst += 1
		local maxBurst = (not wdef or not wdef.auto) and 1 or (dist > 60 and 3 or (dist > 30 and 6 or 30))
		if brain.burst >= maxBurst then
			brain.burst = 0
			brain.burstPause = t + ((not wdef or not wdef.auto) and (0.25 + (1 - skill) * 0.35) or 0.22 + (1 - skill) * 0.25)
		end
	end

	-- abilities in a fight
	if t > brain.nextAbility then
		brain.nextAbility = t + 3 + math.random() * 3
		local op = model:GetAttribute("Operator")
		local enemiesClose = 0
		for _, other in ipairs(enemiesOf(model)) do
			if (other:GetPivot().Position - root.Position).Magnitude < 14 then
				enemiesClose += 1
			end
		end
		if op == "Ironclad" and enemiesClose >= 2 then
			Abilities.use(model, 2, ep)
		elseif (op == "Ironclad" or op == "Frostfang" or op == "Venomcoil") and hum.Health < 50 then
			Abilities.use(model, op == "Ironclad" and 1 or 2, ep)
		elseif math.random() < 0.35 then
			Abilities.use(model, 1, ep)
		end
	end
end

-- ---------------------------------------------------------------- objectives
local function objective(model: Model, root: BasePart, hum: Humanoid, brain, t: number)
	hum.AutoRotate = true
	brain.target = nil
	local g = Bots.game
	local side = Combat.sideOf(model)
	local plan = director.plan
	local planted = g.plantedSite()
	if planted then
		director.roundSite = planted
	end
	local left = timeLeft()

	-- turn toward a recent gunshot we heard
	if brain.heard and t - brain.heard.t < 1.5 then
		root.CFrame = CFrame.lookAt(root.Position, Vector3.new(brain.heard.pos.X, root.Position.Y, brain.heard.pos.Z))
	end

	if side == "Attackers" then
		if planted then
			-- post-plant: spread around the site in cover, watch the bomb
			brain.postSpot = brain.postSpot or INTEL.postplant[planted][math.random(#INTEL.postplant[planted])]
			if arrived(model, brain.postSpot, 3) then
				hum:MoveTo(root.Position)
				hum.AutoRotate = false
				local c = g.corePos()
				root.CFrame = CFrame.lookAt(root.Position, Vector3.new(c.X, root.Position.Y, c.Z))
			else
				moveTo(model, brain, brain.postSpot, t)
			end
			return
		end
		local loose = g.droppedCorePos()
		if loose then
			-- nearest attacker grabs the bomb
			local nd = math.huge -- distance of the closest teammate to the bomb
			for _, m in ipairs(teammates(model)) do
				nd = math.min(nd, (m:GetPivot().Position - loose).Magnitude)
			end
			if (loose - root.Position).Magnitude <= nd then
				moveTo(model, brain, loose, t)
				if (loose - root.Position).Magnitude < 6 then
					g.pickupCore(model)
				end
				return
			end
		end
		local site = plan and plan.site or "A"
		if model:GetAttribute("HasCore") and g.siteAt(root.Position) then
			if not brain.calledPlant then
				brain.calledPlant = true
				Bots.callout(model, "Planting " .. Config.siteLabel(site) .. ", cover me!")
			end
			hum:MoveTo(root.Position)
			g.botAction(model, "plant")
			-- a wall/blizzard to cover the plant
			if t > brain.nextAbility and (model:GetAttribute("Operator") == "Frostfang" or model:GetAttribute("Operator") == "Ironclad") then
				brain.nextAbility = t + 6
				Abilities.use(model, model:GetAttribute("Operator") == "Ironclad" and 1 or 2, INTEL.entry[site].link)
			end
			return
		end
		-- stage, then execute together (or when time is short)
		local route = brain.route or "main"
		if route == "lurk" and left > 70 and not plan.executeAt then
			moveTo(model, brain, INTEL.lurk[site == "A" and "B" or "A"], t)
			return
		elseif route == "mid" and left > 80 and not plan.executeAt then
			moveTo(model, brain, INTEL.mid, t)
			return
		end
		local via = (route == "link" or route == "mid") and "link" or "main"
		-- a real attacker carrying the bomb or pushing a site leads: the bots follow them there
		if plan and side == "Attackers" then
			for _, pl in ipairs(Players:GetPlayers()) do
				local c = pl.Character
				local r = c and c:FindFirstChild("HumanoidRootPart")
				if r and Combat.isAlive(c) and pl:GetAttribute("Side") == "Attackers" then
					local zone = INTEL.zone(r.Position)
					local nearSite = zone and (r.Position - INTEL.site[zone]).Magnitude < 60
					if zone and (c:GetAttribute("HasCore") or nearSite) then
						if plan.site ~= zone or plan.fakeUntil then
							plan.site = zone
							plan.fakeUntil = nil -- a real player committing ends any fake
							plan.executeAt = nil
							Bots.callout(model, "Following " .. pl.DisplayName .. " to " .. Config.siteLabel(zone) .. "!")
						end
						if nearSite and not plan.executeAt then
							plan.executeAt = now()
							Bots.callout(model, "Go " .. Config.siteLabel(zone) .. " with " .. pl.DisplayName .. "!")
						end
					end
				end
			end
			site = plan.site
		end
		-- fake play: make noise at the other site's stage, then rotate
		if plan and plan.fakeUntil and not plan.executeAt then
			if now() < plan.fakeUntil then
				moveTo(model, brain, INTEL.stage[plan.fakeSite].main, t)
				if (brain.role == "entry" or model:GetAttribute("Operator") == "Infernox") and t > brain.nextAbility and arrived(model, INTEL.stage[plan.fakeSite].main, 10) then
					brain.nextAbility = t + 10
					Abilities.use(model, 1, INTEL.site[plan.fakeSite]) -- throw utility at the fake site to sell it
				end
				return
			end
			plan.fakeUntil = nil
			plan.started = now() -- the real stage gets its own time
			Bots.callout(model, "Rotate " .. Config.siteLabel(site) .. " now!")
		end
		if plan and not plan.executeAt then
			local staged = 0
			for m, b in pairs(brains) do
				if Combat.sideOf(m) == "Attackers" and Combat.isAlive(m) and b.route ~= "lurk" then
					local v = (b.route == "link" or b.route == "mid") and "link" or "main"
					if arrived(m, INTEL.stage[site][v], 8) then
						staged += 1
					end
				end
			end
			for _, pl in ipairs(Players:GetPlayers()) do
				local c = pl.Character
				if c and Combat.isAlive(c) and pl:GetAttribute("Side") == "Attackers" and arrived(c, INTEL.stage[site].main, 14) then
					staged += 1 -- real players at the stage count too
				end
			end
			if plan.kind == "rush" or staged >= 2 or left < 75 or now() - plan.started > 15 then
				plan.executeAt = now()
				Bots.callout(model, "Go " .. Config.siteLabel(site) .. ", execute!")
			end
		end
		if plan and plan.executeAt then
			-- the carrier stays a step behind the entry players
			local goal = INTEL.plant[site][1 + (#model.Name % 3)]
			if model:GetAttribute("HasCore") and now() - plan.executeAt < 3 then
				goal = INTEL.entry[site][via]
			end
			moveTo(model, brain, goal, t)
			if (brain.role == "entry" or model:GetAttribute("Operator") == "Velocity") and t > brain.nextAbility and arrived(model, INTEL.entry[site][via], 12) then
				brain.nextAbility = t + 8
				Abilities.use(model, model:GetAttribute("Operator") == "Velocity" and 2 or 1, INTEL.site[site])
			end
		else
			moveTo(model, brain, INTEL.stage[site][via], t)
		end
		return
	end

	-- defenders
	if planted then
		-- retake together: gather, then push and defuse
		local stage = INTEL.retake[planted]
		local gathered = 0
		for m in pairs(brains) do
			if Combat.sideOf(m) == "Defenders" and Combat.isAlive(m) and arrived(m, stage, 12) then
				gathered += 1
			end
		end
		local core = g.corePos()
		local push = gathered >= 2 or left < 22 or (root.Position - core).Magnitude < 25
		if push then
			if (core - root.Position).Magnitude < 7 then
				hum:MoveTo(root.Position)
				g.botAction(model, "defuse")
				Bots.callout(model, "Defusing, cover me!")
			else
				moveTo(model, brain, core, t)
			end
		else
			moveTo(model, brain, stage, t)
			Bots.callout(model, "Bomb on " .. Config.siteLabel(planted) .. ", group up for the retake.")
		end
		return
	end
	-- rotations: lots of attackers seen at one site pulls help from the other side and mid
	local seen = recentEnemies("Defenders", 6)
	local count = { A = 0, B = 0 }
	for _, k in ipairs(seen) do
		if k.area:find("^A") then
			count.A += 1
		elseif k.area:find("^B site") or k.area:find("^C") then
			count.B += 1
		end
	end
	for _, s in ipairs({ "A", "B" }) do
		if count[s] >= 2 and brain.holdArea ~= s and not director.rotated[model] then
			if brain.holdArea == "mid" or (brain.role ~= "anchor" and not director.rotated.any) then
				director.rotated[model] = true
				director.rotated.any = true
				brain.holdArea = s
				local spot = INTEL.hold[s][math.random(#INTEL.hold[s])]
				brain.holdSpot, brain.lookAt = spot[1], spot[2]
				Bots.callout(model, "Rotating to " .. Config.siteLabel(s) .. "!")
			end
		end
	end
	local spot = brain.holdSpot or INTEL.site.A
	-- people don't stand still on one pixel: every so often re-peek from a slightly different spot
	if t > (brain.shiftAt or 0) then
		brain.shiftAt = t + 6 + math.random() * 8
		brain.holdOffset = Vector3.new(math.random(-5, 5), 0, math.random(-5, 5))
	end
	spot += brain.holdOffset or Vector3.zero
	if arrived(model, spot, 3) then
		hum:MoveTo(root.Position)
		hum.AutoRotate = false
		local look = brain.lookAt or INTEL.mid
		root.CFrame = CFrame.lookAt(root.Position, Vector3.new(look.X, root.Position.Y, look.Z))
		-- utility on the choke before they arrive
		if t > brain.nextAbility and #seen > 0 then
			brain.nextAbility = t + 10
			local nearestSeen = seen[#seen].pos
			if (nearestSeen - root.Position).Magnitude < 60 then
				Abilities.use(model, 1, nearestSeen)
			end
		end
	else
		moveTo(model, brain, spot, t)
	end
end

-- ---------------------------------------------------------------- main loop
local function step(model: Model, brain, t: number)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart")
	if not hum or not root or hum.Health <= 0 then
		return
	end
	local g = Bots.game
	local phase = g.phase()
	if phase ~= "Action" and phase ~= "Planted" then
		hum:MoveTo(root.Position)
		return
	end
	-- Phoenix: arm it early
	if model:GetAttribute("Operator") == "Infernox" and not brain.phoenix then
		brain.phoenix = true
		Abilities.use(model, 2, nil)
	end
	-- pick the most threatening enemy we can actually notice
	local best, bestD = nil, math.huge
	for _, e in ipairs(enemiesOf(model)) do
		local ok, d = notices(model, root, e, brain)
		if ok and d < bestD then
			best, bestD = e, d
		end
	end
	if best then
		brain.lastSeen = { pos = best:GetPivot().Position, t = t }
		fight(model, root, hum, brain, best, bestD, t)
	else
		-- pre-aim where we last saw someone for a moment, then go back to the plan
		if brain.lastSeen and t - brain.lastSeen.t < 1.2 then
			hum.AutoRotate = false
			local p = brain.lastSeen.pos
			root.CFrame = CFrame.lookAt(root.Position, Vector3.new(p.X, root.Position.Y, p.Z))
			hum:MoveTo(root.Position)
			return
		end
		objective(model, root, hum, brain, t)
	end
end

local acc = 0
RunService.Heartbeat:Connect(function(dt)
	if not Bots.game then
		return
	end
	local phase = Bots.game.phase()
	if phase ~= director.lastPhase then
		director.lastPhase = phase
		if phase == "Action" then
			local ok, err = pcall(makePlan)
			if not ok then
				warn("[Bots] round plan failed: " .. tostring(err))
			end
		end
	end
	acc += dt
	if acc < 0.1 then
		return
	end
	acc = 0
	local t = now()
	for model, brain in pairs(brains) do
		if not model.Parent then
			brains[model] = nil
		else
			task.spawn(function()
				local ok, err = pcall(step, model, brain, t)
				if not ok then
					warn("[Bots] " .. model.Name .. ": " .. tostring(err))
				end
			end)
		end
	end
end)

return Bots
