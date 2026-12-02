-- FIVE STACK main menu: live 3D backdrop (MenuStage), left menu, level/XP, starter missions, career stats.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Operators = require(ReplicatedStorage.Shared:WaitForChild("Operators"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local UIKit = require(ReplicatedStorage.Shared:WaitForChild("UIKit"))

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera
local ORANGE, CYAN = Config.SIDE_COLORS.Attackers, Config.SIDE_COLORS.Defenders
local WHITE = Color3.fromRGB(236, 232, 225)
local DIM = Color3.fromRGB(150, 156, 166)

local function font(weight)
	local ok, f = pcall(function()
		return Font.new("rbxasset://fonts/families/Oswald.json", weight or Enum.FontWeight.Bold)
	end)
	return ok and f or Font.fromEnum(Enum.Font.GothamBlack)
end
local HEAVY, MEDIUM = font(Enum.FontWeight.Bold), font(Enum.FontWeight.Medium)

local gui = Instance.new("ScreenGui")
gui.Name = "MainMenu"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 10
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

-- left shade so the menu reads over the 3D scene
local shade = new("Frame", gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(6, 8, 12), BorderSizePixel = 0 })
new("UIGradient", shade, { Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.12), NumberSequenceKeypoint.new(0.42, 0.75), NumberSequenceKeypoint.new(0.7, 1), NumberSequenceKeypoint.new(1, 0.55) }) })
local topShade = new("Frame", gui, { Size = UDim2.new(1, 0, 0, 90), BackgroundColor3 = Color3.fromRGB(6, 8, 12), BorderSizePixel = 0 })
new("UIGradient", topShade, { Rotation = 90, Transparency = NumberSequence.new(0.35, 1) })

-- logo
local logo = text(gui, { Position = UDim2.fromOffset(36, 70), Size = UDim2.fromOffset(420, 46), FontFace = HEAVY, TextSize = 44, RichText = true,
	Text = string.format('<font color="#%s">FIVE</font> STACK', ORANGE:ToHex()) })
text(gui, { Position = UDim2.fromOffset(38, 116), Size = UDim2.fromOffset(420, 18), TextSize = 14, TextColor3 = DIM, Text = "SEASON 1   ///   EARLY ACCESS" })

-- top right: level + xp
local lvlBox = new("Frame", gui, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -30, 0, 22), Size = UDim2.fromOffset(250, 44), BackgroundTransparency = 1 })
local lvl = text(lvlBox, { Size = UDim2.fromOffset(110, 26), FontFace = HEAVY, TextSize = 24, Text = "LEVEL 1" })
local xpText = text(lvlBox, { Position = UDim2.fromOffset(110, 4), Size = UDim2.fromOffset(140, 20), TextSize = 14, TextColor3 = DIM, TextXAlignment = Enum.TextXAlignment.Right, Text = "0 / 1000 XP" })
local rewardText = text(lvlBox, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, 0, 0, 42), Size = UDim2.fromOffset(420, 18), TextSize = 13, TextColor3 = Color3.fromRGB(255, 210, 90), TextXAlignment = Enum.TextXAlignment.Right, Text = "" })
local xpBg = new("Frame", lvlBox, { Position = UDim2.fromOffset(0, 32), Size = UDim2.fromOffset(250, 4), BackgroundColor3 = Color3.fromRGB(50, 54, 62), BorderSizePixel = 0 })
local xpBar = new("Frame", xpBg, { Size = UDim2.fromScale(0, 1), BackgroundColor3 = CYAN, BorderSizePixel = 0 })

-- left menu
local menu = new("Frame", gui, { Position = UDim2.new(0, 40, 0.27, 0), Size = UDim2.fromOffset(420, 500), BackgroundTransparency = 1 })
new("UIListLayout", menu, { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder })

local toast = text(gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -40), Size = UDim2.fromOffset(500, 30), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 20, FontFace = HEAVY, Text = "", TextTransparency = 1 })
local function showToast(msg)
	toast.Text = msg
	toast.TextTransparency = 0
	TweenService:Create(toast, TweenInfo.new(2.5, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0, false, 1.2), { TextTransparency = 1 }):Play()
end

