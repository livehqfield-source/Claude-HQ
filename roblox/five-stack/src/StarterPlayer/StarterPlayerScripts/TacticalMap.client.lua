-- Tactical map: press TAB (or tap MAP on phones) to open/close a top-down map of the current map
-- (Foundry or Dunehold; it redraws itself when the map changes).
-- Drawn from the real map: walls, buildings and cover, lanes A (left) / B (middle) / C (right),
-- bomb sites A and B, both spawns, you (with the way you face), your teammates and the bomb.
-- Enemies are never shown.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local UIKit = require(Shared:WaitForChild("UIKit"))
local state = ReplicatedStorage:WaitForChild("GameState")
local player = Players.LocalPlayer

-- TAB normally opens Roblox's player list; the map takes that key (the buy menu already shows your team)
pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false)
end)

-- play area (studs): X runs attackers (-) to defenders (+), Z runs lane A (-) to lane C (+)
local MIN_X, MAX_X, MIN_Z, MAX_Z = -132, 132, -87, 87
local YELLOW = Color3.fromRGB(255, 205, 60)
local WHITE = Color3.new(1, 1, 1)
local HEAVY = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Bold)

local function new(class, parent, props)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do
		o[k] = v
	end
	o.Parent = parent
	return o
end

local gui = new("ScreenGui", player:WaitForChild("PlayerGui"), { Name = "TacticalMap", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 7 })
local shade = new("Frame", gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(4, 6, 10), BackgroundTransparency = 0.3, BorderSizePixel = 0, Visible = false })
-- the map board keeps the play area's shape (Z across, X up)
local board = new("Frame", shade, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.52), Size = UDim2.fromScale(0.6, 0.84), BackgroundColor3 = Color3.fromRGB(26, 30, 36), BorderSizePixel = 0 })
new("UIAspectRatioConstraint", board, { AspectRatio = (MAX_Z - MIN_Z) / (MAX_X - MIN_X) })
new("UIStroke", board, { Color = Color3.fromRGB(90, 96, 110), Thickness = 2 })
new("UICorner", board, { CornerRadius = UDim.new(0, 6) })
local title = new("TextLabel", shade, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 14), Size = UDim2.fromOffset(600, 34), BackgroundTransparency = 1, FontFace = HEAVY, TextSize = 30, TextColor3 = WHITE, Text = "FOUNDRY" })
new("TextLabel", title, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 1, 0), Size = UDim2.fromOffset(600, 18), BackgroundTransparency = 1, Font = Enum.Font.GothamBold, TextSize = 13, TextColor3 = Color3.fromRGB(170, 176, 190), Text = "TAB to close  ·  you = white arrow  ·  teammates = team colour  ·  enemies are hidden" })
local open = false
UIKit.closeButton(shade, function()
	open = false
end, { size = 40, inset = 16, zIndex = 5 })

-- world (x, z) -> board position (scale)
local function toBoard(x: number, z: number): UDim2
	return UDim2.fromScale((z - MIN_Z) / (MAX_Z - MIN_Z), (MAX_X - x) / (MAX_X - MIN_X))
end
local function rect(x: number, z: number, sx: number, sz: number, color: Color3, transp: number, zi: number)
	local f = new("Frame", board, { AnchorPoint = Vector2.new(0.5, 0.5), Position = toBoard(x, z), BackgroundColor3 = color, BackgroundTransparency = transp, BorderSizePixel = 0, ZIndex = zi,
		Size = UDim2.fromScale(sz / (MAX_Z - MIN_Z), sx / (MAX_X - MIN_X)) })
	return f
end
local function label(x: number, z: number, txt: string, size: number, color: Color3, zi: number)
	return new("TextLabel", board, { AnchorPoint = Vector2.new(0.5, 0.5), Position = toBoard(x, z), Size = UDim2.fromOffset(160, size + 6), BackgroundTransparency = 1, FontFace = HEAVY, TextSize = size,
		TextColor3 = color, TextStrokeTransparency = 0.3, Text = txt, ZIndex = zi })
end

