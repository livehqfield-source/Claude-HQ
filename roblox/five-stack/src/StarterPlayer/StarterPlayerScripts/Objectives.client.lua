-- Search & destroy objective UI: what to do (attack/defend), bomb carrier + dropped/planted bomb markers,
-- distance to sites A/B, and the bomb's blinking light (faster as detonation gets closer).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local state = ReplicatedStorage:WaitForChild("GameState")
local player = Players.LocalPlayer
local ORANGE, CYAN = Config.SIDE_COLORS.Attackers, Config.SIDE_COLORS.Defenders
local STUDS_PER_METRE = 3.5

local gui = Instance.new("ScreenGui")
gui.Name = "Objectives"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.Parent = player:WaitForChild("PlayerGui")

local banner = Instance.new("TextLabel")
banner.AnchorPoint = Vector2.new(0.5, 0)
banner.Position = UDim2.new(0.5, 0, 0, 100)
banner.Size = UDim2.fromOffset(640, 26)
banner.BackgroundTransparency = 1
banner.Font = Enum.Font.GothamBlack
banner.TextSize = 20
banner.TextStrokeTransparency = 0.4
banner.TextColor3 = Color3.new(1, 1, 1)
banner.Text = ""
banner.Parent = gui

local carrierBanner = banner:Clone()
carrierBanner.Position = UDim2.new(0.5, 0, 0, 128)
carrierBanner.TextSize = 18
carrierBanner.TextColor3 = ORANGE
carrierBanner.Parent = gui

-- a marker floating above something in the world (client-only, so each side sees its own)
local markers = {}
local function marker(key, adornee, text, color, offset)
	local m = markers[key]
	if not adornee then
		if m then
			m:Destroy()
			markers[key] = nil
		end
		return
	end
	if not m then
		m = Instance.new("BillboardGui")
		m.Size = UDim2.fromOffset(150, 46)
		m.AlwaysOnTop = true
		m.MaxDistance = 1000
		m.LightInfluence = 0
		local t = Instance.new("TextLabel")
		t.Name = "T"
		t.Size = UDim2.fromScale(1, 1)
		t.BackgroundTransparency = 1
		t.Font = Enum.Font.GothamBlack
		t.TextScaled = true
		t.TextStrokeTransparency = 0.3
		t.Parent = m
		m.Parent = gui
		markers[key] = m
	end
	m.Adornee = adornee
	m.StudsOffset = offset or Vector3.new(0, 4, 0)
	m.T.Text = text
	m.T.TextColor3 = color
end

local function fighters()
	local out = {}
	for _, p in ipairs(Players:GetPlayers()) do
		if p.Character then
			table.insert(out, p.Character)
		end
	end
	for _, m in ipairs(workspace:GetChildren()) do
		if m:IsA("Model") and m:GetAttribute("Bot") then
			table.insert(out, m)
		end
	end
	return out
end

