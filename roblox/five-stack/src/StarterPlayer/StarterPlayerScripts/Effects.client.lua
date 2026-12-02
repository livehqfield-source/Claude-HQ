-- Shooting effects (client-side only): muzzle flash + smoke, tracers, impact sparks/dust, bullet holes,
-- ejected shell casings, camera recoil for your own shots, hit markers and a red damage flash.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")

local remotes = ReplicatedStorage:WaitForChild("Remotes")
local Weapons = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Weapons"))
local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

local fx = Instance.new("Folder")
fx.Name = "LocalEffects"
fx.Parent = workspace -- created by the client, so only this player sees it (never replicated)

local SPARK = "rbxasset://textures/particles/sparkles_main.dds"
local SMOKE = "rbxasset://textures/particles/smoke_main.dds"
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
-- Each gun has a learnable spray pattern: the aim climbs for the first shots, then sways left/right.
-- The camera (and so your aim) really moves; pull down to control it. It settles back when you stop.
-- recoil patterns per gun live in Shared/Weapons.lua (recoil = { up, side, climb, sway, recover, punch, shake })
local DEFAULT_RECOIL = { up = 0.45, side = 0.18, climb = 8, sway = 0.4, recover = 13, punch = 0.4, shake = 0.04 }
local function recoilOf(name: string)
	local w = Weapons.list[name]
	return w and w.recoil or DEFAULT_RECOIL
end
local MAX_CLIMB = 5
-- players found the kick too strong twice: everything visual is scaled down here (patterns stay the same)
local RECOIL_SCALE = 0.7
local aim = { pitch = 0, yaw = 0 } -- where recoil pushes the aim (degrees)
local cur = { pitch = 0, yaw = 0 } -- smoothed, actually applied
local punch, shake, shotIndex, lastShotAt, weaponNow = 0, 0, 0, 0, "M4"
local applied = { pitch = 0, yaw = 0 } -- recoil currently baked into the camera (degrees)

local function onLocalShot(weapon: string)
	local p = recoilOf(weapon)
	weaponNow = weapon
	if os.clock() - lastShotAt > 0.32 then
		shotIndex = 0
	end
	shotIndex += 1
	local climbing = shotIndex <= p.climb
	local k = RECOIL_SCALE
	aim.pitch = math.min(MAX_CLIMB, aim.pitch + (climbing and p.up or p.up * 0.15) * k)
	if climbing then
		aim.yaw += (math.random() - 0.5) * p.side * k -- small jitter while climbing
	else
		-- after the climb the pattern sways: right, right, left, left ... (same every spray, so it can be learnt)
		aim.yaw += math.sin((shotIndex - p.climb) * 0.75) * p.sway * k
	end
	punch = math.min(punch + p.punch * k, 2.5)
	shake = math.max(shake, p.shake * k)
	lastShotAt = os.clock()
end
local shotEvent = player:WaitForChild("FiveStackLocalShot", 30)
if shotEvent then
	shotEvent.Event:Connect(onLocalShot)
end

RunService:BindToRenderStep("FiveStackRecoil", Enum.RenderPriority.Camera.Value + 1, function(dt)
	local p = recoilOf(weaponNow)
	-- recovery: once you stop shooting, the aim drifts back down (and to the centre)
	if os.clock() - lastShotAt > 0.1 then
		local r = p.recover * dt
		aim.pitch = aim.pitch > 0 and math.max(0, aim.pitch - r) or 0
		aim.yaw = aim.yaw > 0 and math.max(0, aim.yaw - r * 0.8) or math.min(0, aim.yaw + r * 0.8)
	end
	-- smooth spring toward the recoil target
	local k = math.min(1, dt * 22)
	cur.pitch += (aim.pitch - cur.pitch) * k
	cur.yaw += (aim.yaw - cur.yaw) * k
	punch *= math.exp(-16 * dt)
	shake *= math.exp(-10 * dt)
	-- Roblox's camera keeps whatever angle we leave it at, so only the CHANGE since last frame is applied
	-- (applying the full offset every frame made the view spin away / dive into the ground).
	local jitter = shake > 0.01 and (math.random() - 0.5) * shake or 0
	local wantPitch = math.clamp(cur.pitch + punch + jitter, -2, MAX_CLIMB + 4)
	local wantYaw = -cur.yaw
	local dPitch, dYaw = wantPitch - applied.pitch, wantYaw - applied.yaw
	applied.pitch, applied.yaw = wantPitch, wantYaw
	if math.abs(dPitch) > 1e-4 or math.abs(dYaw) > 1e-4 then
		local cf = camera.CFrame
		-- yaw around the world's up axis, pitch around the camera's own sideways axis (no roll creeps in)
		local rotated = CFrame.Angles(0, math.rad(dYaw), 0) * (cf - cf.Position) * CFrame.Angles(math.rad(dPitch), 0, 0)
		-- never tip past straight up/down
		if math.abs(rotated.LookVector.Y) < 0.98 then
			camera.CFrame = CFrame.new(cf.Position) * rotated
		end
	end
end)
-- dying / respawning / switching camera: forget what was applied so nothing carries over
local function resetRecoil()
	aim.pitch, aim.yaw, cur.pitch, cur.yaw = 0, 0, 0, 0
	punch, shake = 0, 0
	applied.pitch, applied.yaw = 0, 0
