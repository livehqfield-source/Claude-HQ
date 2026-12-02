-- Legend select at the start of each match: hover to preview, LOCK IN to claim.
-- A legend locked by a teammate is taken for the whole team (one of each legend per team).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Operators = require(Shared:WaitForChild("Operators"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local state = ReplicatedStorage:WaitForChild("GameState")
local player = Players.LocalPlayer

local WHITE, DIM = Color3.fromRGB(236, 232, 225), Color3.fromRGB(140, 146, 156)
local function font(w)
	local ok, f = pcall(function()
		return Font.new("rbxasset://fonts/families/Oswald.json", w)
	end)
	return ok and f or Font.fromEnum(Enum.Font.GothamBlack)
end
local HEAVY, MEDIUM = font(Enum.FontWeight.Bold), font(Enum.FontWeight.Medium)

local gui = Instance.new("ScreenGui")
gui.Name = "LegendSelect"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 20
gui.Enabled = false
gui.Parent = player:WaitForChild("PlayerGui")

local function new(class, parent, props)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do
		o[k] = v
	end
	o.Parent = parent
	return o
end
local function text(parent, props)
	local t = new("TextLabel", parent, { BackgroundTransparency = 1, TextColor3 = WHITE, FontFace = MEDIUM, TextXAlignment = Enum.TextXAlignment.Left })
	for k, v in pairs(props) do
		t[k] = v
	end
	return t
end

local bg = new("Frame", gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(6, 8, 12), BackgroundTransparency = 0.08, BorderSizePixel = 0 })
local glow = new("Frame", bg, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.42), Size = UDim2.fromScale(0.9, 0.9), BackgroundColor3 = Config.SIDE_COLORS.Attackers, BorderSizePixel = 0 })
new("UIGradient", glow, { Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.82), NumberSequenceKeypoint.new(0.5, 0.92), NumberSequenceKeypoint.new(1, 1) }), Rotation = 90 })
new("UICorner", glow, { CornerRadius = UDim.new(1, 0) })

text(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 40), Size = UDim2.fromOffset(700, 50), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 46, Text = "SELECT YOUR LEGEND" })
local timer = text(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 92), Size = UDim2.fromOffset(300, 30), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 28, TextColor3 = Config.SIDE_COLORS.Attackers, Text = "25" })
local sideLine = text(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 124), Size = UDim2.fromOffset(500, 20), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 15, TextColor3 = DIM, Text = "" })

-- big preview (centre)
local preview = new("Frame", gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 160), Size = UDim2.fromOffset(560, 300), BackgroundTransparency = 1 })
local pEmoji = text(preview, { Size = UDim2.fromOffset(560, 110), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 100, Text = "" })
local pName = text(preview, { Position = UDim2.fromOffset(0, 110), Size = UDim2.fromOffset(560, 64), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 62, Text = "" })
local pRole = text(preview, { Position = UDim2.fromOffset(0, 172), Size = UDim2.fromOffset(560, 20), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 16, TextColor3 = DIM, Text = "" })
local pAb = {}
for k = 1, 2 do
	local x = (k - 1) * 284
	local box = new("Frame", preview, { Position = UDim2.fromOffset(x, 204), Size = UDim2.fromOffset(276, 92), BackgroundColor3 = Color3.fromRGB(14, 17, 24), BackgroundTransparency = 0.15, BorderSizePixel = 0 })
	local n = text(box, { Position = UDim2.fromOffset(12, 8), Size = UDim2.fromOffset(252, 20), FontFace = HEAVY, TextSize = 17, Text = "" })
	local d = text(box, { Position = UDim2.fromOffset(12, 30), Size = UDim2.fromOffset(252, 56), TextSize = 13, TextWrapped = true, TextYAlignment = Enum.TextYAlignment.Top, TextColor3 = Color3.fromRGB(190, 196, 206), Text = "" })
	pAb[k] = { name = n, desc = d }
end

