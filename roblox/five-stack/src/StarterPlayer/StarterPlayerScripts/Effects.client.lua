-- Shooting effects (client-side only): muzzle flash + smoke, tracers, impact sparks/dust, bullet holes,
-- ejected shell casings, camera recoil for your own shots, hit markers and a red damage flash.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")

local remotes = ReplicatedStorage:WaitForChild("Remotes")
local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

local fx = Instance.new("Folder")
fx.Name = "LocalEffects"
fx.Parent = workspace -- created by the client, so only this player sees it (never replicated)

local SPARK = "rbxasset://textures/particles/sparkles_main.dds"
local SMOKE = "rbxasset://textures/particles/smoke_main.dds"
local RECOIL = { Sidearm = 1.4, Ripper = 0.8, Vanguard = 1.2, Longshot = 4.5, Breaker = 4.0 } -- degrees per shot
local SOFT = { Grass = true, Sand = true, Fabric = true, Ground = true, Mud = true, WoodPlanks = true, Wood = true }

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	for k, v in pairs(props) do
		p[k] = v
	end
	p.Parent = fx
	return p
end

-- one reusable emitter per effect type; we just move it and Emit()
local function emitterAt(name, texture, color, size, speed, life, light)
	local holder = part({ Name = name, Size = Vector3.new(0.2, 0.2, 0.2), Transparency = 1 })
	local att = Instance.new("Attachment")
	att.Parent = holder
	local e = Instance.new("ParticleEmitter")
	e.Texture = texture
	e.Color = ColorSequence.new(color)
	e.LightEmission = light or 0
	e.Size = NumberSequence.new(size, size * 0.2)
	e.Speed = NumberRange.new(speed * 0.5, speed)
	e.Lifetime = NumberRange.new(life * 0.6, life)
	e.SpreadAngle = Vector2.new(35, 35)
	e.Rate = 0
	e.Acceleration = Vector3.new(0, -30, 0)
	e.Transparency = NumberSequence.new(0, 1)
	e.Parent = att
	return holder, e
end
local sparkHolder, sparks = emitterAt("Sparks", SPARK, Color3.fromRGB(255, 200, 120), 0.35, 22, 0.35, 1)
local dustHolder, dust = emitterAt("Dust", SMOKE, Color3.fromRGB(150, 140, 125), 1.6, 4, 0.8, 0)
dust.Acceleration = Vector3.new(0, 2, 0)
dust.Transparency = NumberSequence.new(0.4, 1)
local smokeHolder, smoke = emitterAt("MuzzleSmoke", SMOKE, Color3.fromRGB(200, 200, 200), 1.1, 3, 0.6, 0)
smoke.Acceleration = Vector3.new(0, 3, 0)
smoke.Transparency = NumberSequence.new(0.55, 1)

local holes = {}
local function bulletHole(pos: Vector3, normal: Vector3)
	local h = part({ Name = "BulletHole", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.05, 0.32, 0.32),
		Color = Color3.fromRGB(20, 18, 16), Material = Enum.Material.SmoothPlastic,
		CFrame = CFrame.lookAt(pos + normal * 0.02, pos + normal * 2) * CFrame.Angles(0, math.pi / 2, 0) })
	table.insert(holes, h)
	if #holes > 80 then
		local old = table.remove(holes, 1)
		old:Destroy()
	end
	task.delay(10, function()
		if h.Parent then
			h:Destroy()
		end
	end)
end

local function muzzleFlash(at: Vector3, dir: Vector3, big: boolean)
	local s = big and 1.6 or 1
	local cf = CFrame.lookAt(at, at + dir)
	local core = part({ Name = "Flash", Size = Vector3.new(0.35 * s, 0.35 * s, 0.9 * s), CFrame = cf * CFrame.new(0, 0, -0.4 * s),
		Color = Color3.fromRGB(255, 220, 140), Material = Enum.Material.Neon })
	local star = part({ Name = "FlashStar", Size = Vector3.new(0.9 * s, 0.12, 0.12), CFrame = cf * CFrame.Angles(0, 0, math.random() * math.pi),
		Color = Color3.fromRGB(255, 190, 90), Material = Enum.Material.Neon })
	local l = Instance.new("PointLight")
	l.Color = Color3.fromRGB(255, 190, 110)
	l.Range = 14
	l.Brightness = 4
	l.Parent = core
	Debris:AddItem(core, 0.05)
	Debris:AddItem(star, 0.04)
	smokeHolder.CFrame = cf
	smoke:Emit(big and 4 or 2)
end

local function tracer(from: Vector3, to: Vector3)
	local d = (to - from).Magnitude
	if d < 2 then
		return
	end
	local len = math.min(d, 18)
	local t = part({ Name = "Tracer", Size = Vector3.new(0.07, 0.07, len), Color = Color3.fromRGB(255, 235, 170), Material = Enum.Material.Neon, Transparency = 0.15 })
	-- the streak travels from the muzzle to the hit point
	local dir = (to - from).Unit
	local steps = math.max(1, math.floor(d / 70))
	task.spawn(function()
		for i = 1, steps do
			local head = from + dir * math.min(d, d * i / steps)
			t.CFrame = CFrame.lookAt(head - dir * len / 2, head)
			RunService.RenderStepped:Wait()
		end
		t:Destroy()
	end)
end