RunService.RenderStepped:Connect(function()
	local phase = state:GetAttribute("Phase") or "Waiting"
	local side = player:GetAttribute("Side")
	local char = player.Character
	local inRound = phase == "Buy" or phase == "Action" or phase == "Planted"
	local foundry = workspace:FindFirstChild("Foundry")
	local planted = foundry and foundry:FindFirstChild("PlantedCore")
	local dropped = foundry and foundry:FindFirstChild("DroppedCore")

	-- what to do
	if not inRound or not side then
		banner.Text = ""
	elseif phase == "Planted" then
		banner.Text = side == "Defenders" and ("💣 BOMB PLANTED ON " .. Config.siteLabel(state:GetAttribute("PlantedSite")) .. ": FIND IT AND DEFUSE IT (HOLD E)") or "💣 BOMB PLANTED: PROTECT IT UNTIL IT EXPLODES"
		banner.TextColor3 = side == "Defenders" and CYAN or ORANGE
	elseif side == "Attackers" then
		banner.Text = "ATTACK  ·  PLANT ON  A (A LANE)  OR  B (C LANE)"
		banner.TextColor3 = ORANGE
	else
		banner.Text = "DEFEND  ·  GUARD  A (A LANE)  AND  B (C LANE)"
		banner.TextColor3 = CYAN
	end
	local iCarry = char and char:GetAttribute("HasCore")
	carrierBanner.Text = (inRound and iCarry) and "💣 YOU HAVE THE BOMB: GO TO A (A LANE) OR B (C LANE), THEN HOLD E (OR TAP PLANT)" or ""

	-- markers: bomb carrier (my team only), dropped bomb (attackers), planted bomb (everyone)
	local carrier = nil
	for _, m in ipairs(fighters()) do
		if m:GetAttribute("HasCore") and m ~= char then
			local s = Players:GetPlayerFromCharacter(m) and Players:GetPlayerFromCharacter(m):GetAttribute("Side") or m:GetAttribute("Side")
			if s == side then
				carrier = m:FindFirstChild("Head")
			end
		end
	end
	marker("carrier", inRound and side == "Attackers" and carrier or nil, "💣 BOMB", ORANGE, Vector3.new(0, 3, 0))
	marker("dropped", inRound and side == "Attackers" and dropped or nil, "💣 PICK UP THE BOMB", ORANGE, Vector3.new(0, 4, 0))
	if planted and phase == "Planted" then
		local left = math.max(0, (state:GetAttribute("PhaseEnds") or 0) - workspace:GetServerTimeNow())
		marker("planted", planted, string.format("💣 %s  %d", side == "Defenders" and "DEFUSE" or "PROTECT", math.ceil(left)), side == "Defenders" and CYAN or ORANGE, Vector3.new(0, 5, 0))
	else
		marker("planted", nil)
	end

	-- distance on the site markers
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if foundry and root then
		for _, n in ipairs({ "A", "B" }) do
			local pad = foundry:FindFirstChild("Site" .. n)
			local mk = pad and pad:FindFirstChild("SiteMarker")
			if mk then
				mk.Distance.Text = math.floor((pad.Position - root.Position).Magnitude / STUDS_PER_METRE) .. "m"
			end
		end
	end

	-- blinking bomb lights: faster as the timer runs down
	local rate = 1.2
	if phase == "Planted" then
		local left = math.max(0, (state:GetAttribute("PhaseEnds") or 0) - workspace:GetServerTimeNow())
		rate = 1.5 + (1 - left / Config.DETONATE_TIME) * 8
	end
	local on = (os.clock() * rate) % 1 < 0.5
	local bombs = { planted, dropped }
	for _, m in ipairs(fighters()) do
		local c = m:FindFirstChild("CarriedCore")
		if c then
			table.insert(bombs, c)
		end
	end
	for _, container in ipairs(bombs) do
		if container then
			for _, d in ipairs(container:GetDescendants()) do
				if d:GetAttribute("Blink") then
					d.Transparency = on and 0 or 0.85
					local l = d:FindFirstChildOfClass("PointLight")
					if l then
						l.Enabled = on
					end
				end
			end
		end
	end
end)

-- ---------------------------------------------------------------- team callouts (bot teammates "talking")
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local feed = Instance.new("Frame")
feed.AnchorPoint = Vector2.new(0, 1)
feed.Position = UDim2.new(0, 12, 1, -84)
feed.Size = UDim2.fromOffset(380, 150)
feed.BackgroundTransparency = 1
feed.Parent = gui
local layout = Instance.new("UIListLayout")
layout.VerticalAlignment = Enum.VerticalAlignment.Bottom
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Padding = UDim.new(0, 3)
layout.Parent = feed
local order = 0
remotes:WaitForChild("Callout").OnClientEvent:Connect(function(who, text, color)
	order += 1
	local row = Instance.new("TextLabel")
	row.LayoutOrder = order
	row.Size = UDim2.fromOffset(380, 24)
	row.BackgroundColor3 = Color3.fromRGB(8, 12, 20)
	row.BackgroundTransparency = 0.35
	row.Font = Enum.Font.GothamBold
	row.TextSize = 15
	row.RichText = true
	row.TextXAlignment = Enum.TextXAlignment.Left
	row.TextColor3 = Color3.new(1, 1, 1)
	row.Text = string.format('  🎙 <font color="#%s">%s</font>: %s', color:ToHex(), who, text)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, 6)
	c.Parent = row
	row.Parent = feed
	task.delay(5, function()
		row:Destroy()
	end)
	local rows = {}
	for _, r in ipairs(feed:GetChildren()) do
		if r:IsA("TextLabel") then
			table.insert(rows, r)
		end
	end
	if #rows > 5 then
		table.sort(rows, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		rows[1]:Destroy()
	end
end)
