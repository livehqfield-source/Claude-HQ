-- Mouse aim (PC): during a match the mouse is locked to the centre of the screen, so moving the mouse
-- turns your aim and camera (over-the-shoulder, like a shooter). No need to hold right mouse.
-- The cursor is freed whenever a menu is open: buy menu, TAB map, legend pick, main menu.
-- Phones/tablets keep the normal touch camera.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local state = ReplicatedStorage:WaitForChild("GameState")
local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local SHOULDER = Vector3.new(1.75, 0.35, 0) -- camera sits over the right shoulder

local function guiOpen(name: string): boolean
	local g = playerGui:FindFirstChild(name)
	local f = g and g:FindFirstChildOfClass("Frame")
	return f ~= nil and f.Visible
end

local locked = false
local function setLocked(on: boolean, hum: Humanoid?)
	if on == locked then
		return
	end
	locked = on
	if not on then
		UserInputService.MouseBehavior = Enum.MouseBehavior.Default
		UserInputService.MouseIconEnabled = true
		if hum then
			hum.CameraOffset = Vector3.zero
			hum.AutoRotate = true
		end
	end
end

RunService:BindToRenderStep("FiveStackMouseAim", Enum.RenderPriority.Camera.Value - 1, function()
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local phase = state:GetAttribute("Phase") or "Waiting"
	local playing = UserInputService.MouseEnabled and hum ~= nil and root ~= nil and hum.Health > 0
		and player:GetAttribute("Side") ~= nil and phase ~= "Select" and phase ~= "Waiting"
		and not guiOpen("BuyMenu") and not guiOpen("TacticalMap")
	setLocked(playing, hum)
	if not playing or not hum or not root then
		return
	end
	-- keep the mouse locked every frame (the default camera would otherwise free it)
	UserInputService.MouseBehavior = Enum.MouseBehavior.LockCenter
	UserInputService.MouseIconEnabled = false -- the HUD draws the crosshair
	hum.CameraOffset = SHOULDER
	-- the body turns with the camera, so you always face where you aim
	hum.AutoRotate = false
	local cam = workspace.CurrentCamera
	local look = cam.CFrame.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	if flat.Magnitude > 0.01 then
		root.CFrame = CFrame.lookAt(root.Position, root.Position + flat.Unit)
	end
end)
-- and again after the camera has updated, so the lock always wins for the frame
RunService:BindToRenderStep("FiveStackMouseAimAfter", Enum.RenderPriority.Camera.Value + 2, function()
	if locked then
		UserInputService.MouseBehavior = Enum.MouseBehavior.LockCenter
	end
end)
