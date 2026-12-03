-- Shared building blocks for every FIVE STACK map (buildings, walls, cover props, lamps, signs, paint).
-- A map builder calls MapKit.begin(model) and then uses the helpers; everything is parented to that model.
local MapKit = {}

local ASPHALT = Color3.fromRGB(52, 53, 56)
local CONCRETE = Color3.fromRGB(150, 146, 138)
local CONCRETE_DARK = Color3.fromRGB(104, 101, 96)
local BRICK = Color3.fromRGB(122, 72, 56)
local METAL = Color3.fromRGB(78, 82, 88)
local GLASS = Color3.fromRGB(30, 38, 46)
local YELLOW = Color3.fromRGB(230, 185, 40)
local WARM = Color3.fromRGB(255, 196, 130)
local SANDSTONE = Color3.fromRGB(214, 180, 128)
local SAND_DARK = Color3.fromRGB(168, 132, 88)

local map: Model
local lights = 0

function MapKit.begin(model: Model)
	map = model
	lights = 0
end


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
	local sand = style == "sandstone"
	local TRIM = sand and SAND_DARK or CONCRETE_DARK
	local sx, sz = math.abs(x2 - x1), math.abs(z2 - z1)
	local c = Vector3.new((x1 + x2) / 2, 0, (z1 + z2) / 2)
	local brick = style == "brick"
	local body = part("Building", Vector3.new(sx, h, sz), c + Vector3.new(0, h / 2, 0),
		brick and BRICK or (sand and SANDSTONE or CONCRETE), brick and Enum.Material.Brick or (sand and Enum.Material.Sandstone or Enum.Material.Concrete))
	-- plinth + parapet
	deco("Plinth", Vector3.new(sx + 0.6, 1.6, sz + 0.6), c + Vector3.new(0, 0.8, 0), TRIM, Enum.Material.Concrete)
	deco("Parapet", Vector3.new(sx + 0.8, 0.8, sz + 0.8), c + Vector3.new(0, h + 0.4, 0), TRIM, Enum.Material.Concrete)
	if not brick and not sand and h > 12 then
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
				deco("WindowFrame", Vector3.new(3.4, 3.2, 0.25), cf, TRIM, Enum.Material.Concrete)
				local lit = ((i * 7 + f * 3 + side) % 5 == 0)
				deco("Window", Vector3.new(3, 2.8, 0.3), cf * CFrame.new(0, 0, 0.02), lit and WARM or GLASS,
					lit and Enum.Material.Neon or Enum.Material.Glass, { Reflectance = lit and 0 or 0.25, Transparency = lit and 0.35 or 0 })
				deco("Sill", Vector3.new(3.6, 0.25, 0.5), cf * CFrame.new(0, -1.7, -0.1), TRIM, Enum.Material.Concrete)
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
			deco("DoorFrame", Vector3.new(4.4, 6.6, 0.35), dcf, TRIM, Enum.Material.Concrete)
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
local function wall(x1, z1, x2, z2, h, thick, style)
	h = h or 14
	thick = thick or 2.4
	local sand = style == "sandstone"
	local BODY, TRIM = sand and SANDSTONE or CONCRETE, sand and SAND_DARK or CONCRETE_DARK
	local sx, sz = math.max(math.abs(x2 - x1), thick), math.max(math.abs(z2 - z1), thick)
	local c = Vector3.new((x1 + x2) / 2, h / 2, (z1 + z2) / 2)
	local w = part("Wall", Vector3.new(sx, h, sz), c, BODY, sand and Enum.Material.Sandstone or Enum.Material.Concrete)
	deco("WallCap", Vector3.new(sx + 0.5, 0.6, sz + 0.5), c + Vector3.new(0, h / 2 + 0.3, 0), TRIM, Enum.Material.Concrete)
	local alongX = sx >= sz
	local len = alongX and sx or sz
	local n = math.floor(len / 10)
	for i = 0, n do
		local off = -len / 2 + i * (len / math.max(n, 1))
		local p = c + (alongX and Vector3.new(off, 0, 0) or Vector3.new(0, 0, off))
		deco("Pillar", Vector3.new(alongX and 1.4 or thick + 1, h + 0.4, alongX and thick + 1 or 1.4), p, TRIM, Enum.Material.Concrete)
	end
	-- stain band along the bottom
	deco("Grime", Vector3.new(sx + 0.1, 2.2, sz + 0.1), Vector3.new(c.X, 1.1, c.Z), sand and Color3.fromRGB(170, 140, 100) or Color3.fromRGB(88, 84, 78), Enum.Material.Concrete)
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
	-- the skewed pallets made a ragged knee-high edge that pathfinding treated as a step bots could climb
	-- (they ground against it): the visible pieces don't collide, one clean invisible box blocks instead
	for i = 0, layers - 1 do
		local cf = CFrame.new(pos + Vector3.new(0, 0.35 + i * 0.75, 0)) * CFrame.Angles(0, i * 0.1, 0)
		part("Pallet", Vector3.new(5, 0.7, 4), cf, Color3.fromRGB(150, 120, 80), Enum.Material.WoodPlanks, { CanCollide = false })
	end
	part("Load", Vector3.new(4.6, 3, 3.6), CFrame.new(pos + Vector3.new(0, layers * 0.75 + 1.5, 0)), Color3.fromRGB(200, 195, 180), Enum.Material.Fabric, { CanCollide = false })
	local h = layers * 0.75 + 3
	part("Pallet", Vector3.new(5.6, h, 4.9), CFrame.new(pos + Vector3.new(0, h / 2, 0)), Color3.new(), Enum.Material.SmoothPlastic,
		{ Transparency = 1, CastShadow = false })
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

MapKit.colors = {
	ASPHALT = ASPHALT, CONCRETE = CONCRETE, CONCRETE_DARK = CONCRETE_DARK, BRICK = BRICK, METAL = METAL, GLASS = GLASS,
	YELLOW = YELLOW, WARM = WARM, SANDSTONE = SANDSTONE, SAND_DARK = SAND_DARK,
}
MapKit.CONTAINER_COLORS = CONTAINER_COLORS
MapKit.part = part
MapKit.deco = deco
MapKit.cyl = cyl
MapKit.spot = spot
MapKit.building = building
MapKit.wall = wall
MapKit.container = container
MapKit.crate = crate
MapKit.barrel = barrel
MapKit.barrels = barrels
MapKit.pallets = pallets
MapKit.sandbags = sandbags
MapKit.barrier = barrier
MapKit.lampPost = lampPost
MapKit.manhole = manhole
MapKit.puddle = puddle
MapKit.paintText = paintText
MapKit.sign = sign
MapKit.siteBorder = siteBorder

return MapKit