local career -- forward
local opsPanel -- forward
local function item(order, label, size, onClick, color)
	local holder = new("TextButton", menu, { LayoutOrder = order, Size = UDim2.fromOffset(420, size + 8), BackgroundTransparency = 1, Text = "", AutoButtonColor = false })
	-- a drawn diamond (a font glyph can show as an empty square)
	local bullet = new("Frame", holder, { Position = UDim2.fromOffset(2, (size + 8) / 2 - 5), Size = UDim2.fromOffset(10, 10), Rotation = 45, BorderSizePixel = 0, BackgroundColor3 = DIM })
	local t = text(holder, { Position = UDim2.fromOffset(28, 0), Size = UDim2.fromOffset(390, size + 8), FontFace = HEAVY, TextSize = size, Text = label, TextColor3 = color or WHITE })
	local base = t.TextColor3
	holder.MouseEnter:Connect(function()
		TweenService:Create(t, TweenInfo.new(0.15), { Position = UDim2.fromOffset(40, 0), TextColor3 = color and Color3.fromRGB(255, 170, 100) or ORANGE }):Play()
		bullet.BackgroundColor3 = ORANGE
	end)
	holder.MouseLeave:Connect(function()
		TweenService:Create(t, TweenInfo.new(0.15), { Position = UDim2.fromOffset(28, 0), TextColor3 = base }):Play()
		bullet.BackgroundColor3 = DIM
	end)
	holder.Activated:Connect(onClick)
	return holder
end

-- ---------------------------------------------------------------- missions panel (right)
local panel = new("Frame", gui, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -30, 0.52, 0), Size = UDim2.fromOffset(330, 300), BackgroundColor3 = Color3.fromRGB(12, 15, 20), BackgroundTransparency = 0.18, BorderSizePixel = 0 })
new("UIStroke", panel, { Color = Color3.fromRGB(60, 66, 78), Thickness = 1 })
text(panel, { Position = UDim2.fromOffset(16, 12), Size = UDim2.fromOffset(300, 22), FontFace = HEAVY, TextSize = 18, Text = "STARTER MISSIONS" })
text(panel, { Position = UDim2.fromOffset(16, 34), Size = UDim2.fromOffset(300, 16), TextSize = 13, TextColor3 = CYAN, Text = "Complete them to earn XP and level up" })
local rows = {}
for i, m in ipairs(Config.MISSIONS) do
	local y = 62 + (i - 1) * 58
	local name = text(panel, { Position = UDim2.fromOffset(16, y), Size = UDim2.fromOffset(220, 18), TextSize = 15, Text = "🏅  " .. m.text })
	local prog = text(panel, { Position = UDim2.fromOffset(200, y), Size = UDim2.fromOffset(60, 18), TextSize = 14, TextXAlignment = Enum.TextXAlignment.Right, Text = "0 / " .. m.goal })
	text(panel, { Position = UDim2.fromOffset(262, y), Size = UDim2.fromOffset(56, 18), TextSize = 13, TextColor3 = Color3.fromRGB(120, 255, 170), TextXAlignment = Enum.TextXAlignment.Right, Text = "+" .. m.xp .. "XP" })
	local bg = new("Frame", panel, { Position = UDim2.fromOffset(16, y + 26), Size = UDim2.fromOffset(298, 4), BackgroundColor3 = Color3.fromRGB(46, 50, 58), BorderSizePixel = 0 })
	local bar = new("Frame", bg, { Size = UDim2.fromScale(0, 1), BackgroundColor3 = ORANGE, BorderSizePixel = 0 })
	rows[m.id] = { mission = m, prog = prog, bar = bar, name = name }
end

-- party chip (bottom-left)
local party = new("Frame", gui, { AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 30, 1, -24), Size = UDim2.fromOffset(360, 40), BackgroundColor3 = Color3.fromRGB(12, 15, 20), BackgroundTransparency = 0.25, BorderSizePixel = 0 })
text(party, { Position = UDim2.fromOffset(14, 0), Size = UDim2.fromOffset(340, 40), TextSize = 15, Text = "PARTY   " .. string.upper(player.DisplayName) .. "   ·   bots fill the other spots" })