-- ---------------------------------------------------------------- static layer (built once)
local SKIP = { Ground = true, SlabA = true, SlabB = true, SlabAtk = true, SlabDef = true }
local staticParts = {} -- everything drawn for the current map (cleared when the map changes)
local function buildStatic(foundry: Instance)
	for _, o in ipairs(staticParts) do
		o:Destroy()
	end
	staticParts = {}
	local before = {}
	for _, c in ipairs(board:GetChildren()) do
		before[c] = true
	end
	title.Text = string.upper(tostring(foundry:GetAttribute("DisplayName") or "MAP"))
	-- sites and spawns first (underneath)
	for _, key in ipairs({ "A", "B" }) do
		local pad = foundry:FindFirstChild("Site" .. key)
		if pad then
			local f = rect(pad.Position.X, pad.Position.Z, pad.Size.X, pad.Size.Z, YELLOW, 0.72, 2)
			new("UIStroke", f, { Color = YELLOW, Thickness = 2 })
			label(pad.Position.X, pad.Position.Z, Config.siteLabel(key), 44, YELLOW, 6)
			label(pad.Position.X - 20, pad.Position.Z, "BOMB SITE " .. Config.siteLabel(key), 13, YELLOW, 6)
		end
	end
	for name, side in pairs({ AttackerSpawn = "Attackers", DefenderSpawn = "Defenders" }) do
		local pad = foundry:FindFirstChild(name)
		if pad then
			rect(pad.Position.X, pad.Position.Z, pad.Size.X, pad.Size.Z, Config.SIDE_COLORS[side], 0.75, 2)
			label(pad.Position.X, pad.Position.Z, string.upper(side) .. " SPAWN", 14, Config.SIDE_COLORS[side], 6)
		end
	end
	-- solid things: walls, buildings, containers, crates, barriers (their footprint from above)
	for _, p in ipairs(foundry:GetDescendants()) do
		if p:IsA("BasePart") and p.CanCollide and not SKIP[p.Name] and p.Size.Y >= 2 then
			local pos = p.Position
			if pos.X >= MIN_X - 2 and pos.X <= MAX_X + 2 and pos.Z >= MIN_Z - 2 and pos.Z <= MAX_Z + 2 then
				local r = p.CFrame
				local _, _, _, r00, r01, r02, _, _, _, r20, r21, r22 = r:GetComponents()
				local sx = math.abs(r00) * p.Size.X + math.abs(r01) * p.Size.Y + math.abs(r02) * p.Size.Z
				local sz = math.abs(r20) * p.Size.X + math.abs(r21) * p.Size.Y + math.abs(r22) * p.Size.Z
				local tall = p.Size.Y >= 9
				rect(pos.X, pos.Z, sx, sz, tall and Color3.fromRGB(78, 84, 96) or Color3.fromRGB(120, 112, 96), 0, tall and 3 or 4)
			end
		end
	end
	-- lane names (each map says where they go)
	for _, lane in ipairs({ "A", "B", "C" }) do
		local at = foundry:GetAttribute("Lane" .. lane)
		if typeof(at) == "Vector3" then
			label(at.X, at.Z, lane .. " LANE", 18, WHITE, 6)
		end
	end
	for _, c in ipairs(board:GetChildren()) do
		if not before[c] and not c:IsA("UIBase") then
			table.insert(staticParts, c)
		end
	end
end

-- ---------------------------------------------------------------- live layer
local dots = {}
local function dot(key: string, color: Color3, size: number)
	local d = dots[key]
	if not d then
		d = new("Frame", board, { AnchorPoint = Vector2.new(0.5, 0.5), BorderSizePixel = 0, ZIndex = 8 })
		new("UICorner", d, { CornerRadius = UDim.new(0.5, 0) })
		new("UIStroke", d, { Color = Color3.new(0, 0, 0), Thickness = 1.5 })
		-- facing arrow: a wrapper centred on the dot rotates, the nose sits at its top edge
		local dir = new("Frame", d, { Name = "Dir", AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(2.6, 2.6), BackgroundTransparency = 1, Visible = false, ZIndex = 7 })
		new("Frame", dir, { Name = "Nose", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0), Size = UDim2.new(0, 4, 0.42, 0), BorderSizePixel = 0, ZIndex = 7 })
		new("TextLabel", d, { Name = "Label", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 1, 2), Size = UDim2.fromOffset(120, 14), BackgroundTransparency = 1, Font = Enum.Font.GothamBold, TextSize = 11, TextColor3 = WHITE, TextStrokeTransparency = 0.3, ZIndex = 9 })
		dots[key] = d
	end
	d.BackgroundColor3 = color
	d.Size = UDim2.fromOffset(size, size)
	d.Dir.Nose.BackgroundColor3 = color
	d:SetAttribute("Seen", true)
	return d
