-- FIVE STACK client: HUD, buy menu, shooting input (mouse + touch), plant/defuse button,
-- kill feed and bullet tracers.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Debris = game:GetService("Debris")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Weapons = require(ReplicatedStorage.Shared:WaitForChild("Weapons"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local UIKit = require(ReplicatedStorage.Shared:WaitForChild("UIKit"))
local state = ReplicatedStorage:WaitForChild("GameState")

local player = Players.LocalPlayer
local mouse = player:GetMouse()
player.CameraMaxZoomDistance = 14
player.CameraMinZoomDistance = 0.5

local ORANGE, CYAN = Config.SIDE_COLORS.Attackers, Config.SIDE_COLORS.Defenders
local touch = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled

-- ---------------------------------------------------------------- UI helpers
local gui = Instance.new("ScreenGui")
gui.Name = "FiveStackHUD"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.Parent = player:WaitForChild("PlayerGui")

local function label(parent, props)
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBlack
	t.TextColor3 = Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.5
	t.TextScaled = true
	for k, v in pairs(props) do
		t[k] = v
	end
	t.Parent = parent
	return t
end

local function panel(parent, props)
	local f = Instance.new("Frame")
	f.BackgroundColor3 = Color3.fromRGB(8, 12, 20)
	f.BackgroundTransparency = 0.25
	f.BorderSizePixel = 0
	for k, v in pairs(props) do
		f[k] = v
	end
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, 8)
	c.Parent = f
	f.Parent = parent
	return f
end

-- top: score + round timer
local top = panel(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 8), Size = UDim2.fromOffset(300, 64) })
local myScore = label(top, { Position = UDim2.fromOffset(8, 6), Size = UDim2.fromOffset(70, 40), TextColor3 = CYAN, Text = "0" })
local theirScore = label(top, { Position = UDim2.new(1, -78, 0, 6), Size = UDim2.fromOffset(70, 40), TextColor3 = ORANGE, Text = "0" })
local timer = label(top, { Position = UDim2.new(0.5, -60, 0, 4), Size = UDim2.fromOffset(120, 34), Text = "0:00" })
local phaseText = label(top, { Position = UDim2.new(0.5, -90, 0, 38), Size = UDim2.fromOffset(180, 20), Font = Enum.Font.GothamBold, Text = "WAITING" })
local sideText = label(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 76), Size = UDim2.fromOffset(300, 20), Font = Enum.Font.GothamBold, Text = "" })

-- centre announcements
local announceText = label(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), Size = UDim2.fromOffset(700, 54), Text = "", TextTransparency = 1, TextStrokeTransparency = 1 })

-- bottom-left: health + armour
local hp = panel(gui, { AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 12, 1, -12), Size = UDim2.fromOffset(220, 62) })
local hpText = label(hp, { Position = UDim2.fromOffset(10, 4), Size = UDim2.fromOffset(110, 34), Text = "100" })
local armorText = label(hp, { Position = UDim2.fromOffset(146, 10), Size = UDim2.fromOffset(66, 24), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = CYAN, Text = "" })
-- shield icon drawn from UI shapes (fonts have no shield symbol, it showed as a square)
local shieldIcon = Instance.new("Frame")
shieldIcon.Name = "ShieldIcon"
shieldIcon.BackgroundTransparency = 1
shieldIcon.Position = UDim2.fromOffset(122, 11)
shieldIcon.Size = UDim2.fromOffset(18, 22)
shieldIcon.Visible = false
shieldIcon.Parent = hp
do
	local top = Instance.new("Frame")
	top.BorderSizePixel = 0
	top.BackgroundColor3 = CYAN
	top.Size = UDim2.fromOffset(18, 12)
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 3)
	corner.Parent = top
	top.Parent = shieldIcon
	local point = Instance.new("Frame")
	point.BorderSizePixel = 0
	point.BackgroundColor3 = CYAN
	point.AnchorPoint = Vector2.new(0.5, 0.5)
	point.Position = UDim2.fromOffset(9, 12)
	point.Size = UDim2.fromOffset(12.7, 12.7)
	point.Rotation = 45
	point.Parent = shieldIcon
	local shine = Instance.new("Frame")
	shine.BorderSizePixel = 0
	shine.BackgroundColor3 = Color3.new(1, 1, 1)
	shine.BackgroundTransparency = 0.45
	shine.AnchorPoint = Vector2.new(0.5, 0)
	shine.Position = UDim2.fromOffset(9, 3)
	shine.Size = UDim2.fromOffset(2, 15)
	shine.ZIndex = 2
	shine.Parent = shieldIcon
