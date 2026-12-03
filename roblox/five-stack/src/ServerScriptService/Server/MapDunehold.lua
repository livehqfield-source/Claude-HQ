-- FIVE STACK map 2, "Dunehold": a sandstone desert market town at midday.
-- Attackers start in the caravan yard (west), defenders in the garrison (east).
--   A lane (left)  : the garden road past the watchtower, through the A gate into the Fountain Court (site A).
--   B lane (middle): the market street, under the old arch, to the Well Plaza. Spice Alley links to A,
--                    the Tannery passage links to B.
--   C lane (right) : the stall row, through the B gate into the Bazaar (site B, under a canopy).
-- Uses the shared pieces in MapKit; site + spawn pads are added by MapBuilder.
local Lighting = game:GetService("Lighting")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local K = require(script.Parent.MapKit)

local part, deco, cyl, spot = K.part, K.deco, K.cyl, K.spot
local building, wall, crate = K.building, K.wall, K.crate
local barrels, pallets, sandbags = K.barrels, K.pallets, K.sandbags
local paintText, sign, siteBorder = K.paintText, K.sign, K.siteBorder
local YELLOW, WARM = K.colors.YELLOW, K.colors.WARM
local SANDSTONE, SAND_DARK = K.colors.SANDSTONE, K.colors.SAND_DARK

local SAND = Color3.fromRGB(222, 196, 150)
local TILE = Color3.fromRGB(196, 168, 128)
local WOOD = Color3.fromRGB(120, 84, 52)
local LEAF = Color3.fromRGB(70, 130, 60)
local CLOTHS = { Color3.fromRGB(190, 60, 50), Color3.fromRGB(40, 110, 160), Color3.fromRGB(230, 170, 40), Color3.fromRGB(60, 140, 90), Color3.fromRGB(150, 70, 140) }

local Dunehold = {
	displayName = "DUNEHOLD",
	blurb = "Desert market town at midday",
	sites = { A = { pos = Vector3.new(48, 0.15, -56), size = Vector3.new(32, 0.2, 28) }, B = { pos = Vector3.new(70, 0.15, 58), size = Vector3.new(34, 0.2, 30) } },
	spawns = { Attackers = { pos = Vector3.new(-112, 0.15, 0), size = Vector3.new(20, 0.2, 60) }, Defenders = { pos = Vector3.new(115, 0.15, 0), size = Vector3.new(20, 0.2, 60) } },
	laneLabels = { A = Vector3.new(-60, 0, -60), B = Vector3.new(-75, 0, 0), C = Vector3.new(-60, 0, 60) },
}

-- ---------------------------------------------------------------- props
local function upright(pos: Vector3, h: number): CFrame
	return CFrame.new(pos + Vector3.new(0, h / 2, 0)) * CFrame.Angles(0, 0, math.pi / 2)
end

local function palm(pos: Vector3, h: number, collide: boolean?)
	cyl("PalmTrunk", h, 1.3, upright(pos, h), Color3.fromRGB(120, 92, 60), Enum.Material.Wood, collide)
	for i = 0, 5 do
		local yaw = i * math.pi / 3
		deco("PalmFrond", Vector3.new(7, 0.3, 1.8), CFrame.new(pos + Vector3.new(0, h, 0)) * CFrame.Angles(0, yaw, 0) * CFrame.new(3, -0.6, 0) * CFrame.Angles(0, 0, -0.35), LEAF, Enum.Material.Grass)
	end
	deco("PalmCrown", Vector3.new(1.6, 1.2, 1.6), pos + Vector3.new(0, h, 0), Color3.fromRGB(90, 110, 50), Enum.Material.Grass)
end

