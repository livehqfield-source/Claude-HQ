-- FIVE STACK buy menu (buy phase). Full-screen layout: your team's money and guns on the left,
-- weapon columns with real 3D gun previews in the middle, armour, a details panel on the right,
-- and your legend's abilities along the bottom. Hover a tile to see its stats, click to buy.
-- X (or B) closes it for this round; B or the BUY button opens it again.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Weapons = require(Shared:WaitForChild("Weapons"))
local Operators = require(Shared:WaitForChild("Operators"))
local UIKit = require(Shared:WaitForChild("UIKit"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local state = ReplicatedStorage:WaitForChild("GameState")
local previews = ReplicatedStorage:WaitForChild("GunPreviews", 30)
local player = Players.LocalPlayer

local GOLD = Color3.fromRGB(255, 210, 90)
local TEAL = Color3.fromRGB(70, 220, 190)
local TILE = Color3.fromRGB(22, 27, 36)
local TILE_HOVER = Color3.fromRGB(34, 42, 56)
local DIM = Color3.fromRGB(150, 158, 172)
local WHITE = Color3.new(1, 1, 1)
local HEAVY = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Bold)
local BOLD = Font.new("rbxasset://fonts/families/GothamSSm.json", Enum.FontWeight.Bold)

local CATEGORIES = {
	{ title = "PISTOLS", items = { "Glock 19", "Titan 357" } },
	{ title = "SMGS", items = { "Viper-7", "Vector" } },
	{ title = "ASSAULT RIFLES", items = { "M4", "AUG Phantom" } },
	{ title = "SNIPERS", items = { "Titan .50", "Ghost AX" } },
}

local function new(class, parent, props)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do
		o[k] = v
	end
	o.Parent = parent
	return o
end
local function corner(o, r)
	new("UICorner", o, { CornerRadius = UDim.new(0, r or 6) })
end
local function text(parent, props)
	local t = new("TextLabel", parent, { BackgroundTransparency = 1, TextColor3 = WHITE, FontFace = BOLD, TextSize = 14, TextXAlignment = Enum.TextXAlignment.Left })
	for k, v in pairs(props) do
		t[k] = v
	end
	return t
end
local function money(n: number): string
	return "¢" .. tostring(n)
end

-- a 3D gun in a ViewportFrame, side view, barrel pointing left
local function gunView(parent, weapon: string, props)
	local vf = new("ViewportFrame", parent, { BackgroundTransparency = 1, Ambient = Color3.fromRGB(190, 195, 205), LightColor = WHITE, LightDirection = Vector3.new(0.4, -1, -0.6) })
	for k, v in pairs(props) do
		vf[k] = v
	end
	local src = previews and previews:FindFirstChild(weapon)
	if not src then
		return vf
	end
	local model = Instance.new("Model")
	for _, d in ipairs(src:GetDescendants()) do
		if d:IsA("BasePart") then
			local c = d:Clone()
			for _, x in ipairs(c:GetChildren()) do
				if not x:IsA("SpecialMesh") then
					x:Destroy()
				end
			end
			c.Parent = model
		end
	end
	model.Parent = vf
	local cf, size = model:GetBoundingBox()
	local cam = new("Camera", vf, { FieldOfView = 24 })
	local span = math.max(size.Z, size.Y * 2.2, 1)
	local dist = span / (2 * math.tan(math.rad(12))) * 1.08
	cam.CFrame = CFrame.lookAt(cf.Position - Vector3.new(dist, 0, 0), cf.Position)
	vf.CurrentCamera = cam
	return vf
end

-- a drawn shield (fonts have no shield symbol)
local function shieldIcon(parent, size: number, color: Color3, props)
	local f = new("Frame", parent, { BackgroundTransparency = 1, Size = UDim2.fromOffset(size, size * 1.2) })
	for k, v in pairs(props) do
		f[k] = v
	end
	local top = new("Frame", f, { BorderSizePixel = 0, BackgroundColor3 = color, Size = UDim2.new(1, 0, 0.55, 0) })
	corner(top, math.floor(size / 6))
	local d = size * 0.707
	new("Frame", f, { BorderSizePixel = 0, BackgroundColor3 = color, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.55, 0), Size = UDim2.fromOffset(d, d), Rotation = 45 })
	new("Frame", f, { BorderSizePixel = 0, BackgroundColor3 = WHITE, BackgroundTransparency = 0.5, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.12, 0), Size = UDim2.new(0, math.max(2, size / 10), 0.7, 0), ZIndex = 2 })
	return f
