-- Sniper scope: hold right mouse (or tap SCOPE on phones) with the Titan .50 or Ghost AX equipped.
-- Scroll while scoped to switch zoom levels (Titan .50 has two). Snipers are inaccurate unless scoped.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Weapons = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Weapons"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local player = Players.LocalPlayer
local NORMAL_FOV = 70

local gui = Instance.new("ScreenGui")
gui.Name = "Scope"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 4
gui.Parent = player:WaitForChild("PlayerGui")

-- overlay: black surround, round lens edge, thin cross lines
local overlay = Instance.new("Frame")
overlay.Size = UDim2.fromScale(1, 1)
overlay.BackgroundTransparency = 1
overlay.Visible = false
overlay.Parent = gui
local lens = Instance.new("Frame")
lens.AnchorPoint = Vector2.new(0.5, 0.5)
lens.Position = UDim2.fromScale(0.5, 0.5)
lens.BackgroundTransparency = 1
lens.Parent = overlay
local ratio = Instance.new("UIAspectRatioConstraint")
ratio.Parent = lens
local round = Instance.new("UICorner")
round.CornerRadius = UDim.new(0.5, 0)
round.Parent = lens
local edge = Instance.new("UIStroke")
edge.Thickness = 60
edge.Color = Color3.new(0, 0, 0)
edge.Parent = lens
local sides = {}
for i = 1, 4 do
	local f = Instance.new("Frame")
	f.BackgroundColor3 = Color3.new(0, 0, 0)
	f.BorderSizePixel = 0
	f.Parent = overlay
	sides[i] = f
end
for _, vertical in ipairs({ true, false }) do
	local l = Instance.new("Frame")
	l.AnchorPoint = Vector2.new(0.5, 0.5)
	l.Position = UDim2.fromScale(0.5, 0.5)
	l.Size = vertical and UDim2.new(0, 2, 1, 0) or UDim2.new(1, 0, 0, 2)
	l.BackgroundColor3 = Color3.new(0, 0, 0)
	l.BackgroundTransparency = 0.15
	l.BorderSizePixel = 0
	l.Parent = lens
end
local dot = Instance.new("Frame")
dot.AnchorPoint = Vector2.new(0.5, 0.5)
dot.Position = UDim2.fromScale(0.5, 0.5)
dot.Size = UDim2.fromOffset(4, 4)
dot.BackgroundColor3 = Color3.fromRGB(255, 60, 60)
dot.BorderSizePixel = 0
dot.Parent = lens
local zoomText = Instance.new("TextLabel")
zoomText.AnchorPoint = Vector2.new(0.5, 0)
zoomText.Position = UDim2.new(0.5, 0, 0.5, 40)
zoomText.Size = UDim2.fromOffset(200, 20)
zoomText.BackgroundTransparency = 1
zoomText.Font = Enum.Font.GothamBold
zoomText.TextSize = 14
zoomText.TextColor3 = Color3.new(1, 1, 1)
zoomText.TextStrokeTransparency = 0.4
zoomText.Parent = overlay

-- phone button
local scopeBtn = Instance.new("TextButton")
scopeBtn.AnchorPoint = Vector2.new(1, 1)
scopeBtn.Position = UDim2.new(1, -24, 1, -230)
scopeBtn.Size = UDim2.fromOffset(84, 84)
scopeBtn.BackgroundColor3 = Color3.fromRGB(10, 14, 22)
scopeBtn.BackgroundTransparency = 0.25
scopeBtn.Font = Enum.Font.GothamBlack
scopeBtn.TextSize = 16
scopeBtn.TextColor3 = Color3.new(1, 1, 1)
scopeBtn.Text = "SCOPE"
scopeBtn.Visible = false
local c = Instance.new("UICorner")
c.CornerRadius = UDim.new(0.5, 0)
c.Parent = scopeBtn
scopeBtn.Parent = gui

local scoped, level, sentState = false, 1, false
local function weaponNow()
	local char = player.Character
	local tool = char and char:FindFirstChildOfClass("Tool")
	return tool and Weapons.list[tool:GetAttribute("Weapon") or ""]
end

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	local w = weaponNow()
	if input.UserInputType == Enum.UserInputType.MouseButton2 and w and w.zoom then
		scoped = true
	end
end)
UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton2 then
		scoped = false
	end
end)
UserInputService.InputChanged:Connect(function(input)
	local w = weaponNow()
	if scoped and w and w.zoom and input.UserInputType == Enum.UserInputType.MouseWheel then
		level = math.clamp(level + (input.Position.Z > 0 and 1 or -1), 1, #w.zoom)
	end
end)
scopeBtn.Activated:Connect(function()
	local w = weaponNow()
	if not w or not w.zoom then
		return
	end
	if not scoped then
		scoped, level = true, 1
	elseif level < #w.zoom then
		level += 1 -- tap again to zoom further
	else
		scoped = false
	end
end)

RunService.RenderStepped:Connect(function()
	local cam = workspace.CurrentCamera
	local w = weaponNow()
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	if not (w and w.zoom) or not hum or hum.Health <= 0 or (char and char:FindFirstChildOfClass("Tool") and char:FindFirstChildOfClass("Tool"):GetAttribute("Reloading")) then
		scoped = false
	end
	scopeBtn.Visible = w ~= nil and w.zoom ~= nil and UserInputService.TouchEnabled
	if not scoped then
		level = math.min(level, w and w.zoom and #w.zoom or 1)
	end
	if scoped ~= sentState then
		sentState = scoped
		remotes.Scope:FireServer(scoped)
		if not scoped and cam then
			cam.FieldOfView = NORMAL_FOV
			UserInputService.MouseDeltaSensitivity = 1
		end
	end
	overlay.Visible = scoped
	if scoped and w and w.zoom and cam then
		local fov = w.zoom[level] or w.zoom[1]
		cam.FieldOfView = fov
		UserInputService.MouseDeltaSensitivity = fov / NORMAL_FOV
		local vp = cam.ViewportSize
		local d = math.min(vp.X, vp.Y) * 0.92
		lens.Size = UDim2.fromOffset(d, d)
		local lx, ly = (vp.X - d) / 2, (vp.Y - d) / 2
		sides[1].Position, sides[1].Size = UDim2.fromOffset(0, 0), UDim2.fromOffset(lx + 1, vp.Y)
		sides[2].Position, sides[2].Size = UDim2.fromOffset(vp.X - lx - 1, 0), UDim2.fromOffset(lx + 2, vp.Y)
		sides[3].Position, sides[3].Size = UDim2.fromOffset(0, 0), UDim2.fromOffset(vp.X, ly + 1)
		sides[4].Position, sides[4].Size = UDim2.fromOffset(0, vp.Y - ly - 1), UDim2.fromOffset(vp.X, ly + 2)
		zoomText.Text = string.format("%.1fx", NORMAL_FOV / fov) .. (#w.zoom > 1 and "   (scroll to zoom)" or "")
	end
end)
