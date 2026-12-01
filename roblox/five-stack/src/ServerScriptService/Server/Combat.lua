-- Server-authoritative hitscan combat shared by players and bots.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Weapons = require(ReplicatedStorage.Shared.Weapons)
local GunModel = require(script.Parent.GunModel)

local Combat = {}
Combat.remotes = nil :: any
Combat.onKill = nil :: any -- function(killerModel, victimModel, weaponName, headshot)
Combat.canShoot = function()
	return true
end
-- hooks filled in by Abilities
Combat.blockFire = function(_model)
	return false
end
Combat.modifyDamage = function(_victim, amount)
	return amount
end
Combat.onHitPart = function(_part, _damage) end
Combat.onKillHook = function(_killer) end
Combat.onShot = function(_model, _pos) end -- bots "hear" gunshots

local lastShot: { [Model]: number } = {}
local spray: { [Model]: number } = {} -- consecutive shots in the current spray

-- accuracy rules: (degrees) first shot is tight, spread blooms while spraying, moving/jumping costs accuracy
local BLOOM = { Sidearm = 0.3, Ripper = 0.1, Vanguard = 0.09, Longshot = 0, Breaker = 0 }
local MOVE_PENALTY = { Sidearm = 1.6, Ripper = 1.2, Vanguard = 2.6, Longshot = 6, Breaker = 0.8 }
local function accuracyPenalty(model: Model, w, count: number): number
	local extra = math.min(count, 12) * (BLOOM[w.name] or 0.15)
	local root = model:FindFirstChild("HumanoidRootPart")
	local hum = model:FindFirstChildOfClass("Humanoid")
	if root then
		local v = root.AssemblyLinearVelocity
		local horizontal = Vector3.new(v.X, 0, v.Z).Magnitude
		if horizontal > 5 then
			extra += (MOVE_PENALTY[w.name] or 2) * math.clamp(horizontal / 16, 0, 1.4)
		end
	end
	if hum then
		local st = hum:GetState()
		if st == Enum.HumanoidStateType.Freefall or st == Enum.HumanoidStateType.Jumping then
			extra += 5 -- shooting mid-air is a gamble
		end
	end
	return extra
end

-- the side ("Attackers"/"Defenders") a character model fights for
function Combat.sideOf(model: Model?): string?
	if not model then
		return nil
	end
	local player = Players:GetPlayerFromCharacter(model)
	if player then
		return player:GetAttribute("Side")
	end
	return model:GetAttribute("Side")
end

function Combat.isAlive(model: Model?): boolean
	if not model or not model.Parent then
		return false
	end
	local hum = model:FindFirstChildOfClass("Humanoid")
	return hum ~= nil and hum.Health > 0
end

-- armour lives on the Player (or the bot model) as an attribute
local function owner(model: Model): Instance
	return Players:GetPlayerFromCharacter(model) or model
end

function Combat.makeTool(name: string): Tool
	local w = Weapons.list[name]
	local tool = Instance.new("Tool")
	tool.Name = name
	tool.CanBeDropped = false
	tool.RequiresHandle = true
	tool:SetAttribute("Weapon", name)
	tool:SetAttribute("Ammo", w.magazine)
	tool:SetAttribute("Reloading", false)
	tool.ToolTip = name
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.28, 0.6, 0.38) -- the pistol grip; the rest of the gun is built around it
	handle.Color = Color3.fromRGB(34, 36, 40)
	handle.Material = Enum.Material.SmoothPlastic
	handle.CanCollide = false
	handle.CanQuery = false
	handle.Massless = true
	handle.CFrame = CFrame.new()
	handle.Parent = tool
	GunModel.build(tool, handle, name)
	tool.GripPos = Vector3.new(0, -0.05, 0)
	tool.GripForward = Vector3.new(0, 0, -1)
	tool.GripUp = Vector3.new(0, 1, 0)
	tool.GripRight = Vector3.new(1, 0, 0)
	return tool
end

-- give a weapon; replaces any weapon in the same slot
function Combat.give(model: Model, name: string)
	local w = Weapons.list[name]
	local player = Players:GetPlayerFromCharacter(model)
	local containers = { model }
	if player then
		table.insert(containers, player:FindFirstChildOfClass("Backpack"))
	end
	for _, c in ipairs(containers) do
		for _, t in ipairs(c:GetChildren()) do
			if t:IsA("Tool") then
				local tw = Weapons.list[t:GetAttribute("Weapon") or ""]
				if tw and tw.slot == w.slot then
					t:Destroy()
				end
			end
		end
	end
	local tool = Combat.makeTool(name)
	-- level reward: the player's unlocked gun glow recolours the neon parts
	local _, glow = Config.rewardsAt(player and player:GetAttribute("Level") or 0)
	if glow then
		for _, d in ipairs(tool:GetDescendants()) do
			if d:IsA("BasePart") and d.Material == Enum.Material.Neon then
				d.Color = glow.color
			end
		end
	end
	if player then
		tool.Parent = player:FindFirstChildOfClass("Backpack")
	else
		tool.Parent = model
	end
	return tool
end

function Combat.equippedTool(model: Model): Tool?
	return model:FindFirstChildOfClass("Tool")
