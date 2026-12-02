-- FIVE STACK maps: builds the chosen map into workspace.Map (Foundry or Dunehold), then adds the
-- invisible bomb-site pads (with their floating A/B markers) and spawn pads every map needs.
-- Each map module gives: displayName, blurb, sites, spawns, laneLabels, build() and lighting().
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local K = require(script.Parent.MapKit)

local MapBuilder = {}

local MAPS = {
	Foundry = require(script.Parent.MapFoundry),
	Dunehold = require(script.Parent.MapDunehold),
}
-- rotation order (one map per match)
MapBuilder.order = { "Foundry", "Dunehold" }
MapBuilder.maps = MAPS
local YELLOW = K.colors.YELLOW

local function siteMarker(pad: BasePart, name: string)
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

function MapBuilder.build(name: string?)
	local key = (name and MAPS[name]) and name or MapBuilder.order[1]
	local def = MAPS[key]
	local old = workspace:FindFirstChild("Map")
	if old then
		old:Destroy()
	end
	local map = Instance.new("Model")
	map.Name = "Map"
	map:SetAttribute("MapName", key)
	map:SetAttribute("DisplayName", def.displayName)
	for lane, pos in pairs(def.laneLabels) do
		map:SetAttribute("Lane" .. lane, pos)
	end
	K.begin(map)
	def.build()

	-- the actual site pads + spawn pads (invisible, used by the game logic)
	local sites = {}
	for site, s in pairs(def.sites) do
		local pad = K.part("Site" .. site, s.size, s.pos, YELLOW, Enum.Material.SmoothPlastic, { Transparency = 1, CanCollide = false, CanQuery = false })
		pad:SetAttribute("Site", site)
		sites[site] = pad
		siteMarker(pad, site)
	end
	local spawns = {}
	for side, s in pairs(def.spawns) do
		spawns[side] = K.part(side == "Attackers" and "AttackerSpawn" or "DefenderSpawn", s.size, s.pos, Config.SIDE_COLORS[side], Enum.Material.SmoothPlastic,
			{ Transparency = 1, CanCollide = false, CanQuery = false })
	end
	map.Parent = workspace
	def.lighting()
	return { model = map, sites = sites, spawns = spawns, name = key }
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