end
local hpBarBg = panel(hp, { Position = UDim2.fromOffset(10, 44), Size = UDim2.new(1, -20, 0, 8), BackgroundColor3 = Color3.fromRGB(40, 44, 54), BackgroundTransparency = 0 })
local hpBar = panel(hpBarBg, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(120, 255, 160), BackgroundTransparency = 0 })

-- bottom-right: weapon + ammo
local ammoPanel = panel(gui, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -12, 1, -12), Size = UDim2.fromOffset(220, 62) })
local weaponText = label(ammoPanel, { Position = UDim2.fromOffset(10, 6), Size = UDim2.fromOffset(200, 20), Font = Enum.Font.GothamBold, Text = "" })
local ammoText = label(ammoPanel, { Position = UDim2.fromOffset(10, 26), Size = UDim2.fromOffset(200, 32), Text = "" })

-- credits

-- crosshair
local localShot = Instance.new("BindableEvent") -- Effects.client.lua listens for recoil
localShot.Name = "FiveStackLocalShot"
localShot.Parent = player
local cross = label(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(8, 8), Text = "·", Font = Enum.Font.GothamBold, TextStrokeTransparency = 0.2, Visible = false })

-- kill feed
local feed = Instance.new("Frame")
feed.BackgroundTransparency = 1
feed.AnchorPoint = Vector2.new(1, 0)
feed.Position = UDim2.new(1, -12, 0, 12)
feed.Size = UDim2.fromOffset(340, 200)
feed.Parent = gui
local feedLayout = Instance.new("UIListLayout")
feedLayout.HorizontalAlignment = Enum.HorizontalAlignment.Right
feedLayout.Padding = UDim.new(0, 4)
feedLayout.Parent = feed

-- action (plant / defuse) button
local actionBtn = Instance.new("TextButton")
actionBtn.AnchorPoint = Vector2.new(0.5, 1)
actionBtn.Position = UDim2.new(0.5, 0, 1, -24)
actionBtn.Size = UDim2.fromOffset(220, 56)
actionBtn.BackgroundColor3 = ORANGE
actionBtn.Font = Enum.Font.GothamBlack
actionBtn.TextScaled = true
actionBtn.TextColor3 = Color3.fromRGB(10, 14, 20)
actionBtn.Visible = false
Instance.new("UICorner", actionBtn).CornerRadius = UDim.new(0, 10)
actionBtn.Parent = gui
local progressBg = panel(gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -88), Size = UDim2.fromOffset(260, 10), Visible = false, BackgroundTransparency = 0 })
local progress = panel(progressBg, { Size = UDim2.fromScale(0, 1), BackgroundColor3 = ORANGE, BackgroundTransparency = 0 })

-- reload button (touch)
local reloadBtn = Instance.new("TextButton")
reloadBtn.AnchorPoint = Vector2.new(1, 1)
reloadBtn.Position = UDim2.new(1, -24, 1, -170)
reloadBtn.Size = UDim2.fromOffset(70, 70)
reloadBtn.BackgroundColor3 = Color3.fromRGB(20, 26, 36)
reloadBtn.TextColor3 = Color3.new(1, 1, 1)
reloadBtn.Font = Enum.Font.GothamBlack
reloadBtn.Text = "R"
reloadBtn.TextScaled = true
reloadBtn.Visible = touch
Instance.new("UICorner", reloadBtn).CornerRadius = UDim.new(1, 0)
reloadBtn.Parent = gui
reloadBtn.Activated:Connect(function()
	remotes.Reload:FireServer()
end)

