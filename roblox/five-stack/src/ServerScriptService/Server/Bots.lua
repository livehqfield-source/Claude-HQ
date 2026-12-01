-- Bots fill empty slots so a match can start with only a couple of real players.
local Players = game:GetService("Players")
local PathfindingService = game:GetService("PathfindingService")
local RunService = game:GetService("RunService")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local Weapons = require(game:GetService("ReplicatedStorage").Shared.Weapons)
local Combat = require(script.Parent.Combat)
local Gear = require(script.Parent.Gear)
local Abilities = require(script.Parent.Abilities)
local Operators = require(game:GetService("ReplicatedStorage").Shared.Operators)

local Bots = {}
Bots.game = nil :: any -- set by the round manager: { sites, phase(), corePos(), plantedSite() ... }

local NAMES = { "Kade", "Nova", "Rook", "Juno", "Vex", "Sable", "Orin", "Tamsin", "Bram", "Lyra", "Dax", "Mira" }
local nameIndex = 0
local WALK_ANIM = "rbxassetid://913402848"

local brains: { [Model]: any } = {}

local function rig(side: string, fixedName: string?): Model
	local desc = Instance.new("HumanoidDescription")
	local c = side == "Attackers" and Color3.fromRGB(200, 95, 30) or Color3.fromRGB(30, 150, 190)
	desc.HeadColor = Color3.fromRGB(230, 200, 170)
	desc.TorsoColor = c
	desc.LeftArmColor = c
	desc.RightArmColor = c
	desc.LeftLegColor = Color3.fromRGB(40, 42, 50)
	desc.RightLegColor = Color3.fromRGB(40, 42, 50)
	local model = Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R15)
	if fixedName then
		model.Name = fixedName
	else
		nameIndex = nameIndex % #NAMES + 1
		model.Name = "Bot " .. NAMES[nameIndex]
	end
	local hum = model:FindFirstChildOfClass("Humanoid")
	hum.DisplayName = model.Name
	hum.WalkSpeed = 15
	return model
end

function Bots.spawn(side: string, squad: number, at: Vector3, legend: string?, fixedName: string?): Model
	local model = rig(side, fixedName)
	model:SetAttribute("Bot", true)
	model:SetAttribute("Side", side)
	model:SetAttribute("Squad", squad)
	model:SetAttribute("Credits", Config.START_CREDITS)
	model:PivotTo(CFrame.new(at) * CFrame.Angles(0, side == "Attackers" and -math.pi / 2 or math.pi / 2, 0))
	model.Parent = workspace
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
	brains[model] = { path = nil, wp = 1, goal = nil, repath = 0, reactAt = 0, target = nil }
	return model
end

-- bots spend credits like a sensible player: best affordable primary, armour if spare money
function Bots.buy(model: Model)
	local credits = model:GetAttribute("Credits") or 0
	local best = nil
	for _, name in ipairs({ "Vanguard", "Ripper", "Breaker" }) do
		local w = Weapons.list[name]
		if credits >= w.cost then
			best = name
			break
		end
	end
	for _, t in ipairs(model:GetChildren()) do
		if t:IsA("Tool") then
			t:Destroy()
		end
	end
	if best then
		credits -= Weapons.list[best].cost
		Combat.give(model, best)
	else
		Combat.give(model, "Sidearm")
	end
	if credits >= Config.ARMOR_COST + 1000 then
		credits -= Config.ARMOR_COST
		model:SetAttribute("Armor", Config.ARMOR_POINTS)
	end
	model:SetAttribute("Credits", credits)
end

-- a fresh, unused bot name (for keeping one name per bot for a whole match)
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

function Bots.removeAll()
	for model in pairs(brains) do
		if model.Parent then
			model:Destroy()
		end
	end
	brains = {}
end

local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude

local function canSee(from: Model, to: Model): boolean
	local a, b = from:FindFirstChild("Head"), to:FindFirstChild("Head")
	if not a or not b then
		return false
	end
	params.FilterDescendantsInstances = { from }
	local r = workspace:Raycast(a.Position, b.Position - a.Position, params)
	return r ~= nil and r.Instance:IsDescendantOf(to)
end

local function enemies(model: Model)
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

