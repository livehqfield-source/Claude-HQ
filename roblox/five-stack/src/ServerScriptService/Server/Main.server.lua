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
for _, name in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed" }) do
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

local map = require(script.Parent.MapBuilder).build()
require(script.Parent.RoundManager).start(r, map)