-- ---------------------------------------------------------------- career overlay
career = new("Frame", gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(460, 330), BackgroundColor3 = Color3.fromRGB(10, 13, 18), BackgroundTransparency = 0.08, BorderSizePixel = 0, Visible = false, ZIndex = 5 })
new("UIStroke", career, { Color = ORANGE, Thickness = 1 })
text(career, { Position = UDim2.fromOffset(22, 14), Size = UDim2.fromOffset(300, 34), FontFace = HEAVY, TextSize = 30, Text = "CAREER", ZIndex = 6 })
UIKit.closeButton(career, function()
	career.Visible = false
end, { size = 32, inset = 14, zIndex = 6 })
local statLabels = {}
local STATS = { { "Kills", "ELIMINATIONS" }, { "Deaths", "DEATHS" }, { "Headshots", "HEADSHOTS" }, { "RoundsWon", "ROUNDS WON" }, { "MatchesPlayed", "MATCHES" }, { "MatchesWon", "MATCHES WON" } }
for i, s in ipairs(STATS) do
	local col, row = (i - 1) % 3, (i - 1) // 3
	local x, y = 22 + col * 142, 70 + row * 110
	statLabels[s[1]] = text(career, { Position = UDim2.fromOffset(x, y), Size = UDim2.fromOffset(130, 50), FontFace = HEAVY, TextSize = 44, Text = "0", ZIndex = 6 })
	text(career, { Position = UDim2.fromOffset(x, y + 50), Size = UDim2.fromOffset(130, 18), TextSize = 13, TextColor3 = DIM, Text = s[2], ZIndex = 6 })
end
local kd = text(career, { Position = UDim2.fromOffset(22, 296), Size = UDim2.fromOffset(400, 20), TextSize = 15, TextColor3 = CYAN, Text = "", ZIndex = 6 })

-- ---------------------------------------------------------------- operators screen
opsPanel = new("Frame", gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.54), Size = UDim2.new(0, 1180, 0, 470), BackgroundColor3 = Color3.fromRGB(8, 10, 15), BackgroundTransparency = 0.06, BorderSizePixel = 0, Visible = false, ZIndex = 8 })
new("UIStroke", opsPanel, { Color = Color3.fromRGB(70, 76, 90), Thickness = 1 })
new("UISizeConstraint", opsPanel, { MaxSize = Vector2.new(1180, 470) })
text(opsPanel, { Position = UDim2.fromOffset(26, 14), Size = UDim2.fromOffset(400, 40), FontFace = HEAVY, TextSize = 34, Text = "LEGENDS", ZIndex = 9 })
text(opsPanel, { Position = UDim2.fromOffset(28, 52), Size = UDim2.fromOffset(600, 18), TextSize = 14, TextColor3 = DIM, Text = "Choose your favourite legend. You lock in your legend before each match: one of each per team.   Q = ability 1 · F = ability 2", ZIndex = 9 })
UIKit.closeButton(opsPanel, function()
	opsPanel.Visible = false
end, { size = 34, inset = 14, zIndex = 9 })
local cardsFrame = new("ScrollingFrame", opsPanel, { Position = UDim2.fromOffset(20, 84), Size = UDim2.new(1, -40, 1, -100), BackgroundTransparency = 1, BorderSizePixel = 0, ScrollingDirection = Enum.ScrollingDirection.X, CanvasSize = UDim2.fromOffset(5 * 226, 0), ScrollBarThickness = 4, ZIndex = 9 })
new("UIListLayout", cardsFrame, { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 14), SortOrder = Enum.SortOrder.LayoutOrder })
local cards = {}
for i, id in ipairs(Operators.order) do
	local op = Operators.list[id]
	local card = new("TextButton", cardsFrame, { LayoutOrder = i, Size = UDim2.fromOffset(212, 360), BackgroundColor3 = Color3.fromRGB(16, 19, 26), BorderSizePixel = 0, AutoButtonColor = false, Text = "", ZIndex = 10 })
	local stroke = new("UIStroke", card, { Color = Color3.fromRGB(50, 55, 66), Thickness = 2 })
	new("Frame", card, { Size = UDim2.new(1, 0, 0, 6), BackgroundColor3 = op.color, BorderSizePixel = 0, ZIndex = 11 })
	text(card, { Position = UDim2.fromOffset(0, 16), Size = UDim2.new(1, 0, 0, 64), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 56, Text = op.emoji, ZIndex = 11 })
	text(card, { Position = UDim2.fromOffset(14, 86), Size = UDim2.new(1, -28, 0, 34), FontFace = HEAVY, TextSize = 30, Text = string.upper(op.id), TextColor3 = op.color, ZIndex = 11 })
	text(card, { Position = UDim2.fromOffset(14, 120), Size = UDim2.new(1, -28, 0, 16), TextSize = 13, TextColor3 = DIM, Text = string.upper(op.role), ZIndex = 11 })
	for k, ab in ipairs(op.abilities) do
		local y = 148 + (k - 1) * 92
		text(card, { Position = UDim2.fromOffset(14, y), Size = UDim2.new(1, -28, 0, 18), FontFace = HEAVY, TextSize = 16, Text = (k == 1 and "Q  " or "F  ") .. string.upper(ab.name), ZIndex = 11 })
		text(card, { Position = UDim2.fromOffset(14, y + 20), Size = UDim2.new(1, -28, 0, 64), TextSize = 13, TextWrapped = true, TextYAlignment = Enum.TextYAlignment.Top, TextColor3 = Color3.fromRGB(190, 196, 206), Text = ab.desc .. "  (" .. ab.charges .. "/round)", ZIndex = 11 })
	end
	local pick = text(card, { Position = UDim2.new(0, 14, 1, -32), Size = UDim2.new(1, -28, 0, 22), FontFace = HEAVY, TextSize = 18, TextXAlignment = Enum.TextXAlignment.Center, Text = "SELECT", ZIndex = 11 })
	card.Activated:Connect(function()
		remotes.SelectOperator:FireServer(id)
		showToast(op.emoji .. "  " .. string.upper(id) .. " IS YOUR FAVOURITE")
	end)
	cards[id] = { stroke = stroke, pick = pick, color = op.color }
