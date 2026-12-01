-- Builds FIVE STACK's first map, "Foundry": three lanes (A long, Mid, B long) from the
-- attacker spawn in the west to two plant sites in the east, defenders spawn behind the sites.
local Lighting = game:GetService("Lighting")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local MapBuilder = {}

local WALL_H = 18
local CONCRETE = Color3.fromRGB(70, 74, 82)
local DARK = Color3.fromRGB(38, 41, 48)
local CRATE = Color3.fromRGB(96, 78, 58)

local map: Model

local function part(name, size, pos, color, material, props)
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.Size = size
	p.Position = pos
	p.Color = color or CONCRETE
	p.Material = material or Enum.Material.Concrete
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props or {}) do
		p[k] = v
	end
	p.Parent = map
	return p
end

-- wall from (x1, z1) to (x2, z2), axis-aligned
local function wall(x1, z1, x2, z2, h, thick)
	h = h or WALL_H
	thick = thick or 2
	local sx = math.max(math.abs(x2 - x1), thick)
	local sz = math.max(math.abs(z2 - z1), thick)
	local w = part("Wall", Vector3.new(sx, h, sz), Vector3.new((x1 + x2) / 2, h / 2, (z1 + z2) / 2))
	-- neon trim on top
	part("Trim", Vector3.new(sx + 0.2, 0.3, sz + 0.2), Vector3.new((x1 + x2) / 2, h + 0.15, (z1 + z2) / 2),
		Color3.fromRGB(255, 122, 26), Enum.Material.Neon)
	return w
end

local function crate(x, z, s, stack)
	s = s or 6
	for i = 0, (stack or 1) - 1 do
		part("Crate", Vector3.new(s, s, s), Vector3.new(x, s / 2 + i * s, z), CRATE, Enum.Material.WoodPlanks)
	end
end

local function label(p, text, color)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(120, 120)
	gui.StudsOffset = Vector3.new(0, 16, 0)
	gui.AlwaysOnTop = true
	gui.MaxDistance = 400
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = text
	t.TextScaled = true
	t.Font = Enum.Font.GothamBlack
	t.TextColor3 = color
	t.TextStrokeTransparency = 0.3
	t.Parent = gui
	gui.Parent = p
end

function MapBuilder.build()
	local old = workspace:FindFirstChild("Foundry")
	if old then
		old:Destroy()
	end
	map = Instance.new("Model")
	map.Name = "Foundry"

	-- ground + outer walls (arena 260 x 170)
	part("Ground", Vector3.new(260, 2, 170), Vector3.new(0, -1, 0), DARK, Enum.Material.Slate)
	wall(-130, -85, 130, -85)
	wall(-130, 85, 130, 85)
	wall(-130, -85, -130, 85)
	wall(130, -85, 130, 85)

	-- lane dividers (gaps = connectors between lanes)
	wall(-70, -22, -30, -22) wall(-18, -22, 32, -22)
	wall(-70, 22, -30, 22) wall(-18, 22, 32, 22)
	-- A site and B site back walls with entrances
	wall(32, -85, 32, -52) wall(32, -36, 32, -22)
	wall(32, 22, 32, 36) wall(32, 52, 32, 85)
	-- mid courtyard walls between the sites (defender side)
	wall(78, -22, 78, -8) wall(78, 8, 78, 22)
	-- defender spawn wall with doors
	wall(100, -85, 100, -30) wall(100, -14, 100, 14) wall(100, 30, 100, 85)

	-- cover
	crate(-40, -55, 6, 2) crate(-10, -60, 6) crate(10, -48, 6) crate(-25, -70, 6)
	crate(-40, 55, 6, 2) crate(-10, 60, 6) crate(10, 48, 6) crate(-25, 70, 6)
	crate(-35, 0, 6) crate(0, 8, 6, 2) crate(20, -6, 6) crate(55, 0, 8)
	-- site cover
	crate(55, -62, 7, 2) crate(68, -45, 6) crate(48, -40, 6)
	crate(55, 62, 7, 2) crate(68, 45, 6) crate(48, 40, 6)

	-- plant sites
	local sites = {}
	for name, z in pairs({ A = -52, B = 52 }) do
		local pad = part("Site" .. name, Vector3.new(34, 0.2, 30), Vector3.new(60, 0.1, z),
			Color3.fromRGB(255, 122, 26), Enum.Material.Neon, { Transparency = 0.75, CanCollide = false })
		pad:SetAttribute("Site", name)
		label(pad, name, Color3.fromRGB(255, 170, 90))
		sites[name] = pad
	end

	-- spawns
	local spawns = {
		Attackers = part("AttackerSpawn", Vector3.new(20, 0.2, 60), Vector3.new(-112, 0.1, 0),
			Config.SIDE_COLORS.Attackers, Enum.Material.Neon, { Transparency = 0.85, CanCollide = false }),
		Defenders = part("DefenderSpawn", Vector3.new(20, 0.2, 60), Vector3.new(114, 0.1, 0),
			Config.SIDE_COLORS.Defenders, Enum.Material.Neon, { Transparency = 0.85, CanCollide = false }),
	}

	-- light strips along the outer walls
	for _, z in ipairs({ -84, 84 }) do
		part("Strip", Vector3.new(256, 0.4, 0.4), Vector3.new(0, 10, z), Config.SIDE_COLORS.Defenders, Enum.Material.Neon)
	end

	map.Parent = workspace

	-- mood
	Lighting.ClockTime = 18.4
	local atmo = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
	atmo.Density = 0.32
	atmo.Haze = 1.6
	atmo.Color = Color3.fromRGB(255, 170, 120)
	atmo.Decay = Color3.fromRGB(60, 90, 120)
	atmo.Parent = Lighting
	local bloom = Lighting:FindFirstChildOfClass("BloomEffect") or Instance.new("BloomEffect")
	bloom.Intensity = 0.6
	bloom.Size = 30
	bloom.Threshold = 1.6
	bloom.Parent = Lighting

	return { model = map, sites = sites, spawns = spawns }
end

-- random standing point on a spawn pad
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