-- buy menu
local buy = panel(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(250, 330), Visible = false })
-- your money sits in the buy panel's top-right corner
local creditsText = label(buy, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -50, 0, 8), Size = UDim2.fromOffset(120, 30), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = Color3.fromRGB(255, 210, 90), Text = "" })
label(buy, { Position = UDim2.fromOffset(12, 8), Size = UDim2.fromOffset(226, 30), Text = "BUY", TextXAlignment = Enum.TextXAlignment.Left })
-- X closes the buy menu for this round; B (or the BUY button) opens it again
local buyClosed = false
UIKit.closeButton(buy, function()
	buyClosed = true
end, { size = 30, inset = 8, zIndex = 3 })
local reopenBuy = Instance.new("TextButton")
reopenBuy.AnchorPoint = Vector2.new(0.5, 0)
reopenBuy.Position = UDim2.new(0.5, 0, 0, 160)
reopenBuy.Size = UDim2.fromOffset(140, 34)
reopenBuy.BackgroundColor3 = Color3.fromRGB(24, 30, 42)
reopenBuy.TextColor3 = Color3.fromRGB(255, 210, 90)
reopenBuy.Font = Enum.Font.GothamBold
reopenBuy.TextSize = 16
reopenBuy.Text = "BUY  (B)"
reopenBuy.Visible = false
Instance.new("UICorner", reopenBuy).CornerRadius = UDim.new(0, 8)
reopenBuy.Parent = gui
reopenBuy.Activated:Connect(function()
	buyClosed = false
end)
UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.KeyCode == Enum.KeyCode.B then
		buyClosed = not buyClosed
	end
end)
local buyButtons = {}
local items = { "Ripper", "Breaker", "Vanguard", "Longshot", "Armor" }
for i, name in ipairs(items) do
	local cost = name == "Armor" and Config.ARMOR_COST or Weapons.list[name].cost
	local b = Instance.new("TextButton")
	b.Position = UDim2.fromOffset(12, 40 + (i - 1) * 56)
	b.Size = UDim2.fromOffset(226, 48)
	b.BackgroundColor3 = Color3.fromRGB(24, 30, 42)
	b.TextColor3 = Color3.new(1, 1, 1)
	b.Font = Enum.Font.GothamBold
	b.TextSize = 18
	b.TextXAlignment = Enum.TextXAlignment.Left
	b.Text = "   " .. string.upper(name) .. "   ¢" .. cost
	Instance.new("UICorner", b).CornerRadius = UDim.new(0, 8)
	local stroke = Instance.new("UIStroke", b)
	stroke.Color = name == "Armor" and CYAN or Weapons.list[name].color
	stroke.Thickness = 1.5
	b.Parent = buy
	b.Activated:Connect(function()
		remotes.Buy:FireServer(name)
	end)
	buyButtons[name] = { button = b, cost = cost }
end

-- ---------------------------------------------------------------- announcements, kill feed, tracers
local announceToken = 0
remotes.Announce.OnClientEvent:Connect(function(text, color, seconds)
	announceToken += 1
	local my = announceToken
	announceText.Text = text
	announceText.TextColor3 = color
	announceText.TextTransparency = 0
	announceText.TextStrokeTransparency = 0.3
	task.delay(seconds or 3, function()
		if my == announceToken then
			announceText.TextTransparency = 1
			announceText.TextStrokeTransparency = 1
		end
	end)
end)