end
local opChip = text(gui, { AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 30, 1, -70), Size = UDim2.fromOffset(360, 22), FontFace = HEAVY, TextSize = 18, Text = "" })

-- ---------------------------------------------------------------- live values
local function refresh()
	lvl.Text = "LEVEL " .. (player:GetAttribute("Level") or 1)
	local title, glow = Config.rewardsAt(player:GetAttribute("Level") or 1)
	local nextR = nil
	for _, r in ipairs(Config.REWARDS) do
		if r.level > (player:GetAttribute("Level") or 1) then
			nextR = r
			break
		end
	end
	rewardText.Text = (title and string.upper(title.name) or "NO TITLE YET")
		.. (glow and ("  ·  " .. string.upper(glow.name)) or "")
		.. (nextR and ("   NEXT: " .. string.upper(nextR.name) .. " AT LV " .. nextR.level) or "")
	local per = player:GetAttribute("XPPerLevel") or 1000
	local cur = player:GetAttribute("LevelXP") or 0
	xpText.Text = cur .. " / " .. per .. " XP"
	xpBar.Size = UDim2.fromScale(math.clamp(cur / per, 0, 1), 1)
	for _, r in pairs(rows) do
		local m = r.mission
		local done = player:GetAttribute("Mission_" .. m.id) == "done"
		local v = math.min(player:GetAttribute("Stat" .. m.stat) or 0, m.goal)
		if done then
			v = m.goal
		end
		r.prog.Text = v .. " / " .. m.goal
		r.bar.Size = UDim2.fromScale(v / m.goal, 1)
		r.bar.BackgroundColor3 = done and Color3.fromRGB(120, 255, 170) or ORANGE
		r.name.TextColor3 = done and DIM or WHITE
	end
	local sel = player:GetAttribute("SelectedOperator") or Operators.default
	for id, c in pairs(cards) do
		c.stroke.Color = id == sel and c.color or Color3.fromRGB(50, 55, 66)
		c.pick.Text = id == sel and "⭐ FAVOURITE" or "SET FAVOURITE"
		c.pick.TextColor3 = id == sel and c.color or WHITE
	end
	local selOp = Operators.list[sel]
	opChip.Text = selOp and ("FAVOURITE LEGEND   " .. selOp.emoji .. "  " .. string.upper(sel)) or ""
	opChip.TextColor3 = selOp and selOp.color or WHITE
	for key, l in pairs(statLabels) do
		l.Text = tostring(player:GetAttribute("Stat" .. key) or 0)
	end
	local k, d = player:GetAttribute("StatKills") or 0, player:GetAttribute("StatDeaths") or 0
	kd.Text = string.format("K/D %.2f   ·   saved to your account", k / math.max(d, 1))
