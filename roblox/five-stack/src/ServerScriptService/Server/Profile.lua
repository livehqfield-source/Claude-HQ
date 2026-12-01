-- Player profile saved with Roblox DataStores: level, XP, career stats and starter missions.
-- Values are mirrored onto the Player as attributes so the client menu can read them.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local Profile = {}
local Operators = require(game:GetService("ReplicatedStorage").Shared.Operators)

local STORE_NAME = "FiveStackProfiles_v1"
local XP_PER_LEVEL = 1000
local store
pcall(function()
	store = DataStoreService:GetDataStore(STORE_NAME)
end)

Profile.MISSIONS = require(game:GetService("ReplicatedStorage").Shared.Config).MISSIONS
local STATS = { "Kills", "Deaths", "Headshots", "RoundsWon", "RoundsPlayed", "MatchesWon", "MatchesPlayed", "Objectives" }

local data: { [Player]: any } = {}

local function mirror(player: Player)
	local d = data[player]
	if not d then
		return
	end
	player:SetAttribute("XP", d.xp)
	player:SetAttribute("Level", math.floor(d.xp / XP_PER_LEVEL) + 1)
	player:SetAttribute("LevelXP", d.xp % XP_PER_LEVEL)
	player:SetAttribute("XPPerLevel", XP_PER_LEVEL)
	for _, s in ipairs(STATS) do
		player:SetAttribute("Stat" .. s, d.stats[s] or 0)
	end
	player:SetAttribute("SelectedOperator", d.operator)
	for _, m in ipairs(Profile.MISSIONS) do
		player:SetAttribute("Mission_" .. m.id, d.claimed[m.id] and "done" or "open")
	end
end

local function save(player: Player)
	local d = data[player]
	if not d or not store then
		return
	end
	pcall(function()
		store:SetAsync("u" .. player.UserId, d)
	end)
end

function Profile.load(player: Player)
	local d
	if store then
		local ok, result = pcall(function()
			return store:GetAsync("u" .. player.UserId)
		end)
		if ok then
			d = result
		end
	end
	d = d or {}
	d.xp = d.xp or 0
	d.stats = d.stats or {}
	d.claimed = d.claimed or {}
	d.operator = d.operator or Operators.default
	data[player] = d
	mirror(player)
end

function Profile.addXP(player: Player, amount: number, reason: string?)
	local d = data[player]
	if not d then
		return
	end
	local before = math.floor(d.xp / XP_PER_LEVEL)
	d.xp += amount
	mirror(player)
	if Profile.onXP then
		Profile.onXP(player, amount, reason, math.floor(d.xp / XP_PER_LEVEL) > before)
	end
end

function Profile.stat(player: Player, name: string, amount: number?)
	local d = data[player]
	if not d then
		return
	end
	d.stats[name] = (d.stats[name] or 0) + (amount or 1)
	for _, m in ipairs(Profile.MISSIONS) do
		if m.stat == name and not d.claimed[m.id] and (d.stats[name] or 0) >= m.goal then
			d.claimed[m.id] = true
			Profile.addXP(player, m.xp, "Mission: " .. m.text)
		end
	end
	mirror(player)
end

function Profile.setOperator(player: Player, id: string)
	local d = data[player]
	if d and type(id) == "string" and Operators.list[id] then
		d.operator = id
		mirror(player)
	end
end

Players.PlayerRemoving:Connect(function(p)
	save(p)
	data[p] = nil
end)
game:BindToClose(function()
	for _, p in ipairs(Players:GetPlayers()) do
		save(p)
	end
end)
task.spawn(function()
	while true do
		task.wait(90)
		for _, p in ipairs(Players:GetPlayers()) do
			save(p)
		end
	end
end)

return Profile
