-- FIVE STACK map 1, "Foundry": an old harbour foundry yard at sunset. A long, Mid, B long from the
-- attacker garage in the west to sites A/B; defenders spawn east. Dressed with buildings, containers,
-- props, lamps and a skyline. Uses the shared pieces in MapKit; site + spawn pads are added by MapBuilder.
local Lighting = game:GetService("Lighting")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local K = require(script.Parent.MapKit)

local part, deco, cyl, spot = K.part, K.deco, K.cyl, K.spot
local building, wall, container, crate = K.building, K.wall, K.container, K.crate
local barrels, pallets, sandbags, barrier = K.barrels, K.pallets, K.sandbags, K.barrier
local lampPost, manhole, puddle, paintText, sign, siteBorder = K.lampPost, K.manhole, K.puddle, K.paintText, K.sign, K.siteBorder
local ASPHALT, METAL, GLASS, YELLOW, WARM = K.colors.ASPHALT, K.colors.METAL, K.colors.GLASS, K.colors.YELLOW, K.colors.WARM
local CONTAINER_COLORS = K.CONTAINER_COLORS

local Foundry = {
	displayName = "FOUNDRY",
	blurb = "Harbour foundry at sunset",
	-- invisible game pads: bomb sites (A on lane A, B on lane C) and spawns
	sites = { A = { pos = Vector3.new(60, 0.15, -52), size = Vector3.new(34, 0.2, 30) }, B = { pos = Vector3.new(60, 0.15, 52), size = Vector3.new(34, 0.2, 30) } },
	spawns = { Attackers = { pos = Vector3.new(-112, 0.15, 0), size = Vector3.new(20, 0.2, 60) }, Defenders = { pos = Vector3.new(115, 0.15, 0), size = Vector3.new(20, 0.2, 60) } },
	-- where the TAB map writes the lane names (x, z)
	laneLabels = { A = Vector3.new(-75, 0, -56), B = Vector3.new(-75, 0, 0), C = Vector3.new(-75, 0, 56) },
}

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
function Foundry.build()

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

	skyline()
end

-- golden-hour lighting
function Foundry.lighting()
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
end

return Foundry