end

-- ---------------------------------------------------------------- layout
local gui = new("ScreenGui", player:WaitForChild("PlayerGui"), { Name = "BuyMenu", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 8 })
local shade = new("Frame", gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(4, 6, 10), BackgroundTransparency = 0.35, BorderSizePixel = 0, Visible = false })
local W, H = 1175, 510
local box = new("Frame", shade, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.53), Size = UDim2.fromOffset(W, H), BackgroundTransparency = 1 })
local scale = new("UIScale", box)

-- header: title, countdown, your money (top right), close X
text(box, { Position = UDim2.fromOffset(0, 0), Size = UDim2.fromOffset(300, 34), FontFace = HEAVY, TextSize = 30, Text = "BUY" })
local timerText = text(box, { Position = UDim2.fromOffset(92, 6), Size = UDim2.fromOffset(300, 26), TextSize = 18, TextColor3 = DIM, Text = "" })
local creditsBig = text(box, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -52, 0, 0), Size = UDim2.fromOffset(300, 34), FontFace = HEAVY, TextSize = 30, TextColor3 = GOLD, TextXAlignment = Enum.TextXAlignment.Right, Text = "" })
local closed = false
UIKit.closeButton(box, function()
	closed = true
end, { size = 36, inset = 0, zIndex = 3 })

-- left: team
local team = new("Frame", box, { Position = UDim2.fromOffset(0, 46), Size = UDim2.fromOffset(230, 450), BackgroundTransparency = 1 })
local teamRows = {}
for i = 1, Config.TEAM_SIZE do
	local h = i == 1 and 96 or 78
	local y = i == 1 and 0 or (104 + (i - 2) * 86)
	local row = new("Frame", team, { Position = UDim2.fromOffset(0, y), Size = UDim2.fromOffset(230, h), BackgroundColor3 = TILE, BackgroundTransparency = 0.1, BorderSizePixel = 0, Visible = false })
	corner(row)
	local stroke = new("UIStroke", row, { Color = TEAL, Thickness = 1, Transparency = i == 1 and 0.2 or 1 })
	local name = text(row, { Position = UDim2.fromOffset(12, 8), Size = UDim2.fromOffset(140, 20), TextSize = 15, FontFace = HEAVY, TextTruncate = Enum.TextTruncate.AtEnd })
	local cash = text(row, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 8), Size = UDim2.fromOffset(80, 20), TextSize = 15, TextColor3 = GOLD, TextXAlignment = Enum.TextXAlignment.Right })
	local gun = text(row, { Position = UDim2.fromOffset(12, h - 28), Size = UDim2.fromOffset(150, 18), TextSize = 12, TextColor3 = DIM })
	local shield = shieldIcon(row, 12, Color3.fromRGB(110, 200, 255), { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -12, 1, -10), Visible = false })
	local legend = text(row, { Position = UDim2.fromOffset(12, 30), Size = UDim2.fromOffset(200, 18), TextSize = 12, TextColor3 = DIM })
	teamRows[i] = { row = row, name = name, cash = cash, gun = gun, shield = shield, legend = legend, stroke = stroke }
end

-- detail panel (right)
local detail = new("Frame", box, { Position = UDim2.fromOffset(W - 200, 46), Size = UDim2.fromOffset(200, 450), BackgroundColor3 = TILE, BackgroundTransparency = 0.1, BorderSizePixel = 0 })
corner(detail)
local detailArt = new("Frame", detail, { Position = UDim2.fromOffset(10, 10), Size = UDim2.fromOffset(180, 110), BackgroundTransparency = 1 })
local detailName = text(detail, { Position = UDim2.fromOffset(14, 128), Size = UDim2.fromOffset(172, 26), FontFace = HEAVY, TextSize = 22 })
local detailKind = text(detail, { Position = UDim2.fromOffset(14, 154), Size = UDim2.fromOffset(172, 16), TextSize = 12, TextColor3 = DIM })
local detailStats = text(detail, { Position = UDim2.fromOffset(14, 176), Size = UDim2.fromOffset(172, 210), TextSize = 13, TextYAlignment = Enum.TextYAlignment.Top, RichText = true, TextWrapped = true })
local buyBtn = new("TextButton", detail, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -12), Size = UDim2.fromOffset(176, 44), BackgroundColor3 = TEAL, AutoButtonColor = true, FontFace = HEAVY, TextSize = 18, TextColor3 = Color3.fromRGB(10, 14, 20), Text = "BUY" })
corner(buyBtn)