remotes.KillFeed.OnClientEvent:Connect(function(killer, victim, weapon, headshot, kc, vc)
	local row = Instance.new("TextLabel")
	row.BackgroundColor3 = Color3.fromRGB(8, 12, 20)
	row.BackgroundTransparency = 0.3
	row.Size = UDim2.fromOffset(340, 26)
	row.Font = Enum.Font.GothamBold
	row.TextSize = 15
	row.RichText = true
	local function hex(c)
		return string.format("#%02x%02x%02x", c.R * 255, c.G * 255, c.B * 255)
	end
	row.Text = string.format('<font color="%s">%s</font>  [%s%s]  <font color="%s">%s</font>  ', hex(kc), killer, weapon, headshot and " ◎" or "", hex(vc), victim)
	row.TextColor3 = Color3.new(1, 1, 1)
	row.TextXAlignment = Enum.TextXAlignment.Right
	Instance.new("UICorner", row).CornerRadius = UDim.new(0, 6)
	row.Parent = feed
	Debris:AddItem(row, 6)
end)

-- bullet effects live in Effects.client.lua

-- ---------------------------------------------------------------- shooting
local firing = false
local function currentTool(): Tool?
	local c = player.Character
	return c and c:FindFirstChildOfClass("Tool")
end

local function fireLoop()
	local tool = currentTool()
	if not tool then
		return
	end
	local w = Weapons.list[tool:GetAttribute("Weapon") or ""]
	if not w then
		return
	end
	repeat
		if (tool:GetAttribute("Ammo") or 0) > 0 and not tool:GetAttribute("Reloading") then
			localShot:Fire(w.name)
		end
		remotes.Fire:FireServer(mouse.Hit.Position)
		task.wait(1 / w.fireRate)
	until not firing or not w.auto or currentTool() ~= tool
end

local function hookTool(tool: Instance)
	if not tool:IsA("Tool") or tool:GetAttribute("Hooked") then
		return
	end
	tool:SetAttribute("Hooked", true)
	tool.Activated:Connect(function()
		if firing then
			return
		end
		firing = true
		task.spawn(fireLoop)
	end)
	tool.Deactivated:Connect(function()
		firing = false
	end)
	tool.Equipped:Connect(function()
		mouse.Icon = "rbxasset://textures/GunCursor.png"
	end)
	tool.Unequipped:Connect(function()
		firing = false
		mouse.Icon = ""
	end)
end

local function hookContainer(c: Instance)
	for _, t in ipairs(c:GetChildren()) do
		hookTool(t)
	end
	c.ChildAdded:Connect(hookTool)
end
player.CharacterAdded:Connect(function(char)
	hookContainer(char)
	hookContainer(player:WaitForChild("Backpack"))
end)
if player.Character then
	hookContainer(player.Character)
	hookContainer(player:WaitForChild("Backpack"))
end

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.R then
		remotes.Reload:FireServer()
	end
end)

-- ---------------------------------------------------------------- plant / defuse
local actionKind = nil
local function siteAt(pos: Vector3)
	local map = workspace:FindFirstChild("Foundry")
	if not map then
		return nil
	end
	for _, name in ipairs({ "A", "B" }) do
		local pad = map:FindFirstChild("Site" .. name)
		if pad then
			local d = pad.CFrame:PointToObjectSpace(pos)
			if math.abs(d.X) <= pad.Size.X / 2 and math.abs(d.Z) <= pad.Size.Z / 2 then
				return name
			end
		end
	end
	return nil
end

local function beginAction()
	if actionKind then
		remotes.Action:FireServer(actionKind, true)
	end
end
local function endAction()
	if actionKind then
		remotes.Action:FireServer(actionKind, false)
	end
end
actionBtn.MouseButton1Down:Connect(beginAction)
actionBtn.MouseButton1Up:Connect(endAction)
actionBtn.MouseLeave:Connect(endAction)
UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.KeyCode == Enum.KeyCode.E then
		beginAction()
	end
end)
UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.E then
		endAction()
	end
end)

-- ---------------------------------------------------------------- operator abilities (Q / F, or tap)
local Operators = require(ReplicatedStorage.Shared:WaitForChild("Operators"))
local abilityBtns = {}
local function aimPoint()
	if touch then
		local cam = workspace.CurrentCamera
		local ray = cam:ViewportPointToRay(cam.ViewportSize.X / 2, cam.ViewportSize.Y / 2)
		local params = RaycastParams.new()
		params.FilterType = Enum.RaycastFilterType.Exclude
		params.FilterDescendantsInstances = { player.Character }
		local r = workspace:Raycast(ray.Origin, ray.Direction * 300, params)
		return r and r.Position or (ray.Origin + ray.Direction * 300)
	end
	return mouse.Hit.Position