end

local function reload(tool: Tool)
	if tool:GetAttribute("Reloading") then
		return
	end
	local w = Weapons.list[tool:GetAttribute("Weapon")]
	tool:SetAttribute("Reloading", true)
	task.delay(w.reloadTime, function()
		if tool.Parent then
			tool:SetAttribute("Ammo", w.magazine)
			tool:SetAttribute("Reloading", false)
		end
	end)
end
Combat.reload = reload

function Combat.damage(attacker: Model, victim: Model, amount: number, headshot: boolean, weaponName: string)
	local hum = victim:FindFirstChildOfClass("Humanoid")
	if not hum or hum.Health <= 0 then
		return
	end
	victim:SetAttribute("LastAttacker", attacker.Name)
	amount = Combat.modifyDamage(victim, amount)
	if amount <= 0 then
		return
	end
	local o = owner(victim)
	local armor = o:GetAttribute("Armor") or 0
	if armor > 0 then
		local absorbed = math.min(armor, amount * 0.5)
		o:SetAttribute("Armor", armor - absorbed)
		amount -= absorbed
	end
	victim:SetAttribute("LastAttacker", attacker.Name)
	hum:TakeDamage(amount)
	if hum.Health <= 0 and not victim:GetAttribute("Dead") then
		victim:SetAttribute("Dead", true)
		Combat.onKillHook(attacker)
		if Combat.onKill then
			Combat.onKill(attacker, victim, weaponName, headshot)
		end
	end
end

-- Fire the equipped weapon from `model` toward `target` (world point). Returns true if a shot happened.
function Combat.fire(model: Model, target: Vector3, extraSpread: number?): boolean
	if not Combat.isAlive(model) or not Combat.canShoot(model) or Combat.blockFire(model) then
		return false
	end
	local tool = Combat.equippedTool(model)
	if not tool then
		return false
	end
	local w = Weapons.list[tool:GetAttribute("Weapon") or ""]
	if not w then
		return false
	end
	local now = os.clock()
	if now - (lastShot[model] or 0) < (1 / w.fireRate) * 0.9 then
		return false
	end
	if tool:GetAttribute("Reloading") then
		return false
	end
	local ammo = tool:GetAttribute("Ammo") or 0
	if ammo <= 0 then
		reload(tool)
		return false
	end
	-- a pause longer than ~2 shots resets the spray
	if now - (lastShot[model] or 0) > (2.2 / w.fireRate) + 0.12 then
		spray[model] = 0
	end
	local count = spray[model] or 0
	spray[model] = count + 1
	lastShot[model] = now
	Combat.onShot(model, model:GetPivot().Position)
	tool:SetAttribute("Ammo", ammo - 1)

	local head = model:FindFirstChild("Head")
	if not head then
		return false
	end
	local origin = head.Position
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { model }
	local mySide = Combat.sideOf(model)
	local hits = {}
	for _ = 1, w.pellets do
		local dir = (target - origin).Unit
		-- first-shot accuracy for rifles/pistols, then normal spread + bloom
		local base = (count == 0 and w.pellets == 1) and w.spread * 0.35 or w.spread
		local spread = math.rad(base + accuracyPenalty(model, w, count) + (extraSpread or 0))
		local cf = CFrame.lookAt(Vector3.zero, dir)
			* CFrame.Angles((math.random() - 0.5) * spread * 2, (math.random() - 0.5) * spread * 2, 0)
		local result = workspace:Raycast(origin, cf.LookVector * w.range, params)
		local hitPos = result and result.Position or (origin + cf.LookVector * w.range)
		local hitInfo = { p = hitPos, n = result and result.Normal or nil, m = result and result.Material.Name or nil, body = false }
		table.insert(hits, hitInfo)
		if result and result.Instance:GetAttribute("IceHP") then
			Combat.onHitPart(result.Instance, w.damage)
		elseif result then
			local victim = result.Instance:FindFirstAncestorOfClass("Model")
			if victim and victim ~= model and victim:FindFirstChildOfClass("Humanoid") then
				local side = Combat.sideOf(victim)
				if side and side ~= mySide then
					local headshot = result.Instance.Name == "Head"
					local falloff = math.clamp(1 - (result.Distance / w.range) * 0.35, 0.65, 1)
					local dmg = w.damage * falloff * (headshot and w.headMultiplier or 1)
					Combat.damage(model, victim, dmg, headshot, w.name)
					hitInfo.body = true
					local shooter = Players:GetPlayerFromCharacter(model)
					if shooter and Combat.remotes then
						Combat.remotes.HitMarker:FireClient(shooter, headshot, victim:GetAttribute("Dead") == true)
					end
				end
			end
		end
	end
	if Combat.remotes then
		-- effects start at the real muzzle of the gun model
		local muzzle = tool:FindFirstChild("Muzzle")
		local from = muzzle and muzzle.Position or origin
		Combat.remotes.Tracer:FireAllClients(from, hits, Config.SIDE_COLORS[mySide or "Attackers"], w.name, model)
	end
	if (tool:GetAttribute("Ammo") or 0) <= 0 then
		reload(tool)
	end
	return true
end

return Combat