-- weapon columns
local tiles = {}
local selected = "M4"
local function setSelected(item)
	selected = item
end
local function purchase(item)
	selected = item
	remotes.Buy:FireServer(item)
end
local function makeTile(parent, item, pos: UDim2, size: Vector2)
	local cost = item == "Armor" and Config.ARMOR_COST or Weapons.list[item].cost
	local t = new("TextButton", parent, { Position = pos, Size = UDim2.fromOffset(size.X, size.Y), BackgroundColor3 = TILE, BackgroundTransparency = 0.1, AutoButtonColor = false, Text = "", BorderSizePixel = 0 })
	corner(t)
	local stroke = new("UIStroke", t, { Color = TEAL, Thickness = 2, Transparency = 1, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
	if item == "Armor" then
		shieldIcon(t, 44, Color3.fromRGB(110, 200, 255), { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.42, 0) })
	else
		gunView(t, item, { Position = UDim2.fromOffset(8, 6), Size = UDim2.new(1, -16, 1, -40) })
	end
	local price = text(t, { Position = UDim2.new(0, 10, 1, -34), Size = UDim2.fromOffset(100, 14), TextSize = 12, TextColor3 = GOLD, Text = cost > 0 and money(cost) or "FREE" })
	text(t, { Position = UDim2.new(0, 10, 1, -20), Size = UDim2.new(1, -20, 0, 14), TextSize = 12, FontFace = HEAVY, Text = string.upper(item == "Armor" and "Shields" or item) })
	local owned = text(t, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -8, 0, 6), Size = UDim2.fromOffset(70, 14), TextSize = 11, FontFace = HEAVY, TextColor3 = TEAL, TextXAlignment = Enum.TextXAlignment.Right, Text = "OWNED", Visible = false })
	t.MouseEnter:Connect(function()
		setSelected(item)
	end)
	t.Activated:Connect(function()
		purchase(item)
	end)
	tiles[item] = { button = t, stroke = stroke, owned = owned, price = price, cost = cost }
end

local gridX, colW, gap = 245, 140, 8
for c, cat in ipairs(CATEGORIES) do
	local x = gridX + (c - 1) * (colW + gap)
	local head = new("Frame", box, { Position = UDim2.fromOffset(x, 46), Size = UDim2.fromOffset(colW, 24), BackgroundColor3 = Color3.fromRGB(40, 70, 66), BorderSizePixel = 0 })
	corner(head, 4)
	text(head, { Size = UDim2.fromScale(1, 1), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 13, Text = cat.title })
	for i, item in ipairs(cat.items) do
		makeTile(box, item, UDim2.fromOffset(x, 76 + (i - 1) * 128), Vector2.new(colW, 120))
	end
end
-- armour column
local armorX = gridX + 4 * (colW + gap)
local armorHead = new("Frame", box, { Position = UDim2.fromOffset(armorX, 46), Size = UDim2.fromOffset(120, 24), BackgroundColor3 = Color3.fromRGB(40, 70, 66), BorderSizePixel = 0 })
corner(armorHead, 4)
text(armorHead, { Size = UDim2.fromScale(1, 1), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 13, Text = "ARMOR" })
makeTile(box, "Armor", UDim2.fromOffset(armorX, 76), Vector2.new(120, 120))

