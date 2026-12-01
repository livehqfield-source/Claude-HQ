-- Small shared UI pieces. The close "X" is drawn from two bars, so it shows on every device
-- (font symbols like ✕ or ⛨ can render as an empty square on some devices).
local UIKit = {}

function UIKit.closeButton(parent: GuiObject, onClose: () -> (), opts: { size: number?, zIndex: number?, inset: number? }?)
	local o = opts or {}
	local size = o.size or 32
	local inset = o.inset or 10
	local z = o.zIndex or 1
	local b = Instance.new("TextButton")
	b.Name = "CloseX"
	b.AnchorPoint = Vector2.new(1, 0)
	b.Position = UDim2.new(1, -inset, 0, inset)
	b.Size = UDim2.fromOffset(size, size)
	b.BackgroundColor3 = Color3.fromRGB(30, 34, 44)
	b.BackgroundTransparency = 0.2
	b.AutoButtonColor = false
	b.Text = ""
	b.ZIndex = z
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 6)
	corner.Parent = b
	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.fromRGB(90, 96, 110)
	stroke.Thickness = 1
	stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	stroke.Parent = b
	for _, angle in ipairs({ 45, -45 }) do
		local bar = Instance.new("Frame")
		bar.AnchorPoint = Vector2.new(0.5, 0.5)
		bar.Position = UDim2.fromScale(0.5, 0.5)
		bar.Size = UDim2.fromOffset(math.floor(size * 0.6), math.max(2, math.floor(size / 12)))
		bar.Rotation = angle
		bar.BorderSizePixel = 0
		bar.BackgroundColor3 = Color3.new(1, 1, 1)
		bar.ZIndex = z + 1
		bar.Parent = b
	end
	b.MouseEnter:Connect(function()
		b.BackgroundColor3 = Color3.fromRGB(200, 50, 50)
	end)
	b.MouseLeave:Connect(function()
		b.BackgroundColor3 = Color3.fromRGB(30, 34, 44)
	end)
	b.Activated:Connect(onClose)
	b.Parent = parent
	return b
end

return UIKit