end

local function toggle()
	open = not open
end
UserInputService.InputBegan:Connect(function(input, processed)
	if input.KeyCode == Enum.KeyCode.Tab then
		toggle()
	elseif not processed and input.KeyCode == Enum.KeyCode.Escape then
		open = false
	end
end)
local mapBtn = new("TextButton", gui, { Position = UDim2.fromOffset(180, 8), Size = UDim2.fromOffset(64, 32), BackgroundColor3 = Color3.fromRGB(10, 14, 22), BackgroundTransparency = 0.25, Font = Enum.Font.GothamBlack, TextSize = 14, TextColor3 = WHITE, Text = "MAP", Visible = false })
new("UICorner", mapBtn, { CornerRadius = UDim.new(0, 8) })
mapBtn.Activated:Connect(toggle)

local built: Instance? = nil
RunService.RenderStepped:Connect(function()
	local side = player:GetAttribute("Side")
	local phase = state:GetAttribute("Phase") or "Waiting"
	local inMatch = side ~= nil and phase ~= "Waiting" and phase ~= "Select"
	mapBtn.Visible = inMatch and UserInputService.TouchEnabled
	if not inMatch then
		open = false
	end
	shade.Visible = open
	if not open then
		return
	end
	local foundry = workspace:FindFirstChild("Map")
	if foundry and built ~= foundry then
		built = foundry
		buildStatic(foundry)
	end

	for _, d in pairs(dots) do
		d:SetAttribute("Seen", false)
	end
	-- teammates (players and bots), then you on top
	for _, p in ipairs(Players:GetPlayers()) do
		local c = p.Character
		local r = c and c:FindFirstChild("HumanoidRootPart")
		local hum = c and c:FindFirstChildOfClass("Humanoid")
		if p ~= player and r and hum and hum.Health > 0 and p:GetAttribute("Side") == side then
			local d = dot("p" .. p.UserId, Config.SIDE_COLORS[side], 12)
			d.Position = toBoard(r.Position.X, r.Position.Z)
			d.Label.Text = p.DisplayName
		end
	end
	for _, m in ipairs(workspace:GetChildren()) do
		if m:IsA("Model") and m:GetAttribute("Bot") and m:GetAttribute("Side") == side then
			local r = m:FindFirstChild("HumanoidRootPart")
			local hum = m:FindFirstChildOfClass("Humanoid")
			if r and hum and hum.Health > 0 then
				local d = dot("b" .. m.Name, Config.SIDE_COLORS[side], 11)
				d.Position = toBoard(r.Position.X, r.Position.Z)
				d.Label.Text = m.Name
				if m:GetAttribute("HasCore") then
					d.Label.Text = "💣 " .. m.Name
				end
			end
		end
	end
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if root then
		local d = dot("me", WHITE, 16)
		d.Position = toBoard(root.Position.X, root.Position.Z)
		d.ZIndex = 10
		d.Label.Text = char:GetAttribute("HasCore") and "💣 YOU" or "YOU"
		local look = root.CFrame.LookVector
		d.Dir.Visible = true
		d.Dir.Rotation = math.deg(math.atan2(look.Z, look.X))
	end
	-- the bomb: dropped (attackers only) or planted (everyone)
	local planted = foundry and foundry:FindFirstChild("PlantedCore")
	local dropped = foundry and foundry:FindFirstChild("DroppedCore")
	local bomb = planted or (side == "Attackers" and dropped) or nil
	if bomb and bomb:IsA("BasePart") then
		local d = dot("bomb", Color3.fromRGB(255, 60, 50), 14)
		d.Position = toBoard(bomb.Position.X, bomb.Position.Z)
		d.Label.Text = planted and "💣 PLANTED" or "💣 BOMB"
		d.ZIndex = 11
	end
	for _, d in pairs(dots) do
		d.Visible = d:GetAttribute("Seen") == true
	end
end)