-- abilities strip (free, refilled every round)
local abilityHead = new("Frame", box, { Position = UDim2.fromOffset(gridX, 340), Size = UDim2.fromOffset(4 * (colW + gap) + 120, 24), BackgroundColor3 = Color3.fromRGB(40, 70, 66), BorderSizePixel = 0 })
corner(abilityHead, 4)
text(abilityHead, { Size = UDim2.fromScale(1, 1), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 13, Text = "ABILITIES  ·  FREE, REFILLED EVERY ROUND" })
local abilityTiles = {}
for slot = 1, 2 do
	local t = new("Frame", box, { Position = UDim2.fromOffset(gridX + (slot - 1) * 358, 370), Size = UDim2.fromOffset(350, 126), BackgroundColor3 = TILE, BackgroundTransparency = 0.1, BorderSizePixel = 0 })
	corner(t)
	new("UIStroke", t, { Color = TEAL, Thickness = 1, Transparency = 0.5 })
	local key = text(t, { Position = UDim2.fromOffset(14, 10), Size = UDim2.fromOffset(40, 40), FontFace = HEAVY, TextSize = 34, TextColor3 = TEAL, Text = slot == 1 and "Q" or "F" })
	local name = text(t, { Position = UDim2.fromOffset(64, 12), Size = UDim2.fromOffset(270, 22), FontFace = HEAVY, TextSize = 17 })
	local desc = text(t, { Position = UDim2.fromOffset(64, 36), Size = UDim2.fromOffset(276, 52), TextSize = 12, TextColor3 = DIM, TextWrapped = true, TextYAlignment = Enum.TextYAlignment.Top })
	local charges = text(t, { Position = UDim2.fromOffset(14, 96), Size = UDim2.fromOffset(320, 20), TextSize = 14, FontFace = HEAVY, TextColor3 = TEAL })
	abilityTiles[slot] = { key = key, name = name, desc = desc, charges = charges }
end

-- reopen button + B key
local reopen = new("TextButton", gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 160), Size = UDim2.fromOffset(140, 34), BackgroundColor3 = Color3.fromRGB(24, 30, 42), TextColor3 = GOLD, FontFace = HEAVY, TextSize = 16, Text = "BUY  (B)", Visible = false })
corner(reopen, 8)
reopen.Activated:Connect(function()
	closed = false
end)
buyBtn.Activated:Connect(function()
	purchase(selected)
end)
UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.KeyCode == Enum.KeyCode.B then
		closed = not closed
	end
end)

-- ---------------------------------------------------------------- live values
local shownDetail = nil
local function showDetail(item)
	shownDetail = item
	detailArt:ClearAllChildren()
	if item == "Armor" then
		shieldIcon(detailArt, 64, Color3.fromRGB(110, 200, 255), { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5) })
		detailName.Text = "SHIELDS"
		detailKind.Text = "ARMOR"
		detailStats.Text = string.format("Absorbs half of the damage you take until <b>%d</b> damage has been soaked up.\n\nLasts until you die.\n\nPrice: <font color=\"#FFD25A\">%s</font>", Config.ARMOR_POINTS, money(Config.ARMOR_COST))
		return
	end
	local w = Weapons.list[item]
	gunView(detailArt, item, { Size = UDim2.fromScale(1, 1) })
	detailName.Text = string.upper(item)
	detailKind.Text = string.upper(w.category) .. (w.auto and "  ·  FULL AUTO" or "  ·  SEMI AUTO") .. (w.zoom and "  ·  SCOPE" or "")
	detailStats.Text = string.format(
		"<i>%s</i>\n\nDamage  <b>%d</b>%s\nHeadshot  <b>x%.1f</b>\nFire rate  <b>%.1f</b>/s\nMagazine  <b>%d</b>\nReload  <b>%.1f s</b>\nRange  <b>%dm</b>\n\nPrice: <font color=\"#FFD25A\">%s</font>",
		w.blurb, w.damage, w.pellets > 1 and (" x" .. w.pellets) or "", w.headMultiplier, w.fireRate, w.magazine, w.reloadTime, math.floor(w.range / 3.5), w.cost > 0 and money(w.cost) or "FREE")
end

local function teamList()
	local side = player:GetAttribute("Side")
	local list = { { kind = "me", p = player } }
	for _, p in ipairs(Players:GetPlayers()) do
		if p ~= player and p:GetAttribute("Side") == side then
			table.insert(list, { kind = "player", p = p })
		end
	end
	for _, m in ipairs(workspace:GetChildren()) do
		if m:IsA("Model") and m:GetAttribute("Bot") and m:GetAttribute("Side") == side then
			table.insert(list, { kind = "bot", m = m })
		end
	end
	return list
end

local function primaryOfBot(m: Model): string?
	for _, t in ipairs(m:GetChildren()) do
		local w = t:IsA("Tool") and Weapons.list[t:GetAttribute("Weapon") or ""]
		if w and w.slot == "primary" then
			return w.name
		end
	end
	return nil
