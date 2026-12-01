-- The main-menu backdrop: a dark studio stage far from the map with five geared-up soldiers
-- around the glowing core, lit like key art. The menu camera films it (see Menu.client.lua).
local Players = game:GetService("Players")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local Gear = require(script.Parent.Gear)
local Combat = require(script.Parent.Combat)

local Showcase = {}
Showcase.CENTER = Vector3.new(800, 0, 0)

local IDLE = "rbxassetid://507766388" -- Roblox's default R15 idle
local HOLD = "rbxassetid://507768375" -- Roblox's default R15 tool-hold pose

local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do
		p[k] = v
	end
	p.Parent = parent
	return p
end

local function play(hum: Humanoid, id: string)
	local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
	local a = Instance.new("Animation")
	a.AnimationId = id
	local ok, track = pcall(function()
		return animator:LoadAnimation(a)
	end)
	if ok and track then
		track.Looped = true
		track:Play()
	end
end

local function soldier(stage: Model, at: CFrame, side: string, weapon: string, name: string)
	local desc = Instance.new("HumanoidDescription")
	local model = Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R15)
	model.Name = name
	model:PivotTo(at)
	model.HumanoidRootPart.Anchored = true
	local hum = model:FindFirstChildOfClass("Humanoid")
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	model.Parent = stage
	Gear.apply(model, side, name)
	Combat.makeTool(weapon).Parent = model -- Humanoid welds it into the right hand
	play(hum, IDLE)
	play(hum, HOLD)
	return model
end

