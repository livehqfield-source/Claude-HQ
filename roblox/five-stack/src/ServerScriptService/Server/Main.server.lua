-- FIVE STACK server entry point.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Teams = game:GetService("Teams")

local Config = require(ReplicatedStorage.Shared.Config)

Players.CharacterAutoLoads = false

local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = ReplicatedStorage

local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
local r = {}
for _, name in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope", "VoteMap" }) do
	local ev = Instance.new("RemoteEvent")
	ev.Name = name
	ev.Parent = remotes
	r[name] = ev
end
remotes.Parent = ReplicatedStorage

for _, side in ipairs(Config.SIDES) do
	local t = Instance.new("Team")
	t.Name = side
	t.TeamColor = BrickColor.new(Config.SIDE_COLORS[side])
	t.AutoAssignable = false
	t.Parent = Teams
end

local Profile = require(script.Parent.Profile)
Profile.onXP = function(player, amount, reason, levelUp)
	r.XP:FireClient(player, amount, reason, levelUp)
end
local function joined(p)
	p:SetAttribute("Ready", false)
	Profile.load(p)
end
Players.PlayerAdded:Connect(joined)
for _, p in ipairs(Players:GetPlayers()) do
	task.spawn(joined, p)
end
-- sniper scope state (snipers are inaccurate unless scoped)
r.Scope.OnServerEvent:Connect(function(p, on)
	if p.Character then
		p.Character:SetAttribute("Scoped", on == true or nil)
	end
end)
r.Play.OnServerEvent:Connect(function(p)
	p:SetAttribute("Ready", true)
end)

-- 3D gun models for the buy menu previews (client clones them into ViewportFrames)
do
	local Combat = require(script.Parent.Combat)
	local Weapons = require(ReplicatedStorage.Shared.Weapons)
	local previews = Instance.new("Folder")
	previews.Name = "GunPreviews"
	for name in pairs(Weapons.list) do
		Combat.makeTool(name).Parent = previews
	end
	previews.Parent = ReplicatedStorage
end
require(script.Parent.Showcase).build()
local map = require(script.Parent.MapBuilder).build()
-- flight recorder for bot movement on real servers (see Diag.lua, read with tools/read_diag.luau)
pcall(function()
	require(script.Parent.Diag).start(require(script.Parent.Bots))
end)
require(script.Parent.RoundManager).start(r, map)