end

RunService.RenderStepped:Connect(function()
	local phase = state:GetAttribute("Phase")
	if phase ~= "Buy" then
		closed = false -- opens again next round
	end
	local alive = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	local open = phase == "Buy" and not closed and alive ~= nil
	shade.Visible = open
	reopen.Visible = phase == "Buy" and closed
	if not open then
		return
	end
	local cam = workspace.CurrentCamera
	local vp = cam and cam.ViewportSize or Vector2.new(1280, 720)
	scale.Scale = math.min(1, (vp.X - 32) / W, (vp.Y - 60) / H)

	local credits = player:GetAttribute("Credits") or 0
	creditsBig.Text = money(credits)
	local left = math.max(0, (state:GetAttribute("PhaseEnds") or 0) - workspace:GetServerTimeNow())
	timerText.Text = string.format("BUY PHASE  0:%02d", math.ceil(left))

	-- tiles
	local primary = player:GetAttribute("Primary")
	local secondary = player:GetAttribute("Secondary") or Weapons.DEFAULT_SIDEARM
	local armor = player:GetAttribute("Armor") or 0
	for item, t in pairs(tiles) do
		local isOwned = (item == secondary) or (item == primary) or (item == "Armor" and armor >= Config.ARMOR_POINTS)
		local afford = credits >= t.cost
		t.owned.Visible = isOwned
		t.stroke.Transparency = (isOwned or item == selected) and 0 or 1
		t.stroke.Color = isOwned and TEAL or WHITE
		t.button.BackgroundColor3 = item == selected and TILE_HOVER or TILE
		t.button.BackgroundTransparency = (afford or isOwned) and 0.1 or 0.55
		t.price.TextColor3 = (afford or isOwned) and GOLD or Color3.fromRGB(200, 90, 90)
	end
	if shownDetail ~= selected then
		showDetail(selected)
	end
	local selCost = tiles[selected] and tiles[selected].cost or 0
	local selOwned = selected == secondary or selected == primary or (selected == "Armor" and armor >= Config.ARMOR_POINTS)
	if selOwned then
		buyBtn.Text, buyBtn.BackgroundColor3 = "OWNED", Color3.fromRGB(60, 70, 84)
	elseif credits < selCost then
		buyBtn.Text, buyBtn.BackgroundColor3 = "NEED " .. money(selCost - credits), Color3.fromRGB(120, 60, 60)
	else
		buyBtn.Text, buyBtn.BackgroundColor3 = "BUY  " .. money(selCost), TEAL
	end

	-- team
	local list = teamList()
	for i, r in ipairs(teamRows) do
		local e = list[i]
		r.row.Visible = e ~= nil
		if e then
			local inst = e.p or e.m
			local name = e.p and e.p.DisplayName or (e.m and e.m.Name) or "?"
			local cash = inst:GetAttribute("Credits") or 0
			local gun = e.p and (e.p:GetAttribute("Primary") or e.p:GetAttribute("Secondary") or Weapons.DEFAULT_SIDEARM) or (primaryOfBot(e.m) or Weapons.DEFAULT_SIDEARM)
			local op = Operators.list[(e.p and e.p:GetAttribute("Legend")) or inst:GetAttribute("Operator") or ""]
			r.name.Text = (e.kind == "me" and "YOU" or string.upper(name))
			r.cash.Text = money(cash)
			r.gun.Text = string.upper(gun)
			r.legend.Text = op and (op.emoji .. "  " .. string.upper(op.id)) or ""
			r.shield.Visible = (inst:GetAttribute("Armor") or 0) > 0
		end
	end

	-- abilities
	local op = Operators.list[player:GetAttribute("Legend") or player:GetAttribute("Operator") or ""]
	for slot, a in ipairs(abilityTiles) do
		local ab = op and op.abilities[slot]
		a.name.Text = ab and string.upper(ab.name) or "PICK A LEGEND"
		a.desc.Text = ab and ab.desc or ""
		local n = player:GetAttribute(slot == 1 and "A1Charges" or "A2Charges") or 0
		a.charges.Text = ab and (string.rep("● ", n) .. string.rep("○ ", math.max(0, ab.charges - n)) .. (n >= ab.charges and "  FULL" or "")) or ""
	end
end)