end
player.AttributeChanged:Connect(refresh)
refresh()

-- ---------------------------------------------------------------- camera on the stage
local inMenu = true
local function stageCamera()
	local stage = workspace:WaitForChild("MenuStage", 30)
	local mark = stage and stage:WaitForChild("CameraMark", 10)
	if not mark then
		return
	end
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = 48
	local t0 = os.clock()
	local conn
	conn = RunService.RenderStepped:Connect(function()
		if not inMenu then
			conn:Disconnect()
			return
		end
		local t = os.clock() - t0
		camera.CFrame = mark.CFrame * CFrame.new(math.sin(t * 0.17) * 1.6, math.sin(t * 0.11) * 0.35, math.sin(t * 0.07) * 0.8)
			* CFrame.Angles(math.sin(t * 0.09) * 0.01, math.sin(t * 0.13) * 0.035, 0)
	end)
end
task.spawn(stageCamera)

local function setHud(on)
	local hud = player.PlayerGui:FindFirstChild("FiveStackHUD")
	if hud then
		hud.Enabled = on
	end
end
task.spawn(function()
	while inMenu do
		setHud(false)
		task.wait(0.5)
	end
end)

-- ---------------------------------------------------------------- menu items
local deploying = text(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(600, 60), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 42, Text = "", Visible = false })

local function play()
	if not inMenu then
		return
	end
	inMenu = false
	for _, o in ipairs(gui:GetChildren()) do
		if o:IsA("GuiObject") and o ~= deploying then
			o.Visible = false
		end
	end
	deploying.Visible = true
	deploying.Text = "DEPLOYING…"
	remotes.Play:FireServer()
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = 70
	camera.CFrame = CFrame.lookAt(Vector3.new(-40, 120, 140), Vector3.new(0, 0, 0)) -- overview of the map until we spawn
	local function onChar(char)
		char:WaitForChild("Humanoid")
		camera.CameraType = Enum.CameraType.Custom
		camera.CameraSubject = char:FindFirstChildOfClass("Humanoid")
		deploying.Visible = false
		setHud(true)
	end
	if player.Character then
		onChar(player.Character)
	end
	player.CharacterAdded:Connect(onChar)
	task.delay(2, function()
		if deploying.Visible then
			deploying.Text = "JOINING THE NEXT ROUND…"
		end
	end)
end

local function soon(name)
	return function()
		showToast(name .. " IS COMING SOON")
	end
end

item(1, "PLAY", 84, play, ORANGE)
item(2, "CAREER", 40, function()
	refresh()
	career.Visible = true
end)
item(3, "SQUAD PASS", 40, soon("SQUAD PASS"))
item(4, "LOADOUT", 40, soon("LOADOUT"))
item(5, "LEGENDS", 40, function()
	career.Visible = false
	opsPanel.Visible = true
end)
item(6, "STORE", 40, soon("THE STORE"))

-- XP pop-ups during the match
local xpPop = text(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 130), Size = UDim2.fromOffset(500, 26), TextXAlignment = Enum.TextXAlignment.Center, FontFace = HEAVY, TextSize = 22, TextColor3 = Color3.fromRGB(120, 255, 170), Text = "", TextTransparency = 1 })
remotes.XP.OnClientEvent:Connect(function(amount, reason, levelUp)
	xpPop.Visible = true
	local unlocked = nil
	if levelUp then
		-- the Level attribute may land a moment after the event
		task.wait(0.2)
		unlocked = Config.rewardFor(player:GetAttribute("Level") or 1)
	end
	xpPop.Text = levelUp and ("LEVEL UP!  +" .. amount .. " XP" .. (unlocked and ("   🎁 UNLOCKED: " .. string.upper(unlocked.name)) or "")) or ("+" .. amount .. " XP   " .. string.upper(reason or ""))
	xpPop.TextTransparency = 0
	TweenService:Create(xpPop, TweenInfo.new(1.2, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0, false, 1.2), { TextTransparency = 1 }):Play()
end)
logo.Visible = true
