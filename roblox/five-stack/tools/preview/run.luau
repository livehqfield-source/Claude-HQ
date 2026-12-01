-- Runs MapBuilder outside Roblox (Lune) and dumps every part to JSON for a preview render.
local roblox = require("@lune/roblox")
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local process = require("@lune/process")
local Instance = roblox.Instance

local game = Instance.new("DataModel")
local workspace = game:GetService("Workspace")
local luau = require("@lune/luau")
local env = { game = game, workspace = workspace, Instance = Instance, Random = Random or roblox.Random,
	typeof = typeof, math = math, string = string, table = table, ipairs = ipairs, pairs = pairs, print = print,
	tostring = tostring, tonumber = tonumber, setmetatable = setmetatable, type = type, error = error, pcall = pcall }
for _, k in ipairs({ "Vector3", "CFrame", "Color3", "Enum", "UDim2", "UDim", "Vector2", "NumberSequence", "ColorSequence", "NumberRange", "BrickColor", "Font", "Random", "NumberSequenceKeypoint" }) do
	env[k] = env[k] or roblox[k]
end
env.Random = env.Random or { new = function(seed)
	math.randomseed(seed)
	return { NextNumber = function(_, a, b)
		a, b = a or 0, b or 1
		return a + (b - a) * math.random()
	end, NextInteger = function(_, a, b)
		return math.random(a, b)
	end }
end }
local function loadWith(src, name)
	return luau.load(src, { debugName = name, environment = env })
end
local root = process.args[1]
local configSrc = fs.readFile(root .. "/src/ReplicatedStorage/Shared/Config.lua")
local mapSrc = fs.readFile(root .. "/src/ServerScriptService/Server/MapBuilder.lua")
local Config = loadWith(configSrc, "Config")()
mapSrc = mapSrc:gsub('local Config = require%b()', "local Config = __CONFIG")
env.__CONFIG = Config
local chunk = loadWith(mapSrc, "MapBuilder")
local MapBuilder = chunk()
local result = MapBuilder.build()

local parts, lights = {}, {}
for _, d in ipairs(workspace:GetDescendants()) do
	if d:IsA("BasePart") then
		local cf = d.CFrame
		local x, y, z, r00, r01, r02, r10, r11, r12, r20, r21, r22 = cf:GetComponents()
		table.insert(parts, {
			s = { d.Size.X, d.Size.Y, d.Size.Z }, p = { x, y, z }, r = { r00, r01, r02, r10, r11, r12, r20, r21, r22 },
			c = { d.Color.R, d.Color.G, d.Color.B }, m = d.Material.Name, sh = d:IsA("Part") and d.Shape.Name or "Block",
			t = d.Transparency, n = d.Name, refl = d.Reflectance,
		})
	elseif d:IsA("SpotLight") or d:IsA("PointLight") or d:IsA("SurfaceLight") then
		local p = d.Parent
		local cf = p.CFrame
		table.insert(lights, { p = { cf.Position.X, cf.Position.Y, cf.Position.Z }, c = { d.Color.R, d.Color.G, d.Color.B }, b = d.Brightness, range = d.Range, kind = d.ClassName })
	end
end
fs.writeFile("map.json", serde.encode("json", { parts = parts, lights = lights }))
print(("built %d parts, %d lights; sites %s"):format(#parts, #lights, tostring(result.sites.A ~= nil and result.sites.B ~= nil)))
