-- Tactical look for every fighter: uniform colours, helmet with a team-coloured visor, plate carrier,
-- shoulder and knee pads, backpack. Built from parts (no uploaded assets), welded to the R15 body.
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local Gear = {}

local UNIFORM = Color3.fromRGB(46, 50, 56)
local PANTS = Color3.fromRGB(34, 37, 42)
local ARMOR = Color3.fromRGB(58, 62, 52)
local PLATE = Color3.fromRGB(70, 74, 66)
local SKIN = Color3.fromRGB(196, 160, 130)

local function piece(model, parentPart, name, size, offset: CFrame, color, material, meshType, meshScale)
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.CanCollide = false
	p.CanQuery = false -- shots pass through gear to the body (hit detection stays on the real body)
	p.CanTouch = false
	p.Massless = true
	p.CastShadow = true
	p.CFrame = parentPart.CFrame * offset
	if meshType then
		local m = Instance.new("SpecialMesh")
		m.MeshType = meshType
		m.Scale = meshScale or Vector3.one
		m.Parent = p
	end
	local w = Instance.new("WeldConstraint")
	w.Part0 = parentPart
	w.Part1 = p
	w.Parent = p
	p.Parent = model
	return p
end

-- strip the avatar's own clothes and accessories so everyone looks like a soldier
local function uniform(model: Model)
	for _, c in ipairs(model:GetChildren()) do
		if c:IsA("Accessory") or c:IsA("Shirt") or c:IsA("Pants") or c:IsA("ShirtGraphic") then
			c:Destroy()
		end
	end
	local bc = model:FindFirstChildOfClass("BodyColors") or Instance.new("BodyColors")
	bc.HeadColor3 = SKIN
	bc.TorsoColor3 = UNIFORM
	bc.LeftArmColor3 = UNIFORM
	bc.RightArmColor3 = UNIFORM
	bc.LeftLegColor3 = PANTS
	bc.RightLegColor3 = PANTS
	bc.Parent = model
	for _, d in ipairs(model:GetDescendants()) do
		if d:IsA("Decal") and d.Name == "face" then
			d.Transparency = 1 -- the visor covers the face
		end
	end
end

function Gear.apply(model: Model, side: string)
	local old = model:FindFirstChild("TacticalGear")
	if old then
		old:Destroy()
	end
	uniform(model)
	local folder = Instance.new("Model")
	folder.Name = "TacticalGear"
	folder.Parent = model
	local accent = Config.SIDE_COLORS[side] or Config.SIDE_COLORS.Attackers

	local head = model:FindFirstChild("Head")
	local torso = model:FindFirstChild("UpperTorso")
	local lower = model:FindFirstChild("LowerTorso")
	if not (head and torso) then
		return
	end
	-- helmet + visor
	piece(folder, head, "Helmet", Vector3.new(1.45, 1.05, 1.5), CFrame.new(0, 0.32, 0.04), ARMOR,
		Enum.Material.Metal, Enum.MeshType.Sphere)
	piece(folder, head, "HelmetRim", Vector3.new(1.5, 0.14, 1.55), CFrame.new(0, 0.06, 0.02), PLATE, Enum.Material.Metal)
	piece(folder, head, "Visor", Vector3.new(1.12, 0.42, 0.12), CFrame.new(0, 0.02, -0.6), accent, Enum.Material.Neon)
	piece(folder, head, "Mask", Vector3.new(1.0, 0.42, 0.14), CFrame.new(0, -0.36, -0.55), Color3.fromRGB(28, 30, 34), Enum.Material.Fabric)
	piece(folder, head, "Earpiece", Vector3.new(0.18, 0.4, 0.4), CFrame.new(0.72, 0.0, 0.05), PLATE, Enum.Material.Metal)
	-- plate carrier
	piece(folder, torso, "Vest", Vector3.new(2.2, 1.75, 1.3), CFrame.new(0, 0.05, 0), ARMOR, Enum.Material.Fabric)
	piece(folder, torso, "FrontPlate", Vector3.new(1.6, 1.2, 0.18), CFrame.new(0, 0.1, -0.7), PLATE, Enum.Material.Metal)
	piece(folder, torso, "ChestLight", Vector3.new(0.8, 0.08, 0.05), CFrame.new(0, 0.55, -0.8), accent, Enum.Material.Neon)
	for i, x in ipairs({ -0.62, 0, 0.62 }) do
		piece(folder, torso, "Pouch" .. i, Vector3.new(0.5, 0.55, 0.3), CFrame.new(x, -0.55, -0.78), Color3.fromRGB(52, 55, 46), Enum.Material.Fabric)
	end
	piece(folder, torso, "Backpack", Vector3.new(1.6, 1.5, 0.6), CFrame.new(0, 0.05, 0.92), ARMOR, Enum.Material.Fabric)
	piece(folder, torso, "Antenna", Vector3.new(0.06, 1.1, 0.06), CFrame.new(0.55, 1.0, 1.0), Color3.fromRGB(20, 20, 22), Enum.Material.Metal)
	if lower then
		piece(folder, lower, "Belt", Vector3.new(2.1, 0.32, 1.25), CFrame.new(0, 0.1, 0), Color3.fromRGB(30, 32, 30), Enum.Material.Fabric)
		piece(folder, lower, "Holster", Vector3.new(0.35, 0.7, 0.45), CFrame.new(0.95, -0.25, 0), Color3.fromRGB(30, 32, 30), Enum.Material.Fabric)
	end
	-- pads
	for _, n in ipairs({ "LeftUpperArm", "RightUpperArm" }) do
		local p = model:FindFirstChild(n)
		if p then
			piece(folder, p, n .. "Pad", Vector3.new(1.15, 0.55, 1.15), CFrame.new(0, 0.35, 0), PLATE, Enum.Material.Metal)
			piece(folder, p, n .. "Band", Vector3.new(1.08, 0.12, 1.08), CFrame.new(0, 0.05, 0), accent, Enum.Material.Neon)
		end
	end
	for _, n in ipairs({ "LeftLowerLeg", "RightLowerLeg" }) do
		local p = model:FindFirstChild(n)
		if p then
			piece(folder, p, n .. "Pad", Vector3.new(0.95, 0.55, 0.5), CFrame.new(0, 0.42, -0.35), PLATE, Enum.Material.Metal)
		end
	end
	for _, n in ipairs({ "LeftFoot", "RightFoot" }) do
		local p = model:FindFirstChild(n)
		if p then
			piece(folder, p, n .. "Boot", Vector3.new(1.0, 0.5, 1.25), CFrame.new(0, 0.05, -0.08), Color3.fromRGB(26, 24, 22), Enum.Material.Leather)
		end
	end
	for _, n in ipairs({ "LeftHand", "RightHand" }) do
		local p = model:FindFirstChild(n)
		if p then
			piece(folder, p, n .. "Glove", Vector3.new(0.75, 0.65, 0.75), CFrame.new(), Color3.fromRGB(24, 24, 26), Enum.Material.Leather)
		end
	end
end

return Gear