-- legend tiles (bottom)
local row = new("Frame", gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -110), Size = UDim2.fromOffset(5 * 128, 140), BackgroundTransparency = 1 })
new("UIListLayout", row, { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8), HorizontalAlignment = Enum.HorizontalAlignment.Center })
local tiles = {}
local hovered = nil
for i, id in ipairs(Operators.order) do
	local op = Operators.list[id]
	local t = new("TextButton", row, { LayoutOrder = i, Size = UDim2.fromOffset(120, 140), BackgroundColor3 = Color3.fromRGB(16, 19, 26), BorderSizePixel = 0, AutoButtonColor = false, Text = "" })
	local stroke = new("UIStroke", t, { Color = Color3.fromRGB(50, 55, 66), Thickness = 2 })
	new("Frame", t, { Size = UDim2.new(1, 0, 0, 5), BackgroundColor3 = op.color, BorderSizePixel = 0 })
	text(t, { Position = UDim2.fromOffset(0, 12), Size = UDim2.new(1, 0, 0, 56), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 48, Text = op.emoji })
	text(t, { Position = UDim2.fromOffset(0, 74), Size = UDim2.new(1, 0, 0, 24), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 19, Text = string.upper(id), TextColor3 = op.color })
	local owner = text(t, { Position = UDim2.fromOffset(4, 104), Size = UDim2.new(1, -8, 0, 28), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 12, TextWrapped = true, TextColor3 = DIM, Text = "" })
	local shade = new("Frame", t, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 1, BorderSizePixel = 0, ZIndex = 3 })
	t.Activated:Connect(function()
		hovered = id
		remotes.PickLegend:FireServer(id, false)
	end)
	tiles[id] = { stroke = stroke, owner = owner, shade = shade, color = op.color }
end

local lockBtn = new("TextButton", gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -34), Size = UDim2.fromOffset(300, 60), BackgroundColor3 = Config.SIDE_COLORS.Attackers, BorderSizePixel = 0, FontFace = HEAVY, TextSize = 30, TextColor3 = Color3.fromRGB(12, 14, 20), Text = "LOCK IN", AutoButtonColor = true })
new("UICorner", lockBtn, { CornerRadius = UDim.new(0, 6) })
lockBtn.Activated:Connect(function()
	if hovered then
		remotes.PickLegend:FireServer(hovered, true)
	end
end)

-- your team (left)
local teamFrame = new("Frame", gui, { Position = UDim2.new(0, 40, 0, 170), Size = UDim2.fromOffset(260, 330), BackgroundTransparency = 1 })
text(teamFrame, { Size = UDim2.fromOffset(260, 24), FontFace = HEAVY, TextSize = 20, Text = "YOUR TEAM" })
local teamRows = {}
for i = 1, Config.TEAM_SIZE do
	teamRows[i] = text(teamFrame, { Position = UDim2.fromOffset(0, 32 + (i - 1) * 54), Size = UDim2.fromOffset(260, 48), TextSize = 17, RichText = true, Text = "" })
end

-- map vote (right): one vote per player, the most votes picks the map; a tie keeps the rotation's pick
local voteFrame = new("Frame", gui, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -40, 0, 170), Size = UDim2.fromOffset(260, 330), BackgroundTransparency = 1 })
text(voteFrame, { Size = UDim2.fromOffset(260, 24), FontFace = HEAVY, TextSize = 20, Text = "MAP VOTE" })
text(voteFrame, { Position = UDim2.fromOffset(0, 24), Size = UDim2.fromOffset(260, 18), TextSize = 13, TextColor3 = DIM, Text = "Vote before you lock in. Tie keeps the current map." })
local voteRows = {}
local voteOptionsKey = nil
local function buildVoteRows(key: string)
	for _, r in pairs(voteRows) do
		r.button:Destroy()
	end
	voteRows = {}
	local i = 0
	for name in string.gmatch(key, "[^,]+") do
		i += 1
		local b = new("TextButton", voteFrame, { Position = UDim2.fromOffset(0, 52 + (i - 1) * 74), Size = UDim2.fromOffset(260, 66), BackgroundColor3 = Color3.fromRGB(16, 19, 26), BorderSizePixel = 0, AutoButtonColor = true, Text = "" })
		local stroke = new("UIStroke", b, { Color = Color3.fromRGB(50, 55, 66), Thickness = 2 })
		text(b, { Position = UDim2.fromOffset(12, 6), Size = UDim2.fromOffset(170, 28), FontFace = HEAVY, TextSize = 24, Text = string.upper(name) })
		local blurb = text(b, { Position = UDim2.fromOffset(12, 36), Size = UDim2.fromOffset(236, 22), TextSize = 13, TextColor3 = DIM, Text = state:GetAttribute("MapBlurb_" .. name) or "" })
		local count = text(b, { Position = UDim2.fromOffset(150, 8), Size = UDim2.fromOffset(98, 24), TextXAlignment = Enum.TextXAlignment.Right, FontFace = HEAVY, TextSize = 18, Text = "" })
		b.Activated:Connect(function()
			remotes:WaitForChild("VoteMap"):FireServer(name)
		end)
		voteRows[name] = { button = b, stroke = stroke, count = count, blurb = blurb }
	end
end

local function picksFor(squad)
	local raw = state:GetAttribute("Picks")
	local ok, t = pcall(function()
		return HttpService:JSONDecode(raw or "{}")
	end)
	return ok and t[tostring(squad)] or {}
end

