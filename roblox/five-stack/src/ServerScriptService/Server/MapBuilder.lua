-- FIVE STACK map "Foundry": an old harbour foundry yard at sunset. Same competitive layout as v0.1
-- (A long, Mid, B long from the attacker garage in the west to sites A/B; defenders spawn east),
-- dressed with real-looking buildings, containers, props, lamps and a skyline.
local Lighting = game:GetService("Lighting")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local MapBuilder = {}

local ASPHALT = Color3.fromRGB(52, 53, 56)
local CONCRETE = Color3.fromRGB(150, 146, 138)
local CONCRETE_DARK = Color3.fromRGB(104, 101, 96)
local BRICK = Color3.fromRGB(122, 72, 56)
local METAL = Color3.fromRGB(78, 82, 88)
local GLASS = Color3.fromRGB(30, 38, 46)
local YELLOW = Color3.fromRGB(230, 185, 40)
local WARM = Color3.fromRGB(255, 196, 130)

local map: Model
local lights = 0

local function part(name, size, cf, color, material, props)
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.Size = size
	p.CFrame = typeof(cf) == "CFrame" and cf or CFrame.new(cf)
	p.Color = color or CONCRETE
	p.Material = material or Enum.Material.Concrete
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if props then
		for k, v in pairs(props) do
			p[k] = v
		end
	end
	p.Parent = map
	return p
end

local function deco(name, size, cf, color, material, props)
	local p = part(name, size, cf, color, material, props)
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	return p
end

local function cyl(name, length, diameter, cf, color, material, collide)
	local p = (collide and part or deco)(name, Vector3.new(length, diameter, diameter), cf, color, material)
	p.Shape = Enum.PartType.Cylinder
	return p
end

local function spot(parent, color, brightness, range, angle, shadows)
	local s = Instance.new("SpotLight")
	s.Face = Enum.NormalId.Bottom
	s.Color = color
	s.Brightness = brightness
	s.Range = range
	s.Angle = angle
	s.Shadows = shadows and lights < 14 or false
	if s.Shadows then
		lights += 1
	end
	s.Parent = parent
	return s
end