end
local function useAbility(slot)
	remotes.Ability:FireServer(slot, aimPoint())
end
for slot = 1, 2 do
	local b = Instance.new("TextButton")
	b.AnchorPoint = Vector2.new(1, 1)
	b.Position = UDim2.new(1, -244 - (2 - slot) * 84, 1, -12)
	b.Size = UDim2.fromOffset(76, 76)
	b.BackgroundColor3 = Color3.fromRGB(10, 14, 22)
	b.BackgroundTransparency = 0.2
	b.AutoButtonColor = true
	b.Text = ""
	Instance.new("UICorner", b).CornerRadius = UDim.new(0, 10)
	local stroke = Instance.new("UIStroke", b)
	stroke.Thickness = 2
	local icon = label(b, { Position = UDim2.fromOffset(0, 6), Size = UDim2.new(1, 0, 0, 34), Text = "", TextStrokeTransparency = 1 })
	local key = label(b, { Position = UDim2.fromOffset(6, 4), Size = UDim2.fromOffset(18, 16), Font = Enum.Font.GothamBold, Text = touch and "" or (slot == 1 and "Q" or "F"), TextColor3 = Color3.fromRGB(200, 205, 215) })
	local charges = label(b, { Position = UDim2.new(1, -24, 0, 4), Size = UDim2.fromOffset(18, 16), Font = Enum.Font.GothamBold, Text = "" })
	local name = label(b, { Position = UDim2.new(0, 4, 1, -24), Size = UDim2.new(1, -8, 0, 18), Font = Enum.Font.GothamBold, Text = "", TextStrokeTransparency = 0.6 })
	b.Parent = gui
	b.Activated:Connect(function()
		useAbility(slot)
	end)
	abilityBtns[slot] = { button = b, icon = icon, key = key, charges = charges, name = name, stroke = stroke }
end
local phoenixText = label(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.4), Size = UDim2.fromOffset(620, 46), Text = "", TextColor3 = Color3.fromRGB(255, 140, 50), Visible = false })
local opLabel = label(gui, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -244, 1, -94), Size = UDim2.fromOffset(160, 20), Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Right, Text = "" })
UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.Q then
		useAbility(1)
	elseif input.KeyCode == Enum.KeyCode.F then
		useAbility(2)
	end
end)

