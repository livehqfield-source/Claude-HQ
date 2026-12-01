-- Builds a detailed gun out of parts around a Handle (grip at the origin, barrel toward -Z).
local Weapons = require(game:GetService("ReplicatedStorage").Shared.Weapons)

local GunModel = {}

local METAL = Color3.fromRGB(30, 32, 36)
local POLYMER = Color3.fromRGB(44, 46, 50)

-- per-weapon shape: receiver length, barrel length, magazine, stock, optic
local SHAPES = {
	Sidearm = { recv = 1.1, barrel = 0.35, mag = 0.55, stock = 0, optic = nil, h = 0.42 },
	Ripper = { recv = 1.5, barrel = 0.7, mag = 0.9, stock = 0.6, optic = "dot", h = 0.48 },
	Vanguard = { recv = 2.0, barrel = 1.2, mag = 0.85, stock = 1.0, optic = "dot", h = 0.5 },
	Longshot = { recv = 2.4, barrel = 2.2, mag = 0.5, stock = 1.2, optic = "scope", h = 0.5 },
	Breaker = { recv = 1.9, barrel = 1.4, mag = 0.0, stock = 1.0, optic = nil, h = 0.52 },
}

local function add(parent, handle, name, size, offset, color, material, shape)
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.Color = color
	p.Material = material or Enum.Material.Metal
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Massless = true
	if shape then
		p.Shape = shape
	end
	p.CFrame = handle.CFrame * offset
	local w = Instance.new("WeldConstraint")
	w.Part0 = handle
	w.Part1 = p
	w.Parent = p
	p.Parent = parent
	return p
end

-- `parent` receives the parts; `handle` is the grip part (already sized/positioned)
function GunModel.build(parent: Instance, handle: BasePart, weaponName: string)
	local s = SHAPES[weaponName] or SHAPES.Ripper
	local w = Weapons.list[weaponName]
	local accent = w and w.color or Color3.fromRGB(255, 122, 26)
	local CYL = Enum.PartType.Cylinder
	-- receiver sits above and in front of the grip
	local r = s.recv
	add(parent, handle, "Receiver", Vector3.new(0.34, s.h, r), CFrame.new(0, 0.42, -r / 2 + 0.25), METAL)
	add(parent, handle, "TopRail", Vector3.new(0.18, 0.06, r * 0.9), CFrame.new(0, 0.42 + s.h / 2 + 0.03, -r / 2 + 0.25), Color3.fromRGB(22, 22, 24))
	add(parent, handle, "Accent", Vector3.new(0.36, 0.05, r * 0.55), CFrame.new(0, 0.32, -r / 2 + 0.25), accent, Enum.Material.Neon)
	-- barrel (cylinder axis is X, so rotate to -Z)
	local bz = -r + 0.25 - s.barrel / 2
	add(parent, handle, "Barrel", Vector3.new(s.barrel, 0.14, 0.14), CFrame.new(0, 0.5, bz) * CFrame.Angles(0, math.pi / 2, 0), Color3.fromRGB(20, 20, 22), Enum.Material.Metal, CYL)
	if weaponName ~= "Sidearm" then
		add(parent, handle, "Handguard", Vector3.new(0.3, 0.3, math.min(s.barrel, 1.0)), CFrame.new(0, 0.42, -r + 0.25 - math.min(s.barrel, 1.0) / 2), POLYMER, Enum.Material.SmoothPlastic)
	end
	add(parent, handle, "Muzzle", Vector3.new(0.22, 0.2, 0.2), CFrame.new(0, 0.5, bz - s.barrel / 2 - 0.1) * CFrame.Angles(0, math.pi / 2, 0), Color3.fromRGB(16, 16, 18), Enum.Material.Metal, CYL)
	-- magazine (angled slightly forward)
	if s.mag > 0 then
		add(parent, handle, "Magazine", Vector3.new(0.24, s.mag, 0.42), CFrame.new(0, 0.1 - s.mag / 2 + 0.25, -0.55) * CFrame.Angles(math.rad(-12), 0, 0), POLYMER, Enum.Material.SmoothPlastic)
	end
	if weaponName == "Breaker" then
		add(parent, handle, "Pump", Vector3.new(0.32, 0.26, 0.7), CFrame.new(0, 0.3, -r - 0.1), POLYMER, Enum.Material.SmoothPlastic)
	end
	-- stock
	if s.stock > 0 then
		add(parent, handle, "Stock", Vector3.new(0.26, 0.42, s.stock), CFrame.new(0, 0.38, 0.25 + s.stock / 2), POLYMER, Enum.Material.SmoothPlastic)
		add(parent, handle, "ButtPad", Vector3.new(0.3, 0.55, 0.1), CFrame.new(0, 0.34, 0.25 + s.stock), Color3.fromRGB(18, 18, 20), Enum.Material.Rubber)
	end
	-- optic
	if s.optic == "dot" then
		add(parent, handle, "Optic", Vector3.new(0.26, 0.24, 0.4), CFrame.new(0, 0.42 + s.h / 2 + 0.16, -0.2), METAL)
		add(parent, handle, "Lens", Vector3.new(0.18, 0.16, 0.02), CFrame.new(0, 0.42 + s.h / 2 + 0.17, -0.41), accent, Enum.Material.Neon)
	elseif s.optic == "scope" then
		add(parent, handle, "Scope", Vector3.new(1.3, 0.24, 0.24), CFrame.new(0, 0.42 + s.h / 2 + 0.2, -0.5) * CFrame.Angles(0, math.pi / 2, 0), METAL, Enum.Material.Metal, CYL)
		add(parent, handle, "ScopeLens", Vector3.new(0.03, 0.2, 0.2), CFrame.new(0, 0.42 + s.h / 2 + 0.2, -1.16) * CFrame.Angles(0, math.pi / 2, 0), accent, Enum.Material.Neon, CYL)
	end
	-- trigger guard
	add(parent, handle, "Guard", Vector3.new(0.08, 0.06, 0.4), CFrame.new(0, 0.05, -0.2), METAL)
end

return GunModel