RunService.RenderStepped:Connect(function()
	local phase = state:GetAttribute("Phase")
	local show = phase == "Select" and player:GetAttribute("Ready") and player:GetAttribute("Squad") ~= nil
	gui.Enabled = show and true or false
	if not show then
		return
	end
	local squad = player:GetAttribute("Squad")
	local mine = picksFor(squad)
	local locked = player:GetAttribute("Legend")
	local left = math.max(0, (state:GetAttribute("PhaseEnds") or 0) - workspace:GetServerTimeNow())
	timer.Text = string.format("%d", math.ceil(left))
	local side = player:GetAttribute("Side") or "Attackers"
	sideLine.Text = "YOU START ON " .. string.upper(side) .. "   ·   ONE OF EACH LEGEND PER TEAM"
	glow.BackgroundColor3 = Config.SIDE_COLORS[side]

	if not hovered then
		hovered = player:GetAttribute("SelectedOperator") or Operators.default
		if mine[hovered] and mine[hovered] ~= player.Name then
			hovered = nil
			for _, id in ipairs(Operators.order) do
				if not mine[id] then
					hovered = id
					break
				end
			end
		end
	end
	local show_id = locked or hovered
	local op = show_id and Operators.list[show_id]
	if op then
		pEmoji.Text = op.emoji
		pName.Text = string.upper(op.id)
		pName.TextColor3 = op.color
		pRole.Text = string.upper(op.role)
		for k = 1, 2 do
			local ab = op.abilities[k]
			pAb[k].name.Text = (k == 1 and "Q   " or "F   ") .. string.upper(ab.name)
			pAb[k].desc.Text = ab.desc .. "  (" .. ab.charges .. " per round)"
		end
	end

	for id, t in pairs(tiles) do
		local by = mine[id]
		local takenByOther = by ~= nil and by ~= player.Name
		t.shade.BackgroundTransparency = takenByOther and 0.45 or 1
		t.owner.Text = by and ("🔒 " .. by) or ""
		t.stroke.Color = (id == locked or (not locked and id == hovered)) and t.color or Color3.fromRGB(50, 55, 66)
		t.stroke.Thickness = (id == show_id) and 3 or 2
	end
	local hoveredTaken = hovered and mine[hovered] and mine[hovered] ~= player.Name
	lockBtn.Text = locked and ("LOCKED: " .. string.upper(locked)) or (hoveredTaken and "TAKEN" or "LOCK IN")
	lockBtn.BackgroundColor3 = locked and Color3.fromRGB(70, 200, 120) or (hoveredTaken and Color3.fromRGB(70, 74, 84) or Config.SIDE_COLORS.Attackers)

	-- map vote
	local optKey = state:GetAttribute("MapOptions")
	if type(optKey) == "string" and optKey ~= voteOptionsKey then
		voteOptionsKey = optKey
		buildVoteRows(optKey)
	end
	local tally = {}
	for _, p in ipairs(Players:GetPlayers()) do
		local v = p:GetAttribute("MapVote")
		if type(v) == "string" and p:GetAttribute("Ready") then
			tally[v] = (tally[v] or 0) + 1
		end
	end
	local myVote = player:GetAttribute("MapVote")
	local current = state:GetAttribute("Map")
	for name, r in pairs(voteRows) do
		local n = tally[name] or 0
		r.count.Text = n == 1 and "1 VOTE" or (n .. " VOTES")
		r.count.TextColor3 = n > 0 and Color3.fromRGB(255, 214, 90) or DIM
		r.stroke.Color = name == myVote and Color3.fromRGB(255, 214, 90) or Color3.fromRGB(50, 55, 66)
		r.stroke.Thickness = name == myVote and 3 or 2
		local blurb = state:GetAttribute("MapBlurb_" .. name) or ""
		r.blurb.Text = name == current and (blurb .. "  ·  current") or blurb
	end

	-- teammates: players first (their hover or lock), then bots for the remaining slots
	local mates = {}
	for _, p in ipairs(Players:GetPlayers()) do
		if p:GetAttribute("Squad") == squad and p:GetAttribute("Ready") then
			table.insert(mates, p)
		end
	end
	for i = 1, Config.TEAM_SIZE do
		local p = mates[i]
		if p then
			local l = p:GetAttribute("Legend")
			local h = p:GetAttribute("Hover")
			local o = Operators.list[l or h or ""]
			local status = l and ("<b>" .. string.upper(l) .. "</b>  🔒") or (o and (string.upper(o.id) .. "  · picking") or "picking…")
			teamRows[i].Text = (p == player and "YOU" or p.DisplayName) .. "\n" .. (o and o.emoji .. "  " or "") .. status
		else
			teamRows[i].Text = '<font color="#8c929c">BOT\nfills a free legend</font>'
		end
	end
end)