-- ---------------------------------------------------------------- architecture
-- a building/wall block from (x1,z1) to (x2,z2) with facade details on both long faces
local function building(x1, z1, x2, z2, h, style)
	local sx, sz = math.abs(x2 - x1), math.abs(z2 - z1)
	local c = Vector3.new((x1 + x2) / 2, 0, (z1 + z2) / 2)
	local brick = style == "brick"
	local body = part("Building", Vector3.new(sx, h, sz), c + Vector3.new(0, h / 2, 0),
		brick and BRICK or CONCRETE, brick and Enum.Material.Brick or Enum.Material.Concrete)
	-- plinth + parapet
	deco("Plinth", Vector3.new(sx + 0.6, 1.6, sz + 0.6), c + Vector3.new(0, 0.8, 0), CONCRETE_DARK, Enum.Material.Concrete)
	deco("Parapet", Vector3.new(sx + 0.8, 0.8, sz + 0.8), c + Vector3.new(0, h + 0.4, 0), CONCRETE_DARK, Enum.Material.Concrete)
	if not brick and h > 12 then
		deco("Cladding", Vector3.new(sx + 0.2, h * 0.38, sz + 0.2), c + Vector3.new(0, h * 0.78, 0), METAL, Enum.Material.CorrodedMetal)
	end
	-- long axis + the two faces
	local alongX = sx >= sz
	local len = alongX and sx or sz
	local half = (alongX and sz or sx) / 2
	local floors = h >= 16 and 2 or (h >= 10 and 1 or 0)
	for side = -1, 1, 2 do
		local n = alongX and Vector3.new(0, 0, side) or Vector3.new(side, 0, 0)
		local t = alongX and Vector3.new(1, 0, 0) or Vector3.new(0, 0, 1)
		local face = c + n * (half + 0.05)
		local count = math.floor(len / 6)
		for i = 1, count do
			local off = (i - (count + 1) / 2) * (len / count)
			for f = 1, floors do
				local y = 4 + (f - 1) * 7 + (h >= 16 and 1.5 or 0)
				local pos = face + t * off + Vector3.new(0, y, 0)
				local cf = CFrame.lookAt(pos, pos + n)
				deco("WindowFrame", Vector3.new(3.4, 3.2, 0.25), cf, CONCRETE_DARK, Enum.Material.Concrete)
				local lit = ((i * 7 + f * 3 + side) % 5 == 0)
				deco("Window", Vector3.new(3, 2.8, 0.3), cf * CFrame.new(0, 0, 0.02), lit and WARM or GLASS,
					lit and Enum.Material.Neon or Enum.Material.Glass, { Reflectance = lit and 0 or 0.25, Transparency = lit and 0.35 or 0 })
				deco("Sill", Vector3.new(3.6, 0.25, 0.5), cf * CFrame.new(0, -1.7, -0.1), CONCRETE_DARK, Enum.Material.Concrete)
			end
			-- wall lamp on every third bay
			if i % 3 == 2 then
				local lp = face + t * off + Vector3.new(0, 7.5, 0) + n * 0.4
				local lamp = deco("WallLamp", Vector3.new(1.2, 0.5, 0.9), CFrame.lookAt(lp, lp + n), Color3.fromRGB(40, 40, 42), Enum.Material.Metal)
				deco("LampGlow", Vector3.new(0.9, 0.12, 0.6), lamp.CFrame * CFrame.new(0, -0.3, 0), WARM, Enum.Material.Neon)
				spot(lamp, WARM, 1.4, 22, 75, i % 6 == 2)
			end
			-- drainpipe now and then
			if i % 4 == 0 then
				local pp = face + t * (off + 2.8) + n * 0.35
				cyl("Drainpipe", h, 0.45, CFrame.new(pp + Vector3.new(0, h / 2, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(70, 72, 74), Enum.Material.Metal)
			end
		end
		-- a door on each face
		if len > 14 then
			local dp = face + t * (len * 0.3) + Vector3.new(0, 3.2, 0)
			local dcf = CFrame.lookAt(dp, dp + n)
			deco("DoorFrame", Vector3.new(4.4, 6.6, 0.35), dcf, CONCRETE_DARK, Enum.Material.Concrete)
			deco("Door", Vector3.new(3.6, 6, 0.4), dcf * CFrame.new(0, -0.2, 0.02), Color3.fromRGB(46, 58, 66), Enum.Material.DiamondPlate)
			deco("DoorSign", Vector3.new(1.4, 0.5, 0.1), dcf * CFrame.new(0, 3.8, 0.1), Color3.fromRGB(60, 200, 110), Enum.Material.Neon)
		end
	end
	-- rooftop clutter
	if h >= 10 then
		local top = c + Vector3.new(0, h, 0)
		for k = 1, math.max(1, math.floor(len / 14)) do
			local off = (k - 0.5) / math.max(1, math.floor(len / 14)) * len - len / 2
			local p = top + (alongX and Vector3.new(off, 1.2, 0) or Vector3.new(0, 1.2, off))
			deco("ACUnit", Vector3.new(3, 2.2, 2.4), p, Color3.fromRGB(170, 172, 168), Enum.Material.Metal)
			deco("ACFan", Vector3.new(2, 0.1, 2), p + Vector3.new(0, 1.15, 0), Color3.fromRGB(40, 40, 40), Enum.Material.DiamondPlate)
		end
	end
	return body
end

-- a free-standing concrete wall with pillars (height h)
local function wall(x1, z1, x2, z2, h, thick)
	h = h or 14
	thick = thick or 2.4
	local sx, sz = math.max(math.abs(x2 - x1), thick), math.max(math.abs(z2 - z1), thick)
	local c = Vector3.new((x1 + x2) / 2, h / 2, (z1 + z2) / 2)
	local w = part("Wall", Vector3.new(sx, h, sz), c, CONCRETE, Enum.Material.Concrete)
	deco("WallCap", Vector3.new(sx + 0.5, 0.6, sz + 0.5), c + Vector3.new(0, h / 2 + 0.3, 0), CONCRETE_DARK, Enum.Material.Concrete)
	local alongX = sx >= sz
	local len = alongX and sx or sz
	local n = math.floor(len / 10)
	for i = 0, n do
		local off = -len / 2 + i * (len / math.max(n, 1))
		local p = c + (alongX and Vector3.new(off, 0, 0) or Vector3.new(0, 0, off))
		deco("Pillar", Vector3.new(alongX and 1.4 or thick + 1, h + 0.4, alongX and thick + 1 or 1.4), p, CONCRETE_DARK, Enum.Material.Concrete)
	end
	-- stain band along the bottom
	deco("Grime", Vector3.new(sx + 0.1, 2.2, sz + 0.1), Vector3.new(c.X, 1.1, c.Z), Color3.fromRGB(88, 84, 78), Enum.Material.Concrete)
	return w
end

-- ---------------------------------------------------------------- props
local CONTAINER_COLORS = { Color3.fromRGB(150, 50, 40), Color3.fromRGB(40, 80, 130), Color3.fromRGB(40, 110, 80), Color3.fromRGB(200, 120, 40), Color3.fromRGB(110, 110, 118) }

local function container(pos: Vector3, yaw: number, color: Color3, stackY: number?)
	local L, H, W = 20, 8.5, 8
	local base = CFrame.new(pos + Vector3.new(0, (stackY or 0) + H / 2, 0)) * CFrame.Angles(0, yaw, 0)
	part("Container", Vector3.new(L, H, W), base, color, Enum.Material.CorrodedMetal)
	for i = -11, 11 do
		local x = i * (L / 24)
		for s = -1, 1, 2 do
			deco("Rib", Vector3.new(0.35, H - 0.6, 0.25), base * CFrame.new(x, 0, s * (W / 2 + 0.1)), color:Lerp(Color3.new(0, 0, 0), 0.18), Enum.Material.CorrodedMetal)
		end
	end
	deco("Rim", Vector3.new(L + 0.2, 0.35, W + 0.2), base * CFrame.new(0, H / 2 - 0.15, 0), color:Lerp(Color3.new(0, 0, 0), 0.3), Enum.Material.Metal)
	deco("RimLow", Vector3.new(L + 0.2, 0.35, W + 0.2), base * CFrame.new(0, -H / 2 + 0.15, 0), color:Lerp(Color3.new(0, 0, 0), 0.3), Enum.Material.Metal)
	for s = -1, 1, 2 do
		deco("DoorBar", Vector3.new(0.12, H - 0.8, 0.15), base * CFrame.new(L / 2 + 0.1, 0, s * 1.2), Color3.fromRGB(60, 60, 62), Enum.Material.Metal)
	end
end

local function crate(pos: Vector3, s: number, yaw: number?)
	local cf = CFrame.new(pos + Vector3.new(0, s / 2, 0)) * CFrame.Angles(0, yaw or 0, 0)
	part("Crate", Vector3.new(s, s, s), cf, Color3.fromRGB(128, 98, 64), Enum.Material.WoodPlanks)
	local e = Color3.fromRGB(70, 60, 50)
	for _, v in ipairs({ Vector3.new(1, 1, 0), Vector3.new(1, -1, 0), Vector3.new(-1, 1, 0), Vector3.new(-1, -1, 0) }) do
		deco("Edge", Vector3.new(0.3, 0.3, s + 0.05), cf * CFrame.new(v.X * s / 2, v.Y * s / 2, 0), e, Enum.Material.Metal)
		deco("Edge", Vector3.new(s + 0.05, 0.3, 0.3), cf * CFrame.new(0, v.Y * s / 2, v.X * s / 2), e, Enum.Material.Metal)
	end
end

local function barrel(pos: Vector3, color: Color3?)
	local cf = CFrame.new(pos + Vector3.new(0, 1.9, 0)) * CFrame.Angles(0, 0, math.pi / 2)
	local b = cyl("Barrel", 3.8, 2.6, cf, color or Color3.fromRGB(40, 90, 140), Enum.Material.Metal, true)
	b.CanCollide = true
	b.CanQuery = true
	for _, y in ipairs({ -1.1, 1.1 }) do
		cyl("Ring", 0.2, 2.75, cf * CFrame.new(y, 0, 0), Color3.fromRGB(40, 40, 42), Enum.Material.Metal)
	end
end

local function barrels(pos: Vector3, colors)
	local offs = { Vector3.new(0, 0, 0), Vector3.new(2.8, 0, 0.6), Vector3.new(1.2, 0, 2.6) }
	for i, o in ipairs(offs) do
		barrel(pos + o, colors and colors[i])
	end
end

local function pallets(pos: Vector3, layers: number)
	for i = 0, layers - 1 do
		local cf = CFrame.new(pos + Vector3.new(0, 0.35 + i * 0.75, 0)) * CFrame.Angles(0, i * 0.1, 0)
		part("Pallet", Vector3.new(5, 0.7, 4), cf, Color3.fromRGB(150, 120, 80), Enum.Material.WoodPlanks)
	end
	part("Load", Vector3.new(4.6, 3, 3.6), CFrame.new(pos + Vector3.new(0, layers * 0.75 + 1.5, 0)), Color3.fromRGB(200, 195, 180), Enum.Material.Fabric)
end

local function sandbags(pos: Vector3, yaw: number, len: number)
	for row = 0, 2 do
		for i = 0, math.floor(len / 2.4) - 1 do
			local x = -len / 2 + 1.2 + i * 2.4 + (row % 2) * 1.2
			if x < len / 2 then
				part("Sandbag", Vector3.new(2.3, 1, 1.4), CFrame.new(pos) * CFrame.Angles(0, yaw, 0) * CFrame.new(x, 0.5 + row * 0.95, 0),
					Color3.fromRGB(150, 135, 100), Enum.Material.Fabric)
			end
		end
	end
end

local function barrier(pos: Vector3, yaw: number)
	local cf = CFrame.new(pos) * CFrame.Angles(0, yaw, 0)
	part("Barrier", Vector3.new(8, 1.4, 2.2), cf * CFrame.new(0, 0.7, 0), Color3.fromRGB(190, 188, 182), Enum.Material.Concrete)
	part("BarrierTop", Vector3.new(8, 1.8, 1.0), cf * CFrame.new(0, 2.3, 0), Color3.fromRGB(190, 188, 182), Enum.Material.Concrete)
	deco("Stripe", Vector3.new(8.05, 0.4, 2.25), cf * CFrame.new(0, 1.2, 0), Color3.fromRGB(200, 50, 40), Enum.Material.SmoothPlastic)
end

local function lampPost(pos: Vector3, yaw: number)
	cyl("Pole", 14, 0.5, CFrame.new(pos + Vector3.new(0, 7, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(56, 58, 60), Enum.Material.Metal)
	local arm = deco("Arm", Vector3.new(0.35, 0.35, 4), CFrame.new(pos + Vector3.new(0, 13.8, 0)) * CFrame.Angles(0, yaw, 0) * CFrame.new(0, 0, -1.8), Color3.fromRGB(56, 58, 60), Enum.Material.Metal)
	local head = deco("LampHead", Vector3.new(1.4, 0.5, 2), arm.CFrame * CFrame.new(0, -0.2, -2), Color3.fromRGB(40, 40, 42), Enum.Material.Metal)
	deco("LampGlow", Vector3.new(1.1, 0.12, 1.6), head.CFrame * CFrame.new(0, -0.3, 0), WARM, Enum.Material.Neon)
	spot(head, WARM, 2.2, 34, 85, true)
end

local function manhole(pos: Vector3)
	cyl("Manhole", 0.08, 3, CFrame.new(pos + Vector3.new(0, 0.04, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(40, 40, 40), Enum.Material.DiamondPlate)
end

local function puddle(pos: Vector3, s: number)
	local p = cyl("Puddle", 0.04, s, CFrame.new(pos + Vector3.new(0, 0.03, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(30, 34, 40), Enum.Material.Glass)
	p.Reflectance = 0.35
end

local function paintText(pos: Vector3, size: number, txt: string, color: Color3, yaw: number?)
	local p = deco("Paint", Vector3.new(size, 0.05, size), CFrame.new(Vector3.new(pos.X, 0.24, pos.Z)) * CFrame.Angles(0, yaw or 0, 0), Color3.new(0, 0, 0), Enum.Material.SmoothPlastic, { Transparency = 1 })
	local g = Instance.new("SurfaceGui")
	g.Face = Enum.NormalId.Top
	g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	g.PixelsPerStud = 20
	g.LightInfluence = 1
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = txt
	t.TextScaled = true
	t.Font = Enum.Font.GothamBlack
	t.TextColor3 = color
	t.TextTransparency = 0.25
	t.Parent = g
	g.Parent = p
end

local function sign(pos: Vector3, facing: Vector3, txt: string, color: Color3)
	local cf = CFrame.lookAt(pos, pos + facing)
	local board = deco("Sign", Vector3.new(7, 3, 0.3), cf, Color3.fromRGB(26, 28, 32), Enum.Material.Metal)
	local g = Instance.new("SurfaceGui")
	g.Face = Enum.NormalId.Back
	g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	g.PixelsPerStud = 30
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = txt
	t.TextScaled = true
	t.Font = Enum.Font.GothamBlack
	t.TextColor3 = color
	t.Parent = g
	g.Parent = board
	local l = Instance.new("SurfaceLight")
	l.Face = Enum.NormalId.Back
	l.Color = color
	l.Brightness = 1
	l.Range = 10
	l.Parent = board
end

-- hatched site border painted on the ground
local function siteBorder(center: Vector3, sx: number, sz: number)
	for _, e in ipairs({ { 0, -sz / 2, sx, 0.6 }, { 0, sz / 2, sx, 0.6 }, { -sx / 2, 0, 0.6, sz }, { sx / 2, 0, 0.6, sz } }) do
		deco("SiteLine", Vector3.new(e[3], 0.06, e[4]), Vector3.new(center.X + e[1], 0.24, center.Z + e[2]), YELLOW, Enum.Material.Neon, { Transparency = 0.15 })
	end
end

-- ---------------------------------------------------------------- skyline beyond the walls
local function skyline()
	local rng = Random.new(7)
	local function tower(x, z, w, d, h)
		deco("Tower", Vector3.new(w, h, d), Vector3.new(x, h / 2, z), Color3.fromRGB(46, 48, 56), Enum.Material.Concrete)
		for i = 1, math.floor(h / 6) do
			if rng:NextNumber() < 0.55 then
				local wy = i * 6 - 2
				deco("LitWindows", Vector3.new(w * rng:NextNumber(0.3, 0.8), 1.2, 0.3), Vector3.new(x + rng:NextNumber(-w / 4, w / 4), wy, z - d / 2 - 0.1),
					WARM, Enum.Material.Neon, { Transparency = 0.25 })
				deco("LitWindowsB", Vector3.new(w * rng:NextNumber(0.3, 0.8), 1.2, 0.3), Vector3.new(x + rng:NextNumber(-w / 4, w / 4), wy, z + d / 2 + 0.1),
					WARM, Enum.Material.Neon, { Transparency = 0.25 })
			end
		end
		if rng:NextNumber() < 0.4 then
			deco("Beacon", Vector3.new(0.8, 0.8, 0.8), Vector3.new(x, h + 1, z), Color3.fromRGB(255, 50, 40), Enum.Material.Neon)
		end
	end
	for x = -230, 230, 26 do
		tower(x + rng:NextNumber(-6, 6), -150 - rng:NextNumber(0, 40), rng:NextNumber(14, 24), 14, rng:NextNumber(30, 90))
		tower(x + rng:NextNumber(-6, 6), 150 + rng:NextNumber(0, 40), rng:NextNumber(14, 24), 14, rng:NextNumber(30, 90))
	end
	-- harbour gantry cranes in the east
	for _, z in ipairs({ -60, 40 }) do
		local x = 190
		for _, dz in ipairs({ -10, 10 }) do
			deco("CraneLeg", Vector3.new(2, 60, 2), Vector3.new(x - 12, 30, z + dz), Color3.fromRGB(200, 120, 40), Enum.Material.Metal)
			deco("CraneLeg", Vector3.new(2, 60, 2), Vector3.new(x + 12, 30, z + dz), Color3.fromRGB(200, 120, 40), Enum.Material.Metal)
		end
		deco("CraneBoom", Vector3.new(90, 4, 4), Vector3.new(x - 20, 62, z), Color3.fromRGB(200, 120, 40), Enum.Material.Metal)
		deco("CraneCab", Vector3.new(8, 6, 8), Vector3.new(x, 58, z), Color3.fromRGB(220, 220, 215), Enum.Material.Metal)
		deco("CraneLight", Vector3.new(1, 1, 1), Vector3.new(x - 64, 64, z), Color3.fromRGB(255, 50, 40), Enum.Material.Neon)
	end
end

-- ---------------------------------------------------------------- the map
function MapBuilder.build()
	local old = workspace:FindFirstChild("Foundry")
	if old then
		old:Destroy()
	end
	map = Instance.new("Model")
	map.Name = "Foundry"
	lights = 0

	-- ground: asphalt yard, concrete slabs at the sites and spawns
	part("Ground", Vector3.new(520, 2, 420), Vector3.new(0, -1, 0), ASPHALT, Enum.Material.Asphalt)
	part("SlabA", Vector3.new(46, 0.2, 50), Vector3.new(64, 0.1, -60), Color3.fromRGB(128, 124, 118), Enum.Material.Concrete)
	part("SlabB", Vector3.new(46, 0.2, 50), Vector3.new(64, 0.1, 60), Color3.fromRGB(128, 124, 118), Enum.Material.Concrete)
	part("SlabAtk", Vector3.new(30, 0.2, 80), Vector3.new(-112, 0.1, 0), Color3.fromRGB(116, 112, 106), Enum.Material.Concrete)
	part("SlabDef", Vector3.new(28, 0.2, 80), Vector3.new(115, 0.1, 0), Color3.fromRGB(116, 112, 106), Enum.Material.Concrete)
	-- road markings
	for _, z in ipairs({ -56, 0, 56 }) do
		for x = -100, 24, 8 do
			deco("Dash", Vector3.new(4, 0.05, 0.5), Vector3.new(x, 0.03, z), Color3.fromRGB(210, 200, 170), Enum.Material.SmoothPlastic)
		end
	end
	for _, p in ipairs({ Vector3.new(-60, 0, -50), Vector3.new(-5, 0, 4), Vector3.new(-60, 0, 62), Vector3.new(20, 0, -70), Vector3.new(85, 0, 0) }) do
		manhole(p)
	end
	for _, p in ipairs({ { Vector3.new(-48, 0, -64), 7 }, { Vector3.new(4, 0, -4), 9 }, { Vector3.new(-30, 0, 60), 6 }, { Vector3.new(58, 0, -6), 5 }, { Vector3.new(-90, 0, 18), 6 } }) do
		puddle(p[1], p[2])
	end

	-- perimeter wall
	wall(-130, -85, 130, -85, 20, 3)
	wall(-130, 85, 130, 85, 20, 3)
	wall(-130, -85, -130, 85, 20, 3)
	wall(130, -85, 130, 85, 20, 3)

	-- lane-dividing buildings (gaps at x -30..-18 are the connectors)
	building(-70, -30, -30, -22, 18, "brick")
	building(-18, -30, 32, -22, 22, "concrete")
	building(-70, 22, -30, 30, 18, "concrete")
	building(-18, 22, 32, 30, 22, "brick")
	-- site back walls (entrances at z -52..-36 and 36..52)
	building(30, -85, 38, -52, 24, "concrete")
	wall(32, -36, 32, -22, 14, 3)
	wall(32, 22, 32, 36, 14, 3)
	building(30, 52, 38, 85, 24, "brick")
	-- mid courtyard walls (door z -8..8)
	wall(78, -22, 78, -8, 12, 3)
	wall(78, 8, 78, 22, 12, 3)
	-- defender spawn wall with two doors
	building(98, -85, 104, -30, 16, "concrete")
	wall(100, -14, 100, 14, 14, 4)
	building(98, 30, 104, 85, 16, "concrete")

	-- attacker garage canopy + defender garage canopy
	for _, g in ipairs({ { x = -112, col = Config.SIDE_COLORS.Attackers }, { x = 115, col = Config.SIDE_COLORS.Defenders } }) do
		for _, z in ipairs({ -34, -12, 12, 34 }) do
			for _, dx in ipairs({ -12, 12 }) do
				cyl("CanopyPost", 12, 1, CFrame.new(g.x + dx, 6, z) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(70, 72, 76), Enum.Material.Metal, true)
			end
		end
		local roof = deco("Canopy", Vector3.new(28, 0.8, 76), Vector3.new(g.x, 12.4, 0), Color3.fromRGB(64, 66, 70), Enum.Material.CorrodedMetal)
		deco("CanopyStripe", Vector3.new(28.2, 0.5, 0.5), Vector3.new(g.x, 11.9, -38), g.col, Enum.Material.Neon)
		deco("CanopyStripe", Vector3.new(28.2, 0.5, 0.5), Vector3.new(g.x, 11.9, 38), g.col, Enum.Material.Neon)
		for _, z in ipairs({ -24, 0, 24 }) do
			local fixture = deco("CanopyLight", Vector3.new(6, 0.3, 1), Vector3.new(g.x, 11.9, z), g.col, Enum.Material.Neon)
			spot(fixture, g.col, 1.2, 18, 100, false)
		end
		roof.CastShadow = true
	end

	-- cover in the lanes
	container(Vector3.new(-42, 0, -56), 0, CONTAINER_COLORS[1])
	container(Vector3.new(-42, 0, -56), 0, CONTAINER_COLORS[2], 8.5)
	container(Vector3.new(-6, 0, -64), math.pi / 2, CONTAINER_COLORS[3])
	crate(Vector3.new(12, 0, -46), 6) crate(Vector3.new(12, 6, -46), 4.5, 0.3)
	barrels(Vector3.new(-22, 0, -74), { Color3.fromRGB(40, 90, 140), Color3.fromRGB(150, 50, 40), Color3.fromRGB(40, 90, 140) })
	barrier(Vector3.new(-80, 0, -48), 0.2)

	container(Vector3.new(-42, 0, 56), 0, CONTAINER_COLORS[4])
	sandbags(Vector3.new(-8, 0, 60), math.pi / 2, 10)
	pallets(Vector3.new(12, 0, 48), 3)
	crate(Vector3.new(-24, 0, 72), 6) crate(Vector3.new(-18.5, 0, 72), 5, 0.2)
	barrels(Vector3.new(14, 0, 70))
	barrier(Vector3.new(-80, 0, 50), -0.2)

	-- mid
	crate(Vector3.new(-36, 0, 0), 6) crate(Vector3.new(-36, 6, 0), 5, 0.4)
	barrier(Vector3.new(0, 0, 8), 0) barrier(Vector3.new(0, 0, -8), 0)
	crate(Vector3.new(20, 0, -6), 6)
	-- guard booth in the courtyard
	part("Booth", Vector3.new(8, 8, 8), Vector3.new(55, 4, 0), Color3.fromRGB(190, 186, 176), Enum.Material.Concrete)
	deco("BoothRoof", Vector3.new(10, 0.6, 10), Vector3.new(55, 8.3, 0), METAL, Enum.Material.Metal)
	for _, f in ipairs({ Vector3.new(-1, 0, 0), Vector3.new(1, 0, 0), Vector3.new(0, 0, 1), Vector3.new(0, 0, -1) }) do
		local p = Vector3.new(55, 5.2, 0) + f * 4.05
		deco("BoothWindow", Vector3.new(5, 2, 0.2), CFrame.lookAt(p, p + f), GLASS, Enum.Material.Glass, { Reflectance = 0.3 })
	end

	-- site A: container yard
	container(Vector3.new(56, 0, -68), 0, CONTAINER_COLORS[5])
	container(Vector3.new(56, 0, -68), 0.04, CONTAINER_COLORS[1], 8.5)
	crate(Vector3.new(70, 0, -45), 6) crate(Vector3.new(70, 6, -45), 4)
	barrels(Vector3.new(46, 0, -42), { Color3.fromRGB(200, 120, 40), Color3.fromRGB(200, 120, 40), Color3.fromRGB(40, 90, 140) })
	siteBorder(Vector3.new(60, 0, -52), 34, 30)
	paintText(Vector3.new(60, 0.1, -52), 14, "A", YELLOW, math.pi / 2)
	sign(Vector3.new(38.3, 11, -60), Vector3.new(1, 0, 0), "A SITE · A LANE", YELLOW)

	-- site B: loading dock under a canopy
	for _, p in ipairs({ Vector3.new(44, 0, 70), Vector3.new(76, 0, 70), Vector3.new(44, 0, 46), Vector3.new(76, 0, 46) }) do
		cyl("DockPost", 13, 1.1, CFrame.new(p + Vector3.new(0, 6.5, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(70, 72, 76), Enum.Material.Metal, true)
	end
	deco("DockRoof", Vector3.new(36, 0.8, 30), Vector3.new(60, 13.4, 58), Color3.fromRGB(60, 62, 66), Enum.Material.CorrodedMetal).CastShadow = true
	local dockLight = deco("DockLight", Vector3.new(8, 0.3, 1), Vector3.new(60, 12.9, 58), WARM, Enum.Material.Neon)
	spot(dockLight, WARM, 2, 26, 110, true)
	pallets(Vector3.new(55, 0, 64), 2) pallets(Vector3.new(61, 0, 64), 4)
	crate(Vector3.new(70, 0, 45), 6) crate(Vector3.new(48, 0, 40), 6, 0.15)
	sandbags(Vector3.new(68, 0, 58), 0, 7)
	siteBorder(Vector3.new(60, 0, 52), 34, 30)
	paintText(Vector3.new(60, 0.1, 52), 14, "B", YELLOW, math.pi / 2)
	sign(Vector3.new(38.3, 11, 60), Vector3.new(1, 0, 0), "B SITE · C LANE", YELLOW)

	-- lamp posts along the lanes
	for _, p in ipairs({ { -95, -78, 0 }, { -50, -78, 0 }, { 0, -78, 0 }, { -95, 78, math.pi }, { -50, 78, math.pi }, { 0, 78, math.pi }, { -60, -18, math.pi }, { 10, 18, 0 }, { 88, -26, 0 }, { 88, 26, math.pi } }) do
		lampPost(Vector3.new(p[1], 0, p[2]), p[3])
	end

	-- the actual site pads + spawn pads (invisible, used by the game logic)
	local sites = {}
	for name, z in pairs({ A = -52, B = 52 }) do
		local pad = part("Site" .. name, Vector3.new(34, 0.2, 30), Vector3.new(60, 0.15, z), YELLOW, Enum.Material.SmoothPlastic,
			{ Transparency = 1, CanCollide = false, CanQuery = false })
		pad:SetAttribute("Site", name)
		sites[name] = pad
		-- big floating site letter, visible across the map
		local bb = Instance.new("BillboardGui")
		bb.Name = "SiteMarker"
		bb.Size = UDim2.fromOffset(90, 90)
		bb.StudsOffset = Vector3.new(0, 18, 0)
		bb.AlwaysOnTop = true
		bb.MaxDistance = 1000
		bb.LightInfluence = 0
		local ring = Instance.new("Frame")
		ring.AnchorPoint = Vector2.new(0.5, 0.5)
		ring.Position = UDim2.fromScale(0.5, 0.42)
		ring.Size = UDim2.fromOffset(52, 52)
		ring.Rotation = 45
		ring.BackgroundColor3 = Color3.fromRGB(20, 18, 14)
		ring.BackgroundTransparency = 0.25
		local stroke = Instance.new("UIStroke")
		stroke.Color = YELLOW
		stroke.Thickness = 3
		stroke.Parent = ring
		ring.Parent = bb
		local letter = Instance.new("TextLabel")
		letter.Name = "Letter"
		letter.AnchorPoint = Vector2.new(0.5, 0.5)
		letter.Position = UDim2.fromScale(0.5, 0.42)
		letter.Size = UDim2.fromOffset(52, 52)
		letter.BackgroundTransparency = 1
		letter.Text = Config.siteLabel(name)
		letter.TextScaled = true
		letter.Font = Enum.Font.GothamBlack
		letter.TextColor3 = YELLOW
		letter.Parent = bb
		local dist = Instance.new("TextLabel")
		dist.Name = "Distance"
		dist.Position = UDim2.new(0, 0, 1, -18)
		dist.Size = UDim2.new(1, 0, 0, 18)
		dist.BackgroundTransparency = 1
		dist.Text = ""
		dist.TextScaled = true
		dist.Font = Enum.Font.GothamBold
		dist.TextColor3 = Color3.new(1, 1, 1)
		dist.TextStrokeTransparency = 0.4
		dist.Parent = bb
		bb.Parent = pad
	end
	local spawns = {
		Attackers = part("AttackerSpawn", Vector3.new(20, 0.2, 60), Vector3.new(-112, 0.15, 0), Config.SIDE_COLORS.Attackers, Enum.Material.SmoothPlastic,
			{ Transparency = 1, CanCollide = false, CanQuery = false }),
		Defenders = part("DefenderSpawn", Vector3.new(20, 0.2, 60), Vector3.new(115, 0.15, 0), Config.SIDE_COLORS.Defenders, Enum.Material.SmoothPlastic,
			{ Transparency = 1, CanCollide = false, CanQuery = false }),
	}

	skyline()
	map.Parent = workspace

	-- golden-hour lighting
	Lighting.ClockTime = 17.6
	Lighting.GeographicLatitude = 30
	Lighting.Brightness = 2.4
	Lighting.EnvironmentDiffuseScale = 1
	Lighting.EnvironmentSpecularScale = 1
	Lighting.Ambient = Color3.fromRGB(60, 58, 64)
	Lighting.OutdoorAmbient = Color3.fromRGB(110, 104, 112)
	local function effect(class)
		local e = Lighting:FindFirstChildOfClass(class) or Instance.new(class)
		e.Parent = Lighting
		return e
	end
	local atmo = effect("Atmosphere")
	atmo.Density = 0.3
	atmo.Offset = 0.15
	atmo.Haze = 1.4
	atmo.Glare = 0.6
	atmo.Color = Color3.fromRGB(255, 196, 150)
	atmo.Decay = Color3.fromRGB(110, 90, 110)
	local sky = effect("Sky")
	sky.SunAngularSize = 14
	sky.MoonAngularSize = 8
	local cc = effect("ColorCorrectionEffect")
	cc.Contrast = 0.12
	cc.Saturation = 0.06
	cc.Brightness = 0.01
	cc.TintColor = Color3.fromRGB(255, 244, 232)
	local rays = effect("SunRaysEffect")
	rays.Intensity = 0.06
	rays.Spread = 0.6
	local bloom = effect("BloomEffect")
	bloom.Intensity = 0.45
	bloom.Size = 28
	bloom.Threshold = 1.4

	return { model = map, sites = sites, spawns = spawns }
end

-- standing point on a spawn pad
function MapBuilder.spawnPoint(pad: BasePart, i: number)
	local row = (i - 1) % 5
	local offset = Vector3.new(((i - 1) // 5) * 6 - 3, 3, (row - 2) * 10)
	return pad.Position + offset
end

-- is a world position inside a site pad (XZ)?
function MapBuilder.siteAt(sites, pos: Vector3)
	for name, pad in pairs(sites) do
		local d = pad.CFrame:PointToObjectSpace(pos)
		if math.abs(d.X) <= pad.Size.X / 2 and math.abs(d.Z) <= pad.Size.Z / 2 then
			return name
		end
	end
	return nil
end

return MapBuilder
