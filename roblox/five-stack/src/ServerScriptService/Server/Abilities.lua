-- Operator abilities: server-authoritative. Charges live as attributes on the Player (or bot model):
-- Operator, A1Charges, A2Charges. Movement speed for every fighter is computed here each tick.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Operators = require(ReplicatedStorage.Shared.Operators)
local Combat = require(script.Parent.Combat)

local Abilities = {}
Abilities.fighters = function()
	return {}
end
Abilities.active = function()
	return false
end -- set by the round manager: abilities only during the round
Abilities.announce = nil :: any

local status: { [Model]: any } = {}
local zones = {} -- { kind, pos, radius, ends, side, owner, part }
local folder: Folder

local function now()
	return os.clock()
end

local function holder(model: Model): Instance
	return Players:GetPlayerFromCharacter(model) or model
end

local function st(model: Model)
	local s = status[model]
	if not s then
		s = { slowUntil = 0, slow = 1, stunUntil = 0, fastUntil = 0, fast = 1, invulUntil = 0, slitherUntil = 0, phoenixArmed = false, phoenixUntil = 0, phoenixUsed = false, lastUse = 0 }
		status[model] = s
	end
	return s
end

local function fx(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	for k, v in pairs(props) do
		p[k] = v
	end
	p.Parent = folder
	return p
end

local function emitter(parent, texture, color, rate, size, life, speed)
	local e = Instance.new("ParticleEmitter")
	e.Texture = texture
	e.Color = ColorSequence.new(color)
	e.LightEmission = 0.6
	e.Rate = rate
	e.Size = NumberSequence.new(size, size * 1.6)
	e.Transparency = NumberSequence.new(0.35, 1)
	e.Lifetime = NumberRange.new(life * 0.7, life)
	e.Speed = NumberRange.new(speed * 0.5, speed)
	e.SpreadAngle = Vector2.new(180, 180)
	e.Parent = parent
	return e
end
local SMOKE = "rbxasset://textures/particles/smoke_main.dds"
local FIRE = "rbxasset://textures/particles/fire_main.dds"
local SPARK = "rbxasset://textures/particles/sparkles_main.dds"

local function groundAt(pos: Vector3): Vector3
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { folder }
	local r = workspace:Raycast(pos + Vector3.new(0, 4, 0), Vector3.new(0, -40, 0), params)
	return r and r.Position or Vector3.new(pos.X, 0, pos.Z)
end

local function enemiesNear(model: Model, pos: Vector3, radius: number)
	local side = Combat.sideOf(model)
	local out = {}
	for _, m in ipairs(Abilities.fighters()) do
		if m ~= model and Combat.isAlive(m) and Combat.sideOf(m) ~= side then
			local d = m:GetPivot().Position - pos
			if Vector3.new(d.X, 0, d.Z).Magnitude <= radius and math.abs(d.Y) < 12 then
				table.insert(out, m)
			end
		end
	end
	return out
end

-- throw a glowing ball in an arc from the hand to the aim point, then call `land`
local function throw(model: Model, aim: Vector3, color: Color3, land)
	local root = model:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	local from = root.Position + Vector3.new(0, 1.5, 0)
	local flat = Vector3.new(aim.X - from.X, 0, aim.Z - from.Z)
	if flat.Magnitude > 70 then
		aim = from + flat.Unit * 70
	end
	local target = groundAt(aim)
	local ball = fx({ Shape = Enum.PartType.Ball, Size = Vector3.new(1, 1, 1), Color = color, Material = Enum.Material.Neon, Position = from })
	local light = Instance.new("PointLight")
	light.Color = color
	light.Range = 10
	light.Parent = ball
	task.spawn(function()
		local steps = 14
		local h = 4 + (target - from).Magnitude * 0.12
		for i = 1, steps do
			local t = i / steps
			ball.Position = from:Lerp(target, t) + Vector3.new(0, math.sin(t * math.pi) * h, 0)
			task.wait(0.04)
		end
		ball:Destroy()
		land(target)
	end)
end

local function addZone(kind, model, pos, radius, seconds, color, material)
	local disc = fx({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.3, radius * 2, radius * 2), CFrame = CFrame.new(pos + Vector3.new(0, 0.15, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = color, Material = material or Enum.Material.Neon, Transparency = 0.45 })
	local light = Instance.new("PointLight")
	light.Color = color
	light.Range = radius * 1.6
	light.Brightness = 2
	light.Parent = disc
	local z = { kind = kind, pos = pos, radius = radius, ends = now() + seconds, side = Combat.sideOf(model), owner = model, part = disc }
	table.insert(zones, z)
	return z, disc
end

local function removeZone(z)
	if z.part and z.part.Parent then
		z.part:Destroy()
	end
	z.ends = 0
end

-- ---------------------------------------------------------------- the ten abilities
local USE = {}

USE.Blizzard = function(model, aim)
	throw(model, aim, Color3.fromRGB(170, 230, 255), function(pos)
		local _, disc = addZone("slow", model, pos, 13, 7, Color3.fromRGB(190, 235, 255), Enum.Material.Ice)
		disc.Transparency = 0.2
		emitter(disc, SPARK, Color3.fromRGB(230, 245, 255), 40, 0.5, 2.5, 4)
		emitter(disc, SMOKE, Color3.fromRGB(200, 230, 255), 6, 6, 4, 1)
	end)
	return true
end

USE.IceWall = function(model, aim)
	local root = model:FindFirstChild("HumanoidRootPart")
	local dir = Vector3.new(aim.X - root.Position.X, 0, aim.Z - root.Position.Z)
	dir = dir.Magnitude > 0.1 and dir.Unit or root.CFrame.LookVector
	local center = groundAt(root.Position + dir * 7)
	local wall = Instance.new("Part")
	wall.Name = "IceWall"
	wall.Anchored = true
	wall.Size = Vector3.new(16, 10, 1.6)
	wall.CFrame = CFrame.lookAt(center + Vector3.new(0, 5, 0), center + Vector3.new(0, 5, 0) + dir)
	wall.Material = Enum.Material.Ice
	wall.Color = Color3.fromRGB(170, 225, 255)
	wall.Transparency = 0.15
	wall:SetAttribute("IceHP", 500)
	wall:SetAttribute("Side", Combat.sideOf(model))
	wall.Parent = folder
	task.delay(20, function()
		if wall.Parent then
			wall:Destroy()
		end
	end)
	return true
end

USE.Venom = function(model, aim)
	throw(model, aim, Color3.fromRGB(120, 255, 90), function(pos)
		local _, disc = addZone("damage", model, pos, 10, 6, Color3.fromRGB(90, 220, 60))
		emitter(disc, SMOKE, Color3.fromRGB(110, 230, 70), 14, 4, 2.5, 1.5)
	end)
	return true
end

USE.Slither = function(model)
	local s = st(model)
	s.slitherUntil = now() + 4
	s.fastUntil = now() + 4
	s.fast = 1.5
	model:SetAttribute("Slither", true)
	for _, d in ipairs(model:GetDescendants()) do
		if d:IsA("BasePart") and d.Name ~= "HumanoidRootPart" then
			d:SetAttribute("OrigT", d:GetAttribute("OrigT") or d.Transparency)
			d.Transparency = math.max(d.Transparency, 0.85)
		end
	end
	task.delay(4, function()
		model:SetAttribute("Slither", nil)
		for _, d in ipairs(model:GetDescendants()) do
			if d:IsA("BasePart") and d:GetAttribute("OrigT") then
				d.Transparency = d:GetAttribute("OrigT")
			end
		end
	end)
	return true
end

USE.Flame = function(model, aim)
	throw(model, aim, Color3.fromRGB(255, 120, 40), function(pos)
		local _, disc = addZone("burn", model, pos, 9, 5, Color3.fromRGB(255, 90, 30))
		emitter(disc, FIRE, Color3.fromRGB(255, 140, 50), 50, 2.5, 1.2, 5)
		local fire = Instance.new("Fire")
		fire.Size = 12
		fire.Heat = 12
		fire.Parent = disc
	end)
	return true
end

USE.Phoenix = function(model)
	local s = st(model)
	if s.phoenixArmed then
		return false
	end
	s.phoenixArmed = true
	model:SetAttribute("PhoenixArmed", true)
	return true
end

USE.Fortress = function(model)
	local root = model:FindFirstChild("HumanoidRootPart")
	local bubble = Instance.new("Part")
	bubble.Name = "FortressBubble"
	bubble.Shape = Enum.PartType.Ball
	bubble.Size = Vector3.new(17, 17, 17)
	bubble.Position = root.Position
	bubble.Anchored = true
	bubble.CanCollide = false
	bubble.CanQuery = true -- bullets stop on it
	bubble.Material = Enum.Material.ForceField
	bubble.Color = Color3.fromRGB(255, 205, 90)
	bubble.CastShadow = false
	bubble:SetAttribute("Shield", Combat.sideOf(model))
	bubble.Parent = folder
	st(model).invulUntil = now() + 5
	task.delay(5, function()
		if bubble.Parent then
			bubble:Destroy()
		end
	end)
	return true
end

USE.Slam = function(model)
	local root = model:FindFirstChild("HumanoidRootPart")
	local pos = groundAt(root.Position)
	local ring = fx({ Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.4, 4, 4), CFrame = CFrame.new(pos + Vector3.new(0, 0.3, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = Color3.fromRGB(255, 215, 120), Material = Enum.Material.Neon, Transparency = 0.2 })
	task.spawn(function()
		for i = 1, 10 do
			ring.Size = Vector3.new(0.4, 4 + i * 2.8, 4 + i * 2.8)
			ring.Transparency = 0.2 + i * 0.08
			task.wait(0.03)
		end
		ring:Destroy()
	end)
	for _, e in ipairs(enemiesNear(model, pos, 14)) do
		st(e).stunUntil = now() + 1.6
		e:SetAttribute("Stunned", true)
		task.delay(1.6, function()
			e:SetAttribute("Stunned", nil)
		end)
		Combat.damage(model, e, 25, false, "Ground Slam")
	end
	-- the shockwave wipes out enemy abilities nearby
	local mySide = Combat.sideOf(model)
	for _, z in ipairs(zones) do
		if z.side ~= mySide and (z.pos - pos).Magnitude < 22 then
			removeZone(z)
		end
	end
	for _, p in ipairs(folder:GetChildren()) do
		local side = p:GetAttribute("Side") or p:GetAttribute("Shield")
		if side and side ~= mySide and (p.Position - pos).Magnitude < 22 then
			p:Destroy()
		end
	end
	return true
end

USE.Dash = function(model, aim)
	local root = model:FindFirstChild("HumanoidRootPart")
	local dir = Vector3.new(aim.X - root.Position.X, 0, aim.Z - root.Position.Z)
	dir = dir.Magnitude > 0.1 and dir.Unit or Vector3.new(root.CFrame.LookVector.X, 0, root.CFrame.LookVector.Z).Unit
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { model, folder }
	local dist = 32
	local hit = workspace:Raycast(root.Position, dir * dist, params)
	if hit then
		dist = math.max(0, hit.Distance - 2.5)
	end
	local from, to = root.Position, root.Position + dir * dist
	local beam = fx({ Size = Vector3.new(0.6, 0.6, math.max(dist, 0.5)), CFrame = CFrame.lookAt(from, to) * CFrame.new(0, 0, -dist / 2), Color = Color3.fromRGB(255, 240, 90), Material = Enum.Material.Neon })
	task.delay(0.35, function()
		beam:Destroy()
	end)
	root.CFrame = CFrame.lookAt(to, to + dir)
	-- damage enemies near the path
	for _, e in ipairs(enemiesNear(model, (from + to) / 2, dist / 2 + 4)) do
		local p = e:GetPivot().Position
		local t = math.clamp((p - from):Dot(dir), 0, dist)
		if (from + dir * t - p).Magnitude < 4.5 then
			Combat.damage(model, e, 35, false, "Lightning Dash")
		end
	end
	return true
end

USE.TimeBlur = function(model)
	local s = st(model)
	s.fastUntil = now() + 5
	s.fast = 1.65
	for _, e in ipairs(enemiesNear(model, model:GetPivot().Position, 35)) do
		local es = st(e)
		es.slowUntil = now() + 5
		es.slow = 0.55
	end
	local root = model:FindFirstChild("HumanoidRootPart")
	if root then
		local trail = emitter(root, SPARK, Color3.fromRGB(255, 240, 90), 60, 0.6, 0.4, 2)
		task.delay(5, function()
			trail:Destroy()
		end)
	end
	return true
end

-- ---------------------------------------------------------------- public API
function Abilities.setup(model: Model, operatorId: string?)
	local op = Operators.list[operatorId or ""] and operatorId or Operators.default
	local h = holder(model)
	h:SetAttribute("Operator", op)
	h:SetAttribute("A1Charges", Operators.list[op].abilities[1].charges)
	h:SetAttribute("A2Charges", Operators.list[op].abilities[2].charges)
	status[model] = nil
end

function Abilities.use(model: Model, slot: number, aim: Vector3?): boolean
	if not Abilities.active() or not Combat.isAlive(model) then
		return false
	end
	if slot ~= 1 and slot ~= 2 then
		return false
	end
	local s = st(model)
	if now() < s.stunUntil or now() - s.lastUse < 0.8 then
		return false
	end
	local h = holder(model)
	local op = Operators.list[h:GetAttribute("Operator") or ""]
	if not op then
		return false
	end
	local key = slot == 1 and "A1Charges" or "A2Charges"
	if (h:GetAttribute(key) or 0) <= 0 then
		return false
	end
	local ability = op.abilities[slot]
	local fn = USE[ability.id]
	local target = aim or (model:GetPivot().Position + model:GetPivot().LookVector * 20)
	if fn and fn(model, target) then
		s.lastUse = now()
		h:SetAttribute(key, (h:GetAttribute(key) or 1) - 1)
		return true
	end
	return false
end

function Abilities.clear()
	for _, z in ipairs(zones) do
		removeZone(z)
	end
	zones = {}
	status = {}
	if folder then
		folder:ClearAllChildren()
	end
end

function Abilities.isSlithering(model: Model): boolean
	return now() < st(model).slitherUntil
end

-- ---------------------------------------------------------------- combat hooks
function Abilities.install()
	folder = Instance.new("Folder")
	folder.Name = "AbilityEffects"
	folder.Parent = workspace

	Combat.blockFire = function(model)
		return now() < st(model).stunUntil
	end
	-- bullets that hit an ice wall chip it; shields just stop them
	Combat.onHitPart = function(part: BasePart, dmg: number)
		local hp = part:GetAttribute("IceHP")
		if hp then
			hp -= dmg
			if hp <= 0 then
				part:Destroy()
			else
				part:SetAttribute("IceHP", hp)
				part.Transparency = 0.15 + (1 - hp / 500) * 0.5
			end
		end
	end
	-- invulnerability (Fortress) and Phoenix revival
	Combat.modifyDamage = function(victim: Model, amount: number)
		local s = st(victim)
		if now() < s.invulUntil then
			return 0
		end
		local hum = victim:FindFirstChildOfClass("Humanoid")
		-- Phoenix last stand: a lethal hit puts Infernox in flames for 6 s; a kill in that time revives him
		if hum and amount >= hum.Health and s.phoenixArmed and not s.phoenixUsed then
			s.phoenixUsed = true
			s.downed = true
			local window = 6
			s.invulUntil = now() + window
			victim:SetAttribute("PhoenixArmed", nil)
			victim:SetAttribute("PhoenixEnds", workspace:GetServerTimeNow() + window)
			local attacker = victim:GetAttribute("LastAttacker")
			local root = victim:FindFirstChild("HumanoidRootPart")
			local flames = root and emitter(root, FIRE, Color3.fromRGB(255, 120, 40), 80, 3, 1, 6)
			s.flames = flames
			if Abilities.announce then
				Abilities.announce(victim.Name .. " IS BURNING: 6 SECONDS TO GET A KILL")
			end
			task.delay(window, function()
				if s.downed and hum.Parent and hum.Health > 0 then
					s.downed = false
					s.invulUntil = 0
					victim:SetAttribute("PhoenixEnds", nil)
					if s.flames then
						s.flames:Destroy()
					end
					victim:SetAttribute("Dead", true)
					hum.Health = 0
					local killerModel = nil
					for _, m in ipairs(Abilities.fighters()) do
						if m.Name == attacker then
							killerModel = m
						end
					end
					if Combat.onKill and killerModel then
						Combat.onKill(killerModel, victim, "Phoenix burned out", false)
					end
				end
			end)
			return math.max(0, hum.Health - 1)
		end
		return amount
	end
	Combat.onKillHook = function(killer: Model)
		local s = st(killer)
		if s.downed then
			-- got the kill in time: rise again with half health
			s.downed = false
			s.invulUntil = now() + 1
			killer:SetAttribute("PhoenixEnds", nil)
			if s.flames then
				s.flames:Destroy()
				s.flames = nil
			end
			local hum = killer:FindFirstChildOfClass("Humanoid")
			if hum and hum.Health > 0 then
				hum.Health = hum.MaxHealth * 0.5
			end
			local root = killer:FindFirstChild("HumanoidRootPart")
			if root then
				local burst = emitter(root, FIRE, Color3.fromRGB(255, 200, 80), 200, 4, 0.8, 14)
				task.delay(0.6, function()
					burst:Destroy()
				end)
			end
			if Abilities.announce then
				Abilities.announce(killer.Name .. " RISES FROM THE ASHES")
			end
		end
	end

	-- zones + movement speed
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc < 0.2 then
			return
		end
		local tick = acc
		acc = 0
		local t = now()
		for i = #zones, 1, -1 do
			local z = zones[i]
			if t >= z.ends then
				removeZone(z)
				table.remove(zones, i)
			elseif z.owner then
				for _, e in ipairs(enemiesNear(z.owner, z.pos, z.radius)) do
					if z.kind == "slow" then
						local es = st(e)
						es.slowUntil = t + 0.5
						es.slow = 0.45
					elseif z.kind == "damage" then
						Combat.damage(z.owner, e, 14 * tick, false, "Toxic Bite")
					elseif z.kind == "burn" then
						Combat.damage(z.owner, e, 22 * tick, false, "Flame Burst")
					end
				end
			end
		end
		for _, m in ipairs(Abilities.fighters()) do
			local hum = m:FindFirstChildOfClass("Humanoid")
			if hum and hum.Health > 0 then
				local s = st(m)
				local base = m:GetAttribute("Bot") and 15 or 16
				local speed = base
				if m:GetAttribute("Frozen") or t < s.stunUntil then
					speed = 0
				else
					if t < s.slowUntil then
						speed *= s.slow
					end
					if t < s.fastUntil then
						speed *= s.fast
					end
				end
				hum.WalkSpeed = speed
				hum.JumpPower = speed == 0 and 0 or 50
			end
		end
	end)
end

Abilities.SIDE_COLORS = Config.SIDE_COLORS
return Abilities