end
player.CharacterAdded:Connect(resetRecoil)
workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(function()
	camera = workspace.CurrentCamera
	resetRecoil()
end)

remotes.Tracer.OnClientEvent:Connect(function(origin: Vector3, hits, _color, weapon, shooter)
	local mine = shooter ~= nil and shooter == player.Character
	local first = hits[1]
	local aim = first and (typeof(first) == "Vector3" and first or first.p) or origin
	local dir = (aim - origin).Magnitude > 0.1 and (aim - origin).Unit or camera.CFrame.LookVector
	local near = (origin - camera.CFrame.Position).Magnitude < 250
	if near then
		muzzleFlash(origin, dir, Weapons.list[weapon] ~= nil and Weapons.list[weapon].heavy == true)
		if (origin - camera.CFrame.Position).Magnitude < 70 then
			local right = dir:Cross(Vector3.new(0, 1, 0))
			shell(origin - dir * 1.2 + Vector3.new(0, 0.2, 0), right.Magnitude > 0 and right.Unit or Vector3.new(1, 0, 0), Weapons.list[weapon] ~= nil and Weapons.list[weapon].heavy == true)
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
	local _ = mine -- your own recoil is applied instantly from FiveStackLocalShot
end)

-- ---------------------------------------------------------------- hit marker
local gui = Instance.new("ScreenGui")
gui.Name = "HitFX"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 5
gui.Parent = player:WaitForChild("PlayerGui")

-- drawn from four short bars (a font glyph like a cross can show as an empty square)
local marker = Instance.new("Frame")
marker.AnchorPoint = Vector2.new(0.5, 0.5)
marker.Position = UDim2.fromScale(0.5, 0.5)
marker.Size = UDim2.fromOffset(46, 46)
marker.BackgroundTransparency = 1
marker.Visible = false
marker.Parent = gui
local markerBars = {}
for _, d in ipairs({ { -1, -1, 45 }, { 1, -1, -45 }, { -1, 1, -45 }, { 1, 1, 45 } }) do
	local bar = Instance.new("Frame")
	bar.AnchorPoint = Vector2.new(0.5, 0.5)
	bar.Position = UDim2.fromScale(0.5 + d[1] * 0.27, 0.5 + d[2] * 0.27)
	bar.Size = UDim2.new(0.34, 0, 0, 3)
	bar.Rotation = d[3]
	bar.BorderSizePixel = 0
	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.new(0, 0, 0)
	stroke.Transparency = 0.5
	stroke.Parent = bar
	bar.Parent = marker
	table.insert(markerBars, bar)
end
local markerToken = 0
remotes.HitMarker.OnClientEvent:Connect(function(headshot, killed)
	markerToken += 1
	local my = markerToken
	local color = killed and Color3.fromRGB(255, 70, 60) or (headshot and Color3.fromRGB(255, 210, 80) or Color3.new(1, 1, 1))
	for _, bar in ipairs(markerBars) do
		bar.BackgroundColor3 = color
	end
	marker.Size = killed and UDim2.fromOffset(64, 64) or UDim2.fromOffset(46, 46)
	marker.Visible = true
	task.delay(killed and 0.35 or 0.15, function()
		if my == markerToken then
			marker.Visible = false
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

-- ---------------------------------------------------------------- dynamic crosshair
-- four lines that open up while spraying, moving or jumping and close when you're steady
local lines = {}
for i = 1, 4 do
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.BorderSizePixel = 0
	f.Size = (i <= 2) and UDim2.fromOffset(2, 9) or UDim2.fromOffset(9, 2)
	f.Visible = false
	local st = Instance.new("UIStroke")
	st.Color = Color3.new(0, 0, 0)
	st.Transparency = 0.5
	st.Parent = f
	f.Parent = gui
	lines[i] = f
end
local gapNow = 6
RunService.RenderStepped:Connect(function(dt)
	local char = player.Character
	local tool = char and char:FindFirstChildOfClass("Tool")
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local show = tool ~= nil and hum ~= nil and hum.Health > 0
	for _, l in ipairs(lines) do
		l.Visible = show
	end
	if not show then
		return
	end
	local weapon = tool:GetAttribute("Weapon") or "M4"
	local target = (Weapons.list[weapon] and Weapons.list[weapon].gap) or 6
	if os.clock() - lastShotAt < 0.3 then
		target += math.min(shotIndex, 12) * 1.6
	end
	if hum.MoveDirection.Magnitude > 0.1 then
		target += 7
	end
	local st = hum:GetState()
	if st == Enum.HumanoidStateType.Freefall or st == Enum.HumanoidStateType.Jumping then
		target += 14
	end
	gapNow += (target - gapNow) * math.min(1, dt * 14)
	local g = gapNow
	lines[1].Position = UDim2.new(0.5, 0, 0.5, -g - 4)
	lines[2].Position = UDim2.new(0.5, 0, 0.5, g + 4)
	lines[3].Position = UDim2.new(0.5, -g - 4, 0.5, 0)
	lines[4].Position = UDim2.new(0.5, g + 4, 0.5, 0)
end)