function Showcase.build()
	local C = Showcase.CENTER
	local stage = Instance.new("Model")
	stage.Name = "MenuStage"
	stage.Parent = workspace

	-- dark studio box so the outdoor sunlight doesn't wash the scene out
	part(stage, { Name = "Floor", Size = Vector3.new(90, 1, 70), Position = C + Vector3.new(0, -0.5, 0), Color = Color3.fromRGB(22, 24, 28), Material = Enum.Material.Slate, Reflectance = 0.05 })
	part(stage, { Name = "Ceiling", Size = Vector3.new(90, 1, 70), Position = C + Vector3.new(0, 40, 0), Color = Color3.fromRGB(8, 9, 11), Material = Enum.Material.Metal })
	part(stage, { Name = "Back", Size = Vector3.new(90, 40, 1), Position = C + Vector3.new(0, 20, -30), Color = Color3.fromRGB(16, 18, 22), Material = Enum.Material.Metal })
	part(stage, { Name = "Front", Size = Vector3.new(90, 40, 1), Position = C + Vector3.new(0, 20, 35), Color = Color3.fromRGB(10, 11, 13), Material = Enum.Material.Metal })
	part(stage, { Name = "Left", Size = Vector3.new(1, 40, 70), Position = C + Vector3.new(-45, 20, 0), Color = Color3.fromRGB(12, 13, 16), Material = Enum.Material.Metal })
	part(stage, { Name = "Right", Size = Vector3.new(1, 40, 70), Position = C + Vector3.new(45, 20, 0), Color = Color3.fromRGB(12, 13, 16), Material = Enum.Material.Metal })

	-- back wall: panels with neon strips
	for i = -6, 6 do
		local x = i * 6
		part(stage, { Name = "Panel", Size = Vector3.new(5.6, 26, 0.6), Position = C + Vector3.new(x, 13, -29.2), Color = Color3.fromRGB(26, 29, 34), Material = Enum.Material.DiamondPlate })
		if i % 2 == 0 then
			local col = (i == 0) and Config.SIDE_COLORS.Attackers or Config.SIDE_COLORS.Defenders
			part(stage, { Name = "Strip", Size = Vector3.new(0.25, 22, 0.25), Position = C + Vector3.new(x + 2.9, 12, -28.8), Color = col, Material = Enum.Material.Neon })
		end
	end
	part(stage, { Name = "Horizon", Size = Vector3.new(88, 0.3, 0.3), Position = C + Vector3.new(0, 26.5, -28.8), Color = Config.SIDE_COLORS.Defenders, Material = Enum.Material.Neon })

	-- the core on a pedestal behind the squad (backlight)
	part(stage, { Name = "Pedestal", Shape = Enum.PartType.Cylinder, Size = Vector3.new(1.2, 6, 6), CFrame = CFrame.new(C + Vector3.new(0, 0.6, -14)) * CFrame.Angles(0, 0, math.pi / 2), Color = Color3.fromRGB(30, 32, 36), Material = Enum.Material.Metal })
	local core = part(stage, { Name = "Core", Shape = Enum.PartType.Cylinder, Size = Vector3.new(4, 2.6, 2.6), CFrame = CFrame.new(C + Vector3.new(0, 3.2, -14)) * CFrame.Angles(0, 0, math.pi / 2), Color = Config.SIDE_COLORS.Attackers, Material = Enum.Material.Neon })
	local glow = Instance.new("PointLight")
	glow.Color = Config.SIDE_COLORS.Attackers
	glow.Range = 40
	glow.Brightness = 6
	glow.Shadows = true
	glow.Parent = core
	local sparks = Instance.new("ParticleEmitter")
	sparks.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	sparks.Color = ColorSequence.new(Color3.fromRGB(255, 180, 100))
	sparks.LightEmission = 1
	sparks.Rate = 18
	sparks.Lifetime = NumberRange.new(1.5, 3)
	sparks.Speed = NumberRange.new(1, 3)
	sparks.SpreadAngle = Vector2.new(180, 180)
	sparks.Size = NumberSequence.new(0.25, 0)
	sparks.Parent = core

	-- low smoke across the floor
	local smokeSrc = part(stage, { Name = "Smoke", Size = Vector3.new(70, 1, 30), Position = C + Vector3.new(0, 0.5, -6), Transparency = 1, CanCollide = false })
	local smoke = Instance.new("ParticleEmitter")
	smoke.Texture = "rbxasset://textures/particles/smoke_main.dds"
	smoke.Color = ColorSequence.new(Color3.fromRGB(120, 140, 160))
	smoke.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.3, 0.82), NumberSequenceKeypoint.new(1, 1) })
	smoke.Size = NumberSequence.new(10, 16)
	smoke.Rate = 6
	smoke.Lifetime = NumberRange.new(8, 12)
	smoke.Speed = NumberRange.new(0.3, 1)
	smoke.Rotation = NumberRange.new(0, 360)
	smoke.RotSpeed = NumberRange.new(-8, 8)
	smoke.Parent = smokeSrc

	-- lights: cool key from the front-left, warm fill from the right, cyan rims from behind
	local function spot(pos: Vector3, target: Vector3, color: Color3, brightness: number, angle: number)
		local holder = part(stage, { Name = "Light", Size = Vector3.new(1, 1, 1), CFrame = CFrame.lookAt(pos, target), Transparency = 1, CanCollide = false })
		local s = Instance.new("SpotLight")
		s.Face = Enum.NormalId.Front
		s.Color = color
		s.Brightness = brightness
		s.Range = 60
		s.Angle = angle
		s.Shadows = true
		s.Parent = holder
	end
	spot(C + Vector3.new(-18, 22, 22), C + Vector3.new(0, 3, -4), Color3.fromRGB(200, 225, 255), 3, 50)
	spot(C + Vector3.new(20, 14, 18), C + Vector3.new(0, 3, -4), Color3.fromRGB(255, 190, 140), 1.6, 55)
	spot(C + Vector3.new(-16, 18, -24), C + Vector3.new(-4, 3, -2), Config.SIDE_COLORS.Defenders, 5, 45)
	spot(C + Vector3.new(16, 18, -24), C + Vector3.new(4, 3, -2), Config.SIDE_COLORS.Defenders, 5, 45)

	-- the squad in a V, facing the camera (+Z)
	local face = CFrame.Angles(0, 0, 0)
	local squad = {
		{ Vector3.new(0, 3, -2), "Attackers", "Vanguard", "Infernox", 0 },
		{ Vector3.new(-5.5, 3, -5.5), "Defenders", "Ripper", "Frostfang", 0.25 },
		{ Vector3.new(5.5, 3, -5.5), "Defenders", "Breaker", "Ironclad", -0.25 },
		{ Vector3.new(-10.5, 3, -9), "Defenders", "Longshot", "Venomcoil", 0.4 },
		{ Vector3.new(10.5, 3, -9), "Defenders", "Sidearm", "Velocity", -0.4 },
	}
	for _, s in ipairs(squad) do
		soldier(stage, CFrame.new(C + s[1]) * face * CFrame.Angles(0, math.pi + s[5], 0), s[2], s[3], s[4])
	end

	-- camera marks for the client
	local cam = part(stage, { Name = "CameraMark", Size = Vector3.new(1, 1, 1), CFrame = CFrame.lookAt(C + Vector3.new(3, 5.5, 19), C + Vector3.new(-1, 3.6, -4)), Transparency = 1, CanCollide = false, CanQuery = false })
	cam:SetAttribute("Menu", true)
	return stage
end

return Showcase