local function stall(pos: Vector3, yaw: number, cloth: Color3)
	local base = CFrame.new(pos) * CFrame.Angles(0, yaw, 0)
	part("Stall", Vector3.new(8, 3, 4), base * CFrame.new(0, 1.5, 0), WOOD, Enum.Material.WoodPlanks)
	for _, o in ipairs({ { -3.8, -1.8 }, { 3.8, -1.8 }, { -3.8, 1.8 }, { 3.8, 1.8 } }) do
		deco("StallPost", Vector3.new(0.4, 7.5, 0.4), base * CFrame.new(o[1], 3.75, o[2]), WOOD, Enum.Material.Wood)
	end
	deco("Awning", Vector3.new(9, 0.25, 5.4), base * CFrame.new(0, 7.6, 0.3) * CFrame.Angles(0.18, 0, 0), cloth, Enum.Material.Fabric)
	deco("AwningStripe", Vector3.new(9.05, 0.27, 1), base * CFrame.new(0, 7.62, 0.3) * CFrame.Angles(0.18, 0, 0), Color3.new(0.95, 0.93, 0.88), Enum.Material.Fabric)
	-- goods on the counter
	for i = -1, 1 do
		deco("Goods", Vector3.new(1.6, 0.9, 1.4), base * CFrame.new(i * 2.4, 3.45, 0), CLOTHS[(i + 3) % #CLOTHS + 1]:Lerp(SAND, 0.3), Enum.Material.Fabric)
	end
end

local function planter(pos: Vector3, len: number, yaw: number)
	local base = CFrame.new(pos) * CFrame.Angles(0, yaw, 0)
	part("Planter", Vector3.new(len, 3, 3.4), base * CFrame.new(0, 1.5, 0), SAND_DARK, Enum.Material.Sandstone)
	deco("Soil", Vector3.new(len - 0.6, 0.2, 2.8), base * CFrame.new(0, 3.05, 0), Color3.fromRGB(80, 60, 40), Enum.Material.Ground)
	for i = 1, math.floor(len / 3) do
		local x = -len / 2 + (i - 0.5) * (len / math.floor(len / 3))
		local b = deco("Shrub", Vector3.new(2.4, 2.4, 2.4), base * CFrame.new(x, 4, 0), LEAF, Enum.Material.Grass)
		b.Shape = Enum.PartType.Ball
	end
end

local function cart(pos: Vector3, yaw: number)
	local base = CFrame.new(pos) * CFrame.Angles(0, yaw, 0)
	part("Cart", Vector3.new(8, 2.6, 4), base * CFrame.new(0, 2.3, 0), WOOD, Enum.Material.WoodPlanks)
	for _, s in ipairs({ -1, 1 }) do
		cyl("Wheel", 0.5, 3.2, base * CFrame.new(-1, 1.6, s * 2.3) * CFrame.Angles(0, math.pi / 2, 0), Color3.fromRGB(70, 50, 34), Enum.Material.Wood)
	end
	deco("Shaft", Vector3.new(4, 0.3, 0.3), base * CFrame.new(5.5, 1.6, 1.2), WOOD, Enum.Material.Wood)
	deco("Shaft", Vector3.new(4, 0.3, 0.3), base * CFrame.new(5.5, 1.6, -1.2), WOOD, Enum.Material.Wood)
	for i = -1, 1 do
		deco("Sack", Vector3.new(1.8, 1.2, 1.4), base * CFrame.new(i * 2.4, 4.2, 0), Color3.fromRGB(200, 180, 140), Enum.Material.Fabric)
	end
end

local function lantern(pos: Vector3)
	local l = deco("Lantern", Vector3.new(0.9, 1.3, 0.9), pos, Color3.fromRGB(255, 190, 110), Enum.Material.Neon)
	local pl = Instance.new("PointLight")
	pl.Color = WARM
	pl.Brightness = 0.8
	pl.Range = 14
	pl.Parent = l
end

-- ---------------------------------------------------------------- the map
function Dunehold.build()
	-- ground: sand, tiled plazas at the sites and in mid
	part("Ground", Vector3.new(520, 2, 420), Vector3.new(0, -1, 0), SAND, Enum.Material.Sand)
	part("SlabA", Vector3.new(66, 0.2, 48), Vector3.new(60, 0.1, -60), TILE, Enum.Material.Slate)
	part("SlabB", Vector3.new(52, 0.2, 48), Vector3.new(70, 0.1, 60), TILE, Enum.Material.Slate)
	part("SlabMid", Vector3.new(60, 0.2, 48), Vector3.new(50, 0.1, 0), TILE, Enum.Material.Slate)
	part("SlabAtk", Vector3.new(30, 0.2, 80), Vector3.new(-112, 0.1, 0), Color3.fromRGB(200, 176, 136), Enum.Material.Sandstone)
	part("SlabDef", Vector3.new(28, 0.2, 80), Vector3.new(115, 0.1, 0), Color3.fromRGB(200, 176, 136), Enum.Material.Sandstone)
	-- a worn cart track down the market street
	for x = -96, 20, 9 do
		deco("Track", Vector3.new(5, 0.05, 0.6), Vector3.new(x, 0.03, -3), Color3.fromRGB(180, 150, 110), Enum.Material.Sand)
		deco("Track", Vector3.new(5, 0.05, 0.6), Vector3.new(x + 3, 0.03, 3), Color3.fromRGB(180, 150, 110), Enum.Material.Sand)
	end

	-- town wall
	wall(-130, -85, 130, -85, 20, 3, "sandstone")
	wall(-130, 85, 130, 85, 20, 3, "sandstone")
	wall(-130, -85, -130, 85, 20, 3, "sandstone")
	wall(130, -85, 130, 85, 20, 3, "sandstone")

	-- A lane | B lane divider (the arches at x -48..-36 connect the lanes; Spice Alley at x 56..68 leads to A)
	building(-75, -34, -48, -26, 18, "sandstone")
	building(-36, -34, 14, -26, 22, "sandstone")
	building(14, -34, 56, -26, 18, "sandstone")
	building(68, -34, 96, -26, 16, "sandstone")
	-- B lane | C lane divider (arches at x -48..-36; the Tannery passage at x 46..56 leads to B)
	building(-75, 26, -48, 34, 18, "sandstone")
	building(-36, 26, 10, 34, 20, "sandstone")
	building(10, 26, 46, 34, 22, "sandstone")
	building(56, 26, 96, 34, 16, "sandstone")
	-- A gate (opening z -70..-54) and B gate (opening z 44..60)
	wall(26, -85, 26, -70, 16, 4, "sandstone")
	wall(26, -54, 26, -34, 16, 4, "sandstone")
	wall(42, 34, 42, 44, 16, 4, "sandstone")
	wall(42, 60, 42, 85, 16, 4, "sandstone")
	-- garrison wall with three doors (A door z -60..-48, mid door z -8..8, B door z 48..60)
	building(96, -85, 102, -60, 16, "sandstone")
	building(96, -48, 102, -8, 16, "sandstone")
	building(96, 8, 102, 48, 16, "sandstone")
	building(96, 60, 102, 85, 16, "sandstone")

	-- arch lintels over the lane connectors and the gates (high enough to walk under)
	for _, z in ipairs({ -30, 30 }) do
		deco("ArchLintel", Vector3.new(14, 3, 9), Vector3.new(-42, 16.5, z), SAND_DARK, Enum.Material.Sandstone)
	end
	deco("GateLintel", Vector3.new(5, 3, 18), Vector3.new(26, 14.5, -62), SAND_DARK, Enum.Material.Sandstone)
	deco("GateLintel", Vector3.new(5, 3, 18), Vector3.new(42, 14.5, 52), SAND_DARK, Enum.Material.Sandstone)

	-- caravan yard (attackers) and garrison (defenders): tents with team-coloured cloth
	for _, g in ipairs({ { x = -112, col = Config.SIDE_COLORS.Attackers }, { x = 115, col = Config.SIDE_COLORS.Defenders } }) do
		for _, z in ipairs({ -32, 32 }) do
			for _, o in ipairs({ { -9, -5 }, { 9, -5 }, { -9, 5 }, { 9, 5 } }) do
				cyl("TentPole", 9, 0.6, upright(Vector3.new(g.x + o[1], 0, z + o[2]), 9), WOOD, Enum.Material.Wood, true)
			end
			deco("Tent", Vector3.new(20, 0.4, 12), Vector3.new(g.x, 9.2, z), g.col:Lerp(SAND, 0.35), Enum.Material.Fabric).CastShadow = true
		end
		local banner = deco("Banner", Vector3.new(0.3, 8, 4), Vector3.new(g.x + (g.x < 0 and -14 or 12), 10, 0), g.col, Enum.Material.Fabric)
		spot(banner, WARM, 1, 16, 90, false)
	end
	barrels(Vector3.new(-100, 0, -60), { CLOTHS[1], SAND_DARK, CLOTHS[2] })
	barrels(Vector3.new(-100, 0, 58), { SAND_DARK, CLOTHS[3], SAND_DARK })

	-- A lane: the garden road
	building(-8, -80, 2, -70, 16, "sandstone") -- watchtower
	deco("TowerTop", Vector3.new(12, 3, 12), Vector3.new(-3, 17.5, -75), SAND_DARK, Enum.Material.Sandstone)
	planter(Vector3.new(-50, 0, -50), 10, 0)
	planter(Vector3.new(-20, 0, -60), 10, math.pi / 2)
	palm(Vector3.new(-50, 3, -50), 10)
	palm(Vector3.new(-20, 3, -60), 11)
	crate(Vector3.new(-60, 0, -72), 6)
	crate(Vector3.new(-60, 6, -72), 4, 0.3)
	crate(Vector3.new(5, 0, -45), 6)
	cart(Vector3.new(-35, 0, -44), 0.15)
	palm(Vector3.new(-70, 0, -80), 12, true)
	palm(Vector3.new(16, 0, -80), 12, true)

	-- B lane: the market street
	part("ArchPillar", Vector3.new(4, 16, 4), Vector3.new(-20, 8, -24), SAND_DARK, Enum.Material.Sandstone)
	part("ArchPillar", Vector3.new(4, 16, 4), Vector3.new(-20, 8, 24), SAND_DARK, Enum.Material.Sandstone)
	deco("Arch", Vector3.new(4, 4, 52), Vector3.new(-20, 18, 0), SAND_DARK, Enum.Material.Sandstone)
	sign(Vector3.new(-22.2, 18, 0), Vector3.new(-1, 0, 0), "MARKET", YELLOW)
	stall(Vector3.new(-55, 0, 0), math.pi / 2, CLOTHS[2])
	cart(Vector3.new(-5, 0, 8), 0)
	crate(Vector3.new(10, 0, -12), 6)
	crate(Vector3.new(14, 0, 14), 5, 0.2)
	-- the Well Plaza
	cyl("Well", 3, 8, upright(Vector3.new(40, 0, 0), 3), SAND_DARK, Enum.Material.Sandstone, true)
	cyl("WellWater", 0.2, 6.6, upright(Vector3.new(40, 2.8, 0), 0.2), Color3.fromRGB(40, 90, 120), Enum.Material.Glass)
	for _, o in ipairs({ { -3.4, -3.4 }, { 3.4, 3.4 } }) do
		deco("WellPost", Vector3.new(0.5, 7, 0.5), Vector3.new(40 + o[1], 3.5, o[2]), WOOD, Enum.Material.Wood)
	end
	deco("WellBeam", Vector3.new(0.5, 0.5, 10), CFrame.new(40, 7, 0) * CFrame.Angles(0, math.pi / 4, 0), WOOD, Enum.Material.Wood)
	palm(Vector3.new(30, 0, -14), 12, true)
	palm(Vector3.new(30, 0, 14), 12, true)
	-- low garrison walls in front of the mid door
	wall(78, -18, 78, -8, 6, 2, "sandstone")
	wall(78, 8, 78, 18, 6, 2, "sandstone")

	-- C lane: the stall row
	stall(Vector3.new(-50, 0, 60), 0, CLOTHS[1])
	stall(Vector3.new(-20, 0, 74), 0, CLOTHS[3])
	stall(Vector3.new(0, 0, 50), math.pi, CLOTHS[4])
	stall(Vector3.new(20, 0, 68), 0, CLOTHS[5])
	barrels(Vector3.new(-5, 0, 78), { Color3.fromRGB(180, 90, 50), Color3.fromRGB(160, 80, 45), Color3.fromRGB(180, 90, 50) })
	palm(Vector3.new(-70, 0, 80), 12, true)
	palm(Vector3.new(30, 0, 80), 12, true)

	-- site A: the Fountain Court
	cyl("Fountain", 2.4, 12, upright(Vector3.new(40, 0, -66), 2.4), SAND_DARK, Enum.Material.Sandstone, true)
	cyl("FountainWater", 0.2, 10.6, upright(Vector3.new(40, 2.2, -66), 0.2), Color3.fromRGB(60, 130, 170), Enum.Material.Glass)
	cyl("FountainPillar", 5, 2, upright(Vector3.new(40, 0, -66), 5), SANDSTONE, Enum.Material.Sandstone, true)
	cyl("FountainBowl", 0.8, 5, upright(Vector3.new(40, 5, -66), 0.8), SAND_DARK, Enum.Material.Sandstone)
	crate(Vector3.new(34, 0, -44), 5)
	planter(Vector3.new(54, 0, -76), 10, 0)
	-- cover on the court (it was almost all open from both entrances)
	cart(Vector3.new(46, 0, -62), 0.3)
	crate(Vector3.new(56, 0, -46), 5, 0.2)
	crate(Vector3.new(56, 5, -46), 3.5, 0.6)
	barrels(Vector3.new(60, 0, -51), { CLOTHS[2], SAND_DARK, CLOTHS[5] })
	sandbags(Vector3.new(70, 0, -60), math.pi / 2, 8)
	crate(Vector3.new(84, 0, -70), 6)
	crate(Vector3.new(84, 6, -70), 4, 0.4)
	-- colonnade along the back wall
	for x = 32, 92, 10 do
		deco("Column", Vector3.new(1.6, 12, 1.6), Vector3.new(x, 6, -82), SANDSTONE, Enum.Material.Sandstone)
	end
	deco("ColonnadeRoof", Vector3.new(64, 0.8, 5), Vector3.new(62, 12.4, -82), SAND_DARK, Enum.Material.Sandstone)
	siteBorder(Vector3.new(48, 0, -56), 32, 28)
	paintText(Vector3.new(48, 0.1, -56), 14, "A", YELLOW, math.pi / 2)
	sign(Vector3.new(23.7, 11, -44), Vector3.new(-1, 0, 0), "A SITE · A LANE", YELLOW)
	sign(Vector3.new(73, 11, -25.7), Vector3.new(0, 0, 1), "SPICE ALLEY · A", YELLOW)

	-- site B: the Bazaar, under a big cloth canopy
	for _, p in ipairs({ Vector3.new(53, 0, 43), Vector3.new(87, 0, 43), Vector3.new(53, 0, 73), Vector3.new(87, 0, 73) }) do
		cyl("BazaarPost", 14, 1.2, upright(p, 14), WOOD, Enum.Material.Wood, true)
	end
	for i, z in ipairs({ 46, 52, 58, 64, 70 }) do
		deco("BazaarCloth", Vector3.new(36, 0.3, 6.2), Vector3.new(70, 14.2, z), CLOTHS[i], Enum.Material.Fabric).CastShadow = true
	end
	local hang = deco("BazaarLamp", Vector3.new(1, 1, 1), Vector3.new(70, 12.5, 58), WARM, Enum.Material.Neon)
	spot(hang, WARM, 1.6, 24, 110, true)
	stall(Vector3.new(60, 0, 78), math.pi, CLOTHS[2])
	stall(Vector3.new(84, 0, 80), math.pi, CLOTHS[4])
	crate(Vector3.new(66, 0, 70), 5)
	pallets(Vector3.new(76, 0, 47), 2)
	sandbags(Vector3.new(58, 0, 66), 0, 6)
	-- more cover under the canopy
	cart(Vector3.new(80, 0, 65), 1.2)
	crate(Vector3.new(60, 0, 52), 5)
	crate(Vector3.new(60, 5, 52), 3.5, 0.5)
	barrels(Vector3.new(78, 0, 56), { CLOTHS[1], SAND_DARK, CLOTHS[3] })
	siteBorder(Vector3.new(70, 0, 58), 34, 30)
	paintText(Vector3.new(70, 0.1, 58), 14, "B", YELLOW, math.pi / 2)
	sign(Vector3.new(39.7, 11, 70), Vector3.new(-1, 0, 0), "B SITE · C LANE", YELLOW)
	sign(Vector3.new(61, 11, 25.7), Vector3.new(0, 0, -1), "TANNERY · B", YELLOW)

	-- lanterns along the lanes
	for _, p in ipairs({ Vector3.new(-75, 9, -34.6), Vector3.new(-48, 9, -34.6), Vector3.new(-75, 9, 34.6), Vector3.new(-48, 9, 34.6),
		Vector3.new(14, 9, -25.4), Vector3.new(10, 9, 25.4), Vector3.new(56, 9, -25.4), Vector3.new(46, 9, 25.4) }) do
		lantern(p)
	end
	-- distant dunes and a mesa beyond the walls
	local rng = Random.new(11)
	for x = -260, 260, 40 do
		for _, zs in ipairs({ -1, 1 }) do
			local r = rng:NextNumber(60, 110)
			local d = deco("Dune", Vector3.new(r, r, r), Vector3.new(x + rng:NextNumber(-10, 10), -r * 0.36, zs * (140 + rng:NextNumber(0, 40))), SAND, Enum.Material.Sand)
			d.Shape = Enum.PartType.Ball
		end
	end
	deco("Mesa", Vector3.new(80, 50, 60), Vector3.new(230, 25, -40), Color3.fromRGB(190, 120, 80), Enum.Material.Sandstone)
	deco("Mesa", Vector3.new(60, 36, 50), Vector3.new(-230, 18, 50), Color3.fromRGB(190, 120, 80), Enum.Material.Sandstone)
end

-- bright desert midday
function Dunehold.lighting()
	Lighting.ClockTime = 13.4
	Lighting.GeographicLatitude = 23
	Lighting.Brightness = 3
	Lighting.EnvironmentDiffuseScale = 1
	Lighting.EnvironmentSpecularScale = 0.6
	Lighting.Ambient = Color3.fromRGB(96, 84, 70)
	Lighting.OutdoorAmbient = Color3.fromRGB(150, 132, 112)
	local function effect(class)
		local e = Lighting:FindFirstChildOfClass(class) or Instance.new(class)
		e.Parent = Lighting
		return e
	end
	local atmo = effect("Atmosphere")
	atmo.Density = 0.32
	atmo.Offset = 0.1
	atmo.Haze = 1.8
	atmo.Glare = 0.3
	atmo.Color = Color3.fromRGB(255, 226, 180)
	atmo.Decay = Color3.fromRGB(200, 160, 120)
	local sky = effect("Sky")
	sky.SunAngularSize = 18
	sky.MoonAngularSize = 8
	local cc = effect("ColorCorrectionEffect")
	cc.Contrast = 0.08
	cc.Saturation = 0.1
	cc.Brightness = 0.02
	cc.TintColor = Color3.fromRGB(255, 246, 230)
	local rays = effect("SunRaysEffect")
	rays.Intensity = 0.04
	rays.Spread = 0.5
	local bloom = effect("BloomEffect")
	bloom.Intensity = 0.3
	bloom.Size = 24
	bloom.Threshold = 1.6
end

return Dunehold