-- ---------------------------------------------------------------- per-frame HUD
RunService.RenderStepped:Connect(function()
	local phase = state:GetAttribute("Phase") or "Waiting"
	local ends = state:GetAttribute("PhaseEnds") or 0
	local left = math.max(0, ends - workspace:GetServerTimeNow())
	timer.Text = ends > 0 and string.format("%d:%02d", left // 60, left % 60) or "--:--"
	phaseText.Text = ({ Waiting = "WAITING FOR PLAYERS", Buy = "BUY PHASE", Action = "ROUND " .. (state:GetAttribute("Round") or 0), Planted = "BOMB PLANTED", RoundEnd = "ROUND OVER", MatchEnd = "MATCH OVER" })[phase] or phase
	timer.TextColor3 = phase == "Planted" and ORANGE or Color3.new(1, 1, 1)

	local mySquad = player:GetAttribute("Squad") or 1
	myScore.Text = tostring(state:GetAttribute("Score" .. mySquad) or 0)
	theirScore.Text = tostring(state:GetAttribute("Score" .. (3 - mySquad)) or 0)
	local side = player:GetAttribute("Side")
	sideText.Text = side and ("YOU ARE " .. string.upper(side)) or ""
	sideText.TextColor3 = side == "Attackers" and ORANGE or CYAN
	myScore.TextColor3 = side == "Attackers" and ORANGE or CYAN
	theirScore.TextColor3 = side == "Attackers" and CYAN or ORANGE

	local credits = player:GetAttribute("Credits") or 0
	creditsText.Text = "¢ " .. credits
	if phase ~= "Buy" then
		buyClosed = false -- next round the buy menu opens again
	end
	buy.Visible = phase == "Buy" and not buyClosed
	reopenBuy.Visible = phase == "Buy" and buyClosed
	for _, b in pairs(buyButtons) do
		b.button.TextTransparency = credits >= b.cost and 0 or 0.6
	end

	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	if hum then
		hpText.Text = tostring(math.ceil(hum.Health))
		hpBar.Size = UDim2.fromScale(math.clamp(hum.Health / hum.MaxHealth, 0, 1), 1)
	end
	local armor = player:GetAttribute("Armor") or 0
	armorText.Text = armor > 0 and tostring(math.ceil(armor)) or ""
	shieldIcon.Visible = armor > 0

	local tool = currentTool()
	cross.Visible = tool ~= nil
	if tool then
		local w = Weapons.list[tool:GetAttribute("Weapon") or ""]
		weaponText.Text = string.upper(tool.Name)
		ammoText.Text = tool:GetAttribute("Reloading") and "RELOADING" or ((tool:GetAttribute("Ammo") or 0) .. " / " .. (w and w.magazine or 0))
	else
		weaponText.Text = ""
		ammoText.Text = ""
	end

	-- Phoenix last stand countdown
	local pEnds = char and char:GetAttribute("PhoenixEnds")
	if pEnds then
		local leftP = math.max(0, pEnds - workspace:GetServerTimeNow())
		phoenixText.Visible = true
		phoenixText.Text = string.format("🔥 GET A KILL TO RISE  %.1f", leftP)
	else
		phoenixText.Visible = false
	end

	-- abilities
	local op = Operators.list[player:GetAttribute("Operator") or ""]
	opLabel.Text = op and (op.emoji .. "  " .. string.upper(op.id)) or ""
	opLabel.TextColor3 = op and op.color or Color3.new(1, 1, 1)
	for slot, ab in pairs(abilityBtns) do
		local def = op and op.abilities[slot]
		ab.button.Visible = def ~= nil and hum ~= nil and hum.Health > 0
		if def then
			local n = player:GetAttribute(slot == 1 and "A1Charges" or "A2Charges") or 0
			ab.icon.Text = op.emoji
			ab.name.Text = string.upper(def.name)
			ab.name.TextSize = 9
			ab.name.TextScaled = true
			ab.charges.Text = tostring(n)
			ab.stroke.Color = n > 0 and op.color or Color3.fromRGB(60, 64, 72)
			ab.icon.TextTransparency = n > 0 and 0 or 0.6
		end
	end

	-- action button
	actionKind = nil
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if root and hum and hum.Health > 0 then
		if phase == "Action" and char:GetAttribute("HasCore") and siteAt(root.Position) then
			actionKind = "plant"
		elseif phase == "Planted" and side == "Defenders" then
			local core = workspace:FindFirstChild("Foundry") and workspace.Foundry:FindFirstChild("PlantedCore")
			if core and (core.Position - root.Position).Magnitude < 9 then
				actionKind = "defuse"
			end
		end
	end
	actionBtn.Visible = actionKind ~= nil
	actionBtn.Text = actionKind == "plant" and (touch and "HOLD: PLANT" or "HOLD E: PLANT") or (touch and "HOLD: DEFUSE" or "HOLD E: DEFUSE")
	actionBtn.BackgroundColor3 = actionKind == "defuse" and CYAN or ORANGE
	local doing = char and char:GetAttribute("Action")
	progressBg.Visible = doing ~= nil
	if doing then
		local total = doing == "plant" and Config.PLANT_TIME or Config.DEFUSE_TIME
		local remaining = (char:GetAttribute("ActionEnds") or 0) - workspace:GetServerTimeNow()
		progress.Size = UDim2.fromScale(math.clamp(1 - remaining / total, 0, 1), 1)
		progress.BackgroundColor3 = doing == "defuse" and CYAN or ORANGE
	end
end)