local function goalFor(model: Model, brain)
	local g = Bots.game
	local side = Combat.sideOf(model)
	local planted = g.plantedSite()
	if side == "Attackers" then
		if planted then
			return g.corePos() + Vector3.new(math.random(-8, 8), 0, math.random(-8, 8))
		end
		if model:GetAttribute("HasCore") then
			brain.site = brain.site or (math.random() < 0.5 and "A" or "B")
			return g.sites[brain.site].Position
		end
		local loose = g.droppedCorePos()
		if loose then
			return loose
		end
		brain.site = brain.site or (math.random() < 0.5 and "A" or "B")
		return g.sites[brain.site].Position + Vector3.new(math.random(-10, 10), 0, math.random(-10, 10))
	else
		if planted then
			return g.corePos()
		end
		brain.site = brain.site or (math.random() < 0.5 and "A" or "B")
		return g.sites[brain.site].Position + Vector3.new(math.random(-12, 12), 0, math.random(-10, 10))
	end
end

local function step(model: Model, brain, now: number)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart")
	if not hum or not root or hum.Health <= 0 then
		return
	end
	local g = Bots.game
	if g.phase() ~= "Action" and g.phase() ~= "Planted" then
		hum:MoveTo(root.Position)
		return
	end

	-- shoot whoever we can see
	local best, bestD = nil, math.huge
	for _, e in ipairs(enemies(model)) do
		local d = (e:GetPivot().Position - root.Position).Magnitude
		if d < 180 and d < bestD and canSee(model, e) and not (Abilities.isSlithering(e) and d > 20) then
			best, bestD = e, d
		end
	end
	if best then
		if brain.target ~= best then
			brain.target = best
			brain.reactAt = now + 0.35 + math.random() * 0.4
		end
		local aim = best:FindFirstChild(math.random() < 0.25 and "Head" or "UpperTorso") or best.PrimaryPart
		root.CFrame = CFrame.lookAt(root.Position, Vector3.new(aim.Position.X, root.Position.Y, aim.Position.Z))
		if now >= brain.reactAt then
			Combat.fire(model, aim.Position, 2 + bestD / 60)
			-- abilities: throw / dash at the target now and then; defensive ability when hurt
			if now > (brain.nextAbility or 0) then
				brain.nextAbility = now + 3 + math.random() * 3
				local hum2 = model:FindFirstChildOfClass("Humanoid")
				local op = model:GetAttribute("Operator")
				if math.random() < 0.45 then
					Abilities.use(model, 1, aim.Position)
				elseif hum2 and (hum2.Health < 60 or op == "Ironclad" and bestD < 14 or op == "Velocity" or op == "Infernox") then
					Abilities.use(model, 2, aim.Position)
				end
			end
		end
		if bestD < 60 then
			hum:MoveTo(root.Position) -- hold position while fighting up close
			return
		end
	else
		brain.target = nil
	end

	-- objectives: plant / defuse
	if model:GetAttribute("HasCore") and g.siteAt(root.Position) and not g.plantedSite() then
		hum:MoveTo(root.Position)
		g.botAction(model, "plant")
		return
	end
	if Combat.sideOf(model) == "Defenders" and g.plantedSite() and (g.corePos() - root.Position).Magnitude < 7 then
		hum:MoveTo(root.Position)
		g.botAction(model, "defuse")
		return
	end

	-- move along a path to the goal
	if not brain.path or now > brain.repath then
		brain.goal = goalFor(model, brain)
		local path = PathfindingService:CreatePath({ AgentRadius = 2.5, AgentHeight = 5, AgentCanJump = true })
		local ok = pcall(function()
			path:ComputeAsync(root.Position, brain.goal)
		end)
		if ok and path.Status == Enum.PathStatus.Success then
			brain.path = path:GetWaypoints()
			brain.wp = 2
		else
			brain.path = { { Position = brain.goal } }
			brain.wp = 1
		end
		brain.repath = now + 2.5
	end
	local wp = brain.path[brain.wp]
	if wp then
		hum:MoveTo(wp.Position)
		if (Vector3.new(wp.Position.X, root.Position.Y, wp.Position.Z) - root.Position).Magnitude < 4 then
			brain.wp += 1
		end
	end
end

local acc = 0
RunService.Heartbeat:Connect(function(dt)
	acc += dt
	if acc < 0.15 or not Bots.game then
		return
	end
	acc = 0
	local now = os.clock()
	for model, brain in pairs(brains) do
		if not model.Parent then
			brains[model] = nil
		else
			task.spawn(step, model, brain, now)
		end
	end
end)

function Bots.all()
	local out = {}
	for m in pairs(brains) do
		if m.Parent then
			table.insert(out, m)
		end
	end
	return out
end

return Bots