local function shell(from: Vector3, right: Vector3, big: boolean)
	local p = Instance.new("Part")
	p.Name = "Shell"
	p.Size = big and Vector3.new(0.14, 0.14, 0.42) or Vector3.new(0.1, 0.1, 0.28)
	p.Color = big and Color3.fromRGB(180, 40, 30) or Color3.fromRGB(200, 160, 70)
	p.Material = Enum.Material.Metal
	p.CanQuery = false
	p.CanTouch = false
	p.CFrame = CFrame.new(from)
	p.AssemblyLinearVelocity = right * (8 + math.random() * 4) + Vector3.new(0, 7 + math.random() * 3, 0)
	p.AssemblyAngularVelocity = Vector3.new(math.random(-20, 20), math.random(-20, 20), math.random(-20, 20))
	p.Parent = fx
	Debris:AddItem(p, 1.6)
end

-- ---------------------------------------------------------------- recoil (your own shots)
local kick = 0
RunService:BindToRenderStep("FiveStackRecoil", Enum.RenderPriority.Camera.Value + 1, function(dt)
	if kick > 0.001 then
		camera.CFrame = camera.CFrame * CFrame.Angles(math.rad(kick), 0, 0)
		kick = kick * math.exp(-14 * dt)
	end
end)

remotes.Tracer.OnClientEvent:Connect(function(origin: Vector3, hits, _color, weapon, shooter)
	local mine = shooter ~= nil and shooter == player.Character
	local first = hits[1]
	local aim = first and (typeof(first) == "Vector3" and first or first.p) or origin
	local dir = (aim - origin).Magnitude > 0.1 and (aim - origin).Unit or camera.CFrame.LookVector
	local near = (origin - camera.CFrame.Position).Magnitude < 250
	if near then
		muzzleFlash(origin, dir, weapon == "Longshot" or weapon == "Breaker")
		if (origin - camera.CFrame.Position).Magnitude < 70 then
			local right = dir:Cross(Vector3.new(0, 1, 0))
			shell(origin - dir * 1.2 + Vector3.new(0, 0.2, 0), right.Magnitude > 0 and right.Unit or Vector3.new(1, 0, 0), weapon == "Breaker")
		end
	end
	for _, h in ipairs(hits) do
		local pos = typeof(h) == "Vector3" and h or h.p
		tracer(origin, pos)
		if typeof(h) == "table" and h.n then
			if not h.body then
				bulletHole(pos, h.n)
				dustHolder.CFrame = CFrame.lookAt(pos, pos + h.n)
				dust:Emit(SOFT[h.m or ""] and 3 or 1)
			end
			if not SOFT[h.m or ""] or h.body then
				sparkHolder.CFrame = CFrame.lookAt(pos, pos + h.n)
				sparks:Emit(h.body and 4 or 6)
			end
		end
	end
	if mine then
		kick = math.min(kick + (RECOIL[weapon or ""] or 1), 9)
	end
end)

-- ---------------------------------------------------------------- hit marker
local gui = Instance.new("ScreenGui")
gui.Name = "HitFX"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 5
gui.Parent = player:WaitForChild("PlayerGui")

local marker = Instance.new("TextLabel")
marker.AnchorPoint = Vector2.new(0.5, 0.5)
marker.Position = UDim2.fromScale(0.5, 0.5)
marker.Size = UDim2.fromOffset(46, 46)
marker.BackgroundTransparency = 1
marker.Font = Enum.Font.GothamBold
marker.Text = "✕"
marker.TextScaled = true
marker.TextTransparency = 1
marker.TextStrokeTransparency = 1
marker.Parent = gui
local markerToken = 0
remotes.HitMarker.OnClientEvent:Connect(function(headshot, killed)
	markerToken += 1
	local my = markerToken
	marker.TextColor3 = killed and Color3.fromRGB(255, 70, 60) or (headshot and Color3.fromRGB(255, 210, 80) or Color3.new(1, 1, 1))
	marker.Size = killed and UDim2.fromOffset(64, 64) or UDim2.fromOffset(46, 46)
	marker.TextTransparency = 0
	marker.TextStrokeTransparency = 0.5
	task.delay(killed and 0.35 or 0.15, function()
		if my == markerToken then
			marker.TextTransparency = 1
			marker.TextStrokeTransparency = 1
		end
	end)
end)

-- ---------------------------------------------------------------- damage flash (screen edges)
local edges = {}
for i, spec in ipairs({ { UDim2.fromScale(0, 0), UDim2.new(1, 0, 0.22, 0), 90 }, { UDim2.fromScale(0, 0.78), UDim2.new(1, 0, 0.22, 0), -90 },
	{ UDim2.fromScale(0, 0), UDim2.new(0.18, 0, 1, 0), 0 }, { UDim2.fromScale(0.82, 0), UDim2.new(0.18, 0, 1, 0), 180 } }) do
	local f = Instance.new("Frame")
	f.Position = spec[1]
	f.Size = spec[2]
	f.BackgroundColor3 = Color3.fromRGB(200, 20, 20)
	f.BorderSizePixel = 0
	f.BackgroundTransparency = 1
	local g = Instance.new("UIGradient")
	g.Rotation = spec[3]
	g.Transparency = NumberSequence.new(0, 1)
	g.Parent = f
	f.Parent = gui
	edges[i] = f
end
local flash = 0
local lastHealth = nil
local function watch(char)
	local hum = char:WaitForChild("Humanoid", 10)
	if not hum then
		return
	end
	lastHealth = hum.Health
	hum.HealthChanged:Connect(function(h)
		if lastHealth and h < lastHealth - 0.5 then
			flash = math.min(1, flash + (lastHealth - h) / 40 + 0.25)
		end
		lastHealth = h
	end)
end
player.CharacterAdded:Connect(watch)
if player.Character then
	task.spawn(watch, player.Character)
end
RunService.RenderStepped:Connect(function(dt)
	flash = math.max(0, flash - dt * 1.8)
	for _, f in ipairs(edges) do
		f.BackgroundTransparency = 1 - flash * 0.65
	end
end)
