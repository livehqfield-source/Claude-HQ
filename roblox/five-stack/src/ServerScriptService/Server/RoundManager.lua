-- FIVE STACK match flow: Waiting -> (Buy -> Action -> [Planted] -> RoundEnd) x N -> MatchEnd.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Weapons = require(ReplicatedStorage.Shared.Weapons)
local Combat = require(script.Parent.Combat)
local Bots = require(script.Parent.Bots)
local MapBuilder = require(script.Parent.MapBuilder)
local Gear = require(script.Parent.Gear)
local Profile = require(script.Parent.Profile)
local Abilities = require(script.Parent.Abilities)

-- players who pressed PLAY in the menu
local function readyPlayers()
	local out = {}
	for _, p in ipairs(Players:GetPlayers()) do
		if p:GetAttribute("Ready") then
			table.insert(out, p)
		end
	end
	return out
end

local RM = {}

local state = ReplicatedStorage:WaitForChild("GameState")
local remotes
local map
local score = { 0, 0 } -- by squad (squad 1 starts on attack)
local round = 0
local phase = "Waiting"
local phaseEnds = 0
local plantedSite: string? = nil
local coreModel: BasePart? = nil
local droppedCore: BasePart? = nil

local actions: { [Model]: { kind: string, started: number, pos: Vector3 } } = {}
local matchesStarted = 0

local function setPhase(p: string, seconds: number?)
	phase = p
	phaseEnds = seconds and (os.clock() + seconds) or 0
	state:SetAttribute("Phase", p)
	state:SetAttribute("PhaseEnds", seconds and (workspace:GetServerTimeNow() + seconds) or 0)
end

local function announce(text: string, color: Color3?, seconds: number?)
	remotes.Announce:FireAllClients(text, color or Color3.new(1, 1, 1), seconds or 3)
end

local function sideOfSquad(squad: number): string
	local attacking = (round <= Config.HALF_TIME_AFTER) and 1 or 2
	return squad == attacking and "Attackers" or "Defenders"
end

local function squadOfSide(side: string): number
	return sideOfSquad(1) == side and 1 or 2
end

-- every fighter this round: real players' characters + bots
local function fighters()
	local out = {}
	for _, p in ipairs(readyPlayers()) do
		if p.Character and Combat.isAlive(p.Character) then
			table.insert(out, p.Character)
		end
	end
	for _, b in ipairs(Bots.all()) do
		if Combat.isAlive(b) then
			table.insert(out, b)
		end
	end
	return out
end

local function aliveOn(side: string): number
	local n = 0
	for _, m in ipairs(fighters()) do
		if Combat.sideOf(m) == side then
			n += 1
		end
	end
	return n
end

local function credit(entity: Instance, amount: number)
	entity:SetAttribute("Credits", math.clamp((entity:GetAttribute("Credits") or 0) + amount, 0, Config.MAX_CREDITS))
end

local function holderOf(model: Model): Instance
	return Players:GetPlayerFromCharacter(model) or model
end

-- squads: real players are split evenly; bots top both squads up to TEAM_SIZE
local function assignSquads()
	local counts = { 0, 0 }
	for _, p in ipairs(readyPlayers()) do
		local s = p:GetAttribute("Squad")
		if s then
			counts[s] += 1
		end
	end
	for _, p in ipairs(readyPlayers()) do
		if not p:GetAttribute("Squad") and (counts[1] < Config.TEAM_SIZE or counts[2] < Config.TEAM_SIZE) then
			local s = counts[1] <= counts[2] and 1 or 2
			p:SetAttribute("Squad", s)
			p:SetAttribute("Credits", Config.START_CREDITS)
			counts[s] += 1
		end
	end
	return counts
end

-- ---------------------------------------------------------------- legend picks (one per legend per team)
local Operators = require(ReplicatedStorage.Shared.Operators)
local HttpService = game:GetService("HttpService")
local picks = { {}, {} } -- picks[squad][legendId] = player name
local function publishPicks()
	state:SetAttribute("Picks", HttpService:JSONEncode({ ["1"] = picks[1], ["2"] = picks[2] }))
end
local function legendFree(squad: number, id: string): boolean
	return picks[squad][id] == nil
end
local function lockLegend(p: Player, id: string): boolean
	local squad = p:GetAttribute("Squad")
	if not squad or not Operators.list[id] or p:GetAttribute("Legend") or not legendFree(squad, id) then
		return false
	end
	picks[squad][id] = p.Name
	p:SetAttribute("Legend", id)
	p:SetAttribute("Hover", nil)
	publishPicks()
	return true
end
local function autoLock(p: Player)
	if p:GetAttribute("Legend") or not p:GetAttribute("Squad") then
		return
	end
	local squad = p:GetAttribute("Squad")
	for _, id in ipairs({ p:GetAttribute("Hover"), p:GetAttribute("SelectedOperator") }) do
		if id and lockLegend(p, id) then
			return
		end
	end
	for _, id in ipairs(Operators.order) do
		if legendFree(squad, id) then
			lockLegend(p, id)
			return
		end
	end
end
local function resetPicks()
	picks = { {}, {} }
	for _, p in ipairs(Players:GetPlayers()) do
		p:SetAttribute("Legend", nil)
		p:SetAttribute("Hover", nil)
	end
	publishPicks()
end
-- legends no player on this squad has: the bots get these
local function botLegends(squad: number)
	local out = {}
	for _, id in ipairs(Operators.order) do
		if legendFree(squad, id) then
			table.insert(out, id)
		end
	end
	return out
end

Players.PlayerRemoving:Connect(function(p)
	local squad, id = p:GetAttribute("Squad"), p:GetAttribute("Legend")
	if squad and id and picks[squad][id] == p.Name then
		picks[squad][id] = nil -- a bot takes the legend over from the next round
		publishPicks()
	end
end)

local function updateTeamsUi()
	for _, p in ipairs(readyPlayers()) do
		local s = p:GetAttribute("Squad")
		if s then
			p:SetAttribute("Side", sideOfSquad(s))
			p.Team = game:GetService("Teams"):FindFirstChild(sideOfSquad(s))
		end
	end
	state:SetAttribute("Round", round)
	state:SetAttribute("Score1", score[1])
	state:SetAttribute("Score2", score[2])
	state:SetAttribute("AttackingSquad", squadOfSide("Attackers"))
end

-- ---------------------------------------------------------------- the core
local function coreVisual(parent: Instance, cf: CFrame, size: number): BasePart
	-- the bomb: a dark case with a glowing timer display and a blinking red light
	local s = size
	local case = Instance.new("Part")
	case.Name = "Core"
	case.Size = Vector3.new(1.4 * s, 0.7 * s, 1.0 * s)
	case.Color = Color3.fromRGB(34, 36, 40)
	case.Material = Enum.Material.DiamondPlate
	case.CanCollide = false
	case.CFrame = cf
	local function bit(name, size3, offset, color, material)
		local b = Instance.new("Part")
		b.Name = name
		b.Size = size3
		b.Color = color
		b.Material = material
		b.CanCollide = false
		b.CanQuery = false
		b.Massless = true
		b.CFrame = cf * offset
		local w = Instance.new("WeldConstraint")
		w.Part0 = case
		w.Part1 = b
		w.Parent = b
		b.Parent = case
		return b
	end
	bit("Display", Vector3.new(0.7 * s, 0.06, 0.4 * s), CFrame.new(-0.2 * s, 0.36 * s, 0), Config.SIDE_COLORS.Attackers, Enum.Material.Neon)
	bit("Canister", Vector3.new(0.35 * s, 0.5 * s, 0.35 * s), CFrame.new(0.42 * s, 0.5 * s, 0.2 * s), Color3.fromRGB(70, 74, 80), Enum.Material.Metal)
	bit("Canister2", Vector3.new(0.35 * s, 0.5 * s, 0.35 * s), CFrame.new(0.42 * s, 0.5 * s, -0.2 * s), Color3.fromRGB(70, 74, 80), Enum.Material.Metal)
	bit("Wire", Vector3.new(0.9 * s, 0.05, 0.05), CFrame.new(0, 0.38 * s, 0.32 * s), Color3.fromRGB(200, 40, 40), Enum.Material.SmoothPlastic)
	local led = bit("BlinkLight", Vector3.new(0.18 * s, 0.18 * s, 0.18 * s), CFrame.new(0.3 * s, 0.42 * s, -0.32 * s), Color3.fromRGB(255, 40, 30), Enum.Material.Neon)
	led:SetAttribute("Blink", true)
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(255, 80, 50)
	light.Range = 10
	light.Brightness = 2
	light.Parent = led
	case.Parent = parent
	return case
end

local function clearCoreCarrier()
	for _, m in ipairs(fighters()) do
		m:SetAttribute("HasCore", nil)
		local c = m:FindFirstChild("CarriedCore")
		if c then
			c:Destroy()
		end
	end
	for _, p in ipairs(readyPlayers()) do
		if p.Character then
			p.Character:SetAttribute("HasCore", nil)
		end
	end
end

local function giveCore(model: Model)
	clearCoreCarrier()
	if droppedCore then
		droppedCore:Destroy()
		droppedCore = nil
	end
	model:SetAttribute("HasCore", true)
	local torso = model:FindFirstChild("UpperTorso") or model:FindFirstChild("Torso")
	if torso then
		local c = coreVisual(model, torso.CFrame * CFrame.new(0, -0.2, 1.35) * CFrame.Angles(math.pi / 2, 0, 0), 1.0)
		c.Name = "CarriedCore"
		c.Massless = true
		local w = Instance.new("WeldConstraint")
		w.Part0 = torso
		w.Part1 = c
		w.Parent = c
	end
	local player = Players:GetPlayerFromCharacter(model)
	if player then
		remotes.Announce:FireClient(player, "💣 YOU HAVE THE BOMB: PLANT IT ON A (A LANE) OR B (C LANE)", Config.SIDE_COLORS.Attackers, 4)
	end
end

local function dropCore(at: Vector3)
	clearCoreCarrier()
	droppedCore = coreVisual(map.model, CFrame.new(at.X, 0.6, at.Z), 1.3)
	droppedCore.Anchored = true
	droppedCore.Name = "DroppedCore"
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Pick up bomb"
	prompt.ObjectText = "Bomb"
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 9
	prompt.Parent = droppedCore
	prompt.Triggered:Connect(function(player)
		local c = player.Character
		if c and Combat.isAlive(c) and Combat.sideOf(c) == "Attackers" and phase == "Action" then
			giveCore(c)
		end
	end)
end

local function endRound(winnerSide: string, reason: string)
	if phase == "RoundEnd" or phase == "MatchEnd" then
		return
	end
	local squad = squadOfSide(winnerSide)

	score[squad] += 1
	Bots.roundEnded(winnerSide)
	actions = {}
	announce(string.upper(winnerSide) .. " WIN: " .. reason, Config.SIDE_COLORS[winnerSide], Config.ROUND_END_TIME)
	-- economy + career
	for _, p in ipairs(readyPlayers()) do
		if p:GetAttribute("Squad") then
			Profile.stat(p, "RoundsPlayed")
			if p:GetAttribute("Squad") == squad then
				Profile.stat(p, "RoundsWon")
				Profile.addXP(p, Config.XP.ROUND_WIN, "Round won")
			end
			credit(p, p:GetAttribute("Squad") == squad and Config.WIN_CREDITS or Config.LOSS_CREDITS)
		end
	end
	for _, b in ipairs(Bots.all()) do
		credit(b, b:GetAttribute("Squad") == squad and Config.WIN_CREDITS or Config.LOSS_CREDITS)
	end
	updateTeamsUi()
	setPhase("RoundEnd", Config.ROUND_END_TIME)
end

-- ---------------------------------------------------------------- plant / defuse
local function tryAction(model: Model, kind: string)
	if not Combat.isAlive(model) then
		return
	end
	local root = model:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	if kind == "plant" then
		if phase ~= "Action" or not model:GetAttribute("HasCore") or not MapBuilder.siteAt(map.sites, root.Position) then
			return
		end
	elseif kind == "defuse" then
		if phase ~= "Planted" or Combat.sideOf(model) ~= "Defenders" or not coreModel then
			return
		end
		if (coreModel.Position - root.Position).Magnitude > 9 then
			return
		end
	else
		return
	end
	if not actions[model] then
		actions[model] = { kind = kind, started = os.clock(), pos = root.Position }
		model:SetAttribute("Action", kind)
		model:SetAttribute("ActionEnds", workspace:GetServerTimeNow() + (kind == "plant" and Config.PLANT_TIME or Config.DEFUSE_TIME))
	end
end

local function cancelAction(model: Model)
	actions[model] = nil
	model:SetAttribute("Action", nil)
end

local function completeAction(model: Model, a)
	cancelAction(model)
	local root = model:FindFirstChild("HumanoidRootPart")
	local actor = Players:GetPlayerFromCharacter(model)
	if actor then
		Profile.stat(actor, "Objectives")
		Profile.addXP(actor, Config.XP.OBJECTIVE, a.kind == "plant" and "Core planted" or "Core defused")
	end
	if a.kind == "plant" then
		plantedSite = MapBuilder.siteAt(map.sites, root.Position)
		clearCoreCarrier()
		coreModel = coreVisual(map.model, CFrame.new(root.Position.X, 0.75, root.Position.Z), 1.8)
		coreModel.Anchored = true
		coreModel.Name = "PlantedCore"
		credit(holderOf(model), Config.PLANT_CREDITS)
		state:SetAttribute("PlantedSite", plantedSite)
		announce("💣 BOMB PLANTED ON " .. Config.siteLabel(plantedSite), Config.SIDE_COLORS.Attackers, 3)
		setPhase("Planted", Config.DETONATE_TIME)
	else
		announce("BOMB DEFUSED", Config.SIDE_COLORS.Defenders, 3)
		endRound("Defenders", "bomb defused")
	end
end

-- ---------------------------------------------------------------- spawning
local function spawnPlayer(p: Player, idx: number, at: CFrame?, health: number?, withCore: boolean?)
	local side = p:GetAttribute("Side")
	if not side then
		return
	end
	p:LoadCharacter()
	local char = p.Character or p.CharacterAdded:Wait()
	char:WaitForChild("HumanoidRootPart")
	char:PivotTo(CFrame.new(MapBuilder.spawnPoint(map.spawns[side], idx))
		* CFrame.Angles(0, side == "Attackers" and -math.pi / 2 or math.pi / 2, 0))
	if at then
		char:PivotTo(at) -- taking over a bot: start exactly where it stood
	end
	char:SetAttribute("Side", side)
	if not p:HasAppearanceLoaded() then
		local t = os.clock()
		repeat
			task.wait(0.1)
		until p:HasAppearanceLoaded() or os.clock() - t > 3
	end
	autoLock(p) -- late joiners get a free legend
	Abilities.setup(char, p:GetAttribute("Legend"))
	Gear.apply(char, side, p:GetAttribute("Operator"))
	char.ChildAdded:Connect(function(c)
		if c:IsA("Accessory") then
			c:Destroy() -- late-loading avatar accessories
		end
	end)
	local hum = char:FindFirstChildOfClass("Humanoid")
	local title = Config.rewardsAt(p:GetAttribute("Level") or 1)
	hum.DisplayName = title and ("[" .. title.name .. "] " .. p.DisplayName) or p.DisplayName
	hum.Died:Connect(function()
		if char:GetAttribute("HasCore") then
			dropCore(char:GetPivot().Position)
		end
		-- dead players lose their gear
		p:SetAttribute("Primary", nil)
		p:SetAttribute("Secondary", nil)
	end)
	Combat.give(char, p:GetAttribute("Secondary") or Weapons.DEFAULT_SIDEARM)
	local primary = p:GetAttribute("Primary")
	if primary then
		Combat.give(char, primary)
	end
	if health then
		hum.Health = math.clamp(health, 1, hum.MaxHealth)
	end
	if phase == "Buy" then
		char:SetAttribute("Frozen", true)
	end
	if withCore then
		giveCore(char)
	end
end

-- ---------------------------------------------------------------- joining mid-match: take over a bot
-- A player who presses PLAY while a round is running replaces a living bot on their team straight away:
-- same spot, health, armour, gun, money and legend (and the bomb, if the bot had it).
local lateJoiners: { [Player]: boolean } = {}
local function takeOverBot(p: Player): boolean
	local side, squad = p:GetAttribute("Side"), p:GetAttribute("Squad")
	if not side or not squad or not (phase == "Buy" or phase == "Action" or phase == "Planted") then
		return false
	end
	-- never swap out the team's last fighter: the round would count them as wiped while the player loads in
	if aliveOn(side) < 2 then
		return false
	end
	local bot = nil
	for _, b in ipairs(Bots.all()) do
		if b:GetAttribute("Side") == side and Combat.isAlive(b) and not b:GetAttribute("PhoenixEnds") then
			bot = b
			break
		end
	end
	if not bot then
		return false
	end
	local legend = bot:GetAttribute("Operator")
	local hum = bot:FindFirstChildOfClass("Humanoid")
	local primary, secondary = nil, nil
	for _, t in ipairs(bot:GetChildren()) do
		local w = t:IsA("Tool") and Weapons.list[t:GetAttribute("Weapon") or ""]
		if w and w.slot == "primary" then
			primary = w.name
		elseif w and w.name ~= Weapons.DEFAULT_SIDEARM then
			secondary = w.name
		end
	end
	local at, health, hadCore = bot:GetPivot(), hum and hum.Health or 100, bot:GetAttribute("HasCore") == true
	p:SetAttribute("Credits", bot:GetAttribute("Credits") or Config.START_CREDITS)
	p:SetAttribute("Armor", bot:GetAttribute("Armor") or 0)
	p:SetAttribute("Primary", primary)
	p:SetAttribute("Secondary", secondary)
	-- the player keeps the bot's legend for the rest of the match
	local old = p:GetAttribute("Legend")
	if old and picks[squad][old] == p.Name then
		picks[squad][old] = nil
	end
	p:SetAttribute("Legend", nil)
	if legend then
		lockLegend(p, legend)
	end
	if hadCore then
		clearCoreCarrier()
	end
	bot:Destroy()
	lateJoiners[p] = nil
	task.spawn(spawnPlayer, p, Config.TEAM_SIZE, at, health, hadCore)
	remotes.Announce:FireClient(p, "YOU REPLACED A BOT", Color3.new(1, 1, 1), 2.5)
	return true
end

Players.PlayerRemoving:Connect(function(p)
	lateJoiners[p] = nil
end)

local function spawnEveryone()
	lateJoiners = {}
	Bots.removeAll()
	clearCoreCarrier()
	if droppedCore then
		droppedCore:Destroy()
		droppedCore = nil
	end
	if coreModel then
		coreModel:Destroy()
		coreModel = nil
	end
	plantedSite = nil
	state:SetAttribute("PlantedSite", nil)
	Abilities.clear()

	local perSide = { Attackers = 0, Defenders = 0 }
	for _, p in ipairs(readyPlayers()) do
		local side = p:GetAttribute("Side")
		if side then
			perSide[side] += 1
			task.spawn(spawnPlayer, p, perSide[side])
		end
	end
	-- bots keep their credits between rounds via a small ledger
	RM.botCredits = RM.botCredits or {}
	for _, side in ipairs(Config.SIDES) do
		local squad = squadOfSide(side)
		local leftover = botLegends(squad)
		for i = perSide[side] + 1, Config.TEAM_SIZE do
			-- each bot keeps one name per legend for the whole match
			local legend = table.remove(leftover, 1)
			RM.botNames = RM.botNames or {}
			RM.usedBotNames = RM.usedBotNames or {}
			local nameKey = squad .. ":" .. tostring(legend)
			RM.botNames[nameKey] = RM.botNames[nameKey] or Bots.newName(RM.usedBotNames)
			local b = Bots.spawn(side, squad, MapBuilder.spawnPoint(map.spawns[side], i), legend, RM.botNames[nameKey])
			local key = squad .. ":" .. i
			b:SetAttribute("Credits", RM.botCredits[key] or Config.START_CREDITS)
			b:SetAttribute("LedgerKey", key)
			Bots.buy(b)
			RM.botCredits[key] = b:GetAttribute("Credits")
			b:FindFirstChildOfClass("Humanoid").Died:Connect(function()
				if b:GetAttribute("HasCore") then
					dropCore(b:GetPivot().Position)
				end
			end)
		end
	end
end

local function freeze(on: boolean)
	for _, m in ipairs(fighters()) do
		m:SetAttribute("Frozen", on or nil)
	end
end

-- ---------------------------------------------------------------- buy menu
local function onBuy(player: Player, item: string)
	if phase ~= "Buy" or type(item) ~= "string" then
		return
	end
	local char = player.Character
	if not char or not Combat.isAlive(char) then
		return
	end
	local credits = player:GetAttribute("Credits") or 0
	if item == "Armor" then
		if credits >= Config.ARMOR_COST and (player:GetAttribute("Armor") or 0) < Config.ARMOR_POINTS then
			player:SetAttribute("Credits", credits - Config.ARMOR_COST)
			player:SetAttribute("Armor", Config.ARMOR_POINTS)
		end
		return
	end
	local w = Weapons.list[item]
	if not w or credits < w.cost then
		return
	end
	local key = w.slot == "primary" and "Primary" or "Secondary"
	if player:GetAttribute(key) == item or (key == "Secondary" and item == Weapons.DEFAULT_SIDEARM and not player:GetAttribute(key)) then
		return -- already holding it
	end
	player:SetAttribute("Credits", credits - w.cost)
	player:SetAttribute(key, item)
	local tool = Combat.give(char, item)
	local hum = char:FindFirstChildOfClass("Humanoid")
	if hum then
		hum:EquipTool(tool)
	end
end

-- ---------------------------------------------------------------- maps
-- switch to a freshly built map: tell the bots, the clients (GameState.Map) and keep anyone standing safe
local function useMap(built)
	map = built
	if Bots.game then
		Bots.game.sites = map.sites
	end
	Bots.setMap(map.name)
	state:SetAttribute("Map", map.name)
	state:SetAttribute("MapDisplay", map.model:GetAttribute("DisplayName"))
end

-- the next map in the rotation (Foundry -> Dunehold -> Foundry ...)
function RM.nextMapName(current: string): string
	local order = MapBuilder.order
	local i = table.find(order, current) or 0
	return order[i % #order + 1]
end

-- map vote at legend select: the map with the most votes wins; a tie that includes the current map
-- (the rotation's pick) keeps it, otherwise the tie goes to the earlier map in MapBuilder.order.
-- votes: a list of map names (one per player who voted; unknown names are ignored)
-- seconds of legend select kept for the map vote even when everyone has locked a legend
RM.VOTE_GRACE = 10

function RM.mapVoteWinner(votes: { string }, current: string): string
	local count = {}
	for _, v in ipairs(votes) do
		if MapBuilder.maps[v] then
			count[v] = (count[v] or 0) + 1
		end
	end
	local best, bestN = current, count[current] or 0
	for _, name in ipairs(MapBuilder.order) do
		local n = count[name] or 0
		if n > bestN then
			best, bestN = name, n
		end
	end
	return best
end

-- build a map and put anyone still standing on the middle of their spawn pad (always open ground)
local function switchMap(name: string)
	useMap(MapBuilder.build(name))
	-- players still standing from the last match go to the middle of their old spawn pad (always open ground)
	for _, p in ipairs(Players:GetPlayers()) do
		local c = p.Character
		if c and c.Parent then
			local pad = map.spawns[p:GetAttribute("Side") or "Attackers"] or map.spawns.Attackers
			c:PivotTo(CFrame.new(pad.Position + Vector3.new(0, 4, 0)))
		end
	end
end

local function rotateMap()
	switchMap(RM.nextMapName(map.name))
end
RM.rotateMap = rotateMap

-- ---------------------------------------------------------------- main loop
function RM.start(r, builtMap)
	remotes = r
	useMap(builtMap)
	Combat.remotes = remotes
	Combat.canShoot = function()
		return phase == "Action" or phase == "Planted"
	end
	Combat.onKill = function(killer: Model, victim: Model, weapon: string, headshot: boolean)
		Bots.noteKill(killer, victim)
		remotes.KillFeed:FireAllClients(killer.Name, victim.Name, weapon, headshot,
			Config.SIDE_COLORS[Combat.sideOf(killer) or "Attackers"], Config.SIDE_COLORS[Combat.sideOf(victim) or "Defenders"])
		credit(holderOf(killer), Config.KILL_CREDITS)
		cancelAction(victim)
		local kp = Players:GetPlayerFromCharacter(killer)
		if kp then
			Profile.stat(kp, "Kills")
			if headshot then
				Profile.stat(kp, "Headshots")
			end
			Profile.addXP(kp, Config.XP.KILL + (headshot and Config.XP.HEADSHOT_BONUS or 0), headshot and "Headshot" or "Elimination")
		end
		local vp = Players:GetPlayerFromCharacter(victim)
		if vp then
			Profile.stat(vp, "Deaths")
		end
	end

	Bots.remotes = remotes
	Bots.game = {
		sites = map.sites,
		phase = function()
			return phase
		end,
		plantedSite = function()
			return plantedSite
		end,
		corePos = function()
			return coreModel and coreModel.Position or Vector3.zero
		end,
		droppedCorePos = function()
			return droppedCore and droppedCore.Position or nil
		end,
		siteAt = function(pos)
			return MapBuilder.siteAt(map.sites, pos)
		end,
		botAction = function(model, kind)
			tryAction(model, kind)
		end,
		pickupCore = function(model)
			if droppedCore and Combat.isAlive(model) and Combat.sideOf(model) == "Attackers" and phase == "Action"
				and (droppedCore.Position - model:GetPivot().Position).Magnitude < 8 then
				giveCore(model)
			end
		end,
	}

	Abilities.install()
	Abilities.fighters = fighters
	Abilities.active = function()
		return phase == "Action" or phase == "Planted"
	end
	Abilities.announce = function(text)
		announce(text, Color3.fromRGB(255, 140, 60), 2.5)
	end
	remotes.Ability.OnServerEvent:Connect(function(player, slot, aim)
		if player.Character and type(slot) == "number" then
			Abilities.use(player.Character, slot, typeof(aim) == "Vector3" and aim or nil)
		end
	end)
	remotes.SelectOperator.OnServerEvent:Connect(function(player, id)
		Profile.setOperator(player, id)
	end)
	remotes.PickLegend.OnServerEvent:Connect(function(player, id, lock)
		if phase ~= "Select" or type(id) ~= "string" or not Operators.list[id] then
			return
		end
		if lock then
			lockLegend(player, id)
		elseif not player:GetAttribute("Legend") then
			player:SetAttribute("Hover", id)
		end
	end)
	remotes.VoteMap.OnServerEvent:Connect(function(player, name)
		if phase == "Select" and type(name) == "string" and MapBuilder.maps[name] and player:GetAttribute("Ready") then
			player:SetAttribute("MapVote", name)
		end
	end)
	remotes.Buy.OnServerEvent:Connect(onBuy)
	remotes.Fire.OnServerEvent:Connect(function(player, target)
		if typeof(target) == "Vector3" and player.Character then
			Combat.fire(player.Character, target)
		end
	end)
	remotes.Reload.OnServerEvent:Connect(function(player)
		local t = player.Character and Combat.equippedTool(player.Character)
		if t then
			Combat.reload(t)
		end
	end)
	remotes.Action.OnServerEvent:Connect(function(player, kind, begin)
		local c = player.Character
		if not c then
			return
		end
		if begin then
			tryAction(c, kind)
		else
			cancelAction(c)
		end
	end)

	-- plant/defuse progress + round-ending checks
	RunService.Heartbeat:Connect(function()
		for model, a in pairs(actions) do
			local root = model:FindFirstChild("HumanoidRootPart")
			if not Combat.isAlive(model) or not root or (root.Position - a.pos).Magnitude > 3 then
				cancelAction(model)
			elseif os.clock() - a.started >= (a.kind == "plant" and Config.PLANT_TIME or Config.DEFUSE_TIME) then
				completeAction(model, a)
			end
		end
		if phase == "Action" then
			if aliveOn("Defenders") == 0 then
				endRound("Attackers", "defenders eliminated")
			elseif aliveOn("Attackers") == 0 then
				endRound("Defenders", "attackers eliminated")
			end
		elseif phase == "Planted" and aliveOn("Defenders") == 0 then
			endRound("Attackers", "defenders eliminated")
		end
	end)

	-- players who press PLAY during a match join a team and take a bot's place
	task.spawn(function()
		while true do
			task.wait(0.5)
			if phase ~= "Waiting" and phase ~= "MatchEnd" then
				local newcomers = {}
				for _, p in ipairs(readyPlayers()) do
					if not p:GetAttribute("Squad") then
						table.insert(newcomers, p)
					end
				end
				if #newcomers > 0 then
					assignSquads()
					updateTeamsUi()
					for _, p in ipairs(newcomers) do
						if p:GetAttribute("Squad") and phase ~= "Select" then
							lateJoiners[p] = true
						end
					end
				end
				for p in pairs(lateJoiners) do
					if p.Parent and not (p.Character and Combat.isAlive(p.Character)) then
						takeOverBot(p) -- retried until a bot is free or the next round starts
					end
				end
			end
		end
	end)

	task.spawn(function()
		while true do
			-- wait for at least one real player
			setPhase("Waiting")
			while #readyPlayers() == 0 do
				task.wait(1)
			end
			task.wait(2)
			-- a different map every match (the first match uses the map built at server start)
			matchesStarted += 1
			if matchesStarted > 1 then
				local ok, err = pcall(rotateMap)
				if not ok then
					warn("[RoundManager] map rotation failed, staying on " .. tostring(map and map.name) .. ": " .. tostring(err))
					if not (map and map.model and map.model.Parent) then
						useMap(MapBuilder.build(MapBuilder.order[1]))
					end
				end
			end
			score = { 0, 0 }
			round = 0
			RM.botCredits = {}
			for _, p in ipairs(readyPlayers()) do
				p:SetAttribute("Squad", nil)
				p:SetAttribute("Primary", nil)
				p:SetAttribute("Secondary", nil)
				p:SetAttribute("Armor", 0)
			end
			resetPicks()
			RM.botNames, RM.usedBotNames = {}, {}
			Bots.newMatch()
			assignSquads()
			updateTeamsUi()
			for _, p in ipairs(Players:GetPlayers()) do
				p:SetAttribute("MapVote", nil)
			end
			state:SetAttribute("MapOptions", table.concat(MapBuilder.order, ","))
			for name, def in pairs(MapBuilder.maps) do
				state:SetAttribute("MapBlurb_" .. name, def.blurb)
			end
			setPhase("Select", Config.SELECT_TIME)
			announce("MAP: " .. tostring(map.model:GetAttribute("DisplayName")) .. "  ·  SELECT YOUR LEGEND", Color3.new(1, 1, 1), 3)
			local selectEnds = os.clock() + Config.SELECT_TIME
			while os.clock() < selectEnds do
				local waiting, allVoted = false, true
				for _, p in ipairs(readyPlayers()) do
					if not p:GetAttribute("Legend") then
						waiting = true
					end
					if not p:GetAttribute("MapVote") then
						allVoted = false
					end
				end
				-- everyone locked in: start early, but give the map vote a few seconds unless everyone voted
				if not waiting and (allVoted or os.clock() > selectEnds - Config.SELECT_TIME + RM.VOTE_GRACE) then
					break
				end
				task.wait(0.25)
			end
			for _, p in ipairs(readyPlayers()) do
				autoLock(p)
			end
			-- map vote result
			local votes = {}
			for _, p in ipairs(readyPlayers()) do
				local v = p:GetAttribute("MapVote")
				if type(v) == "string" then
					table.insert(votes, v)
				end
			end
			local voted = RM.mapVoteWinner(votes, map.name)
			if voted ~= map.name then
				local ok, err = pcall(switchMap, voted)
				if ok then
					announce("MAP VOTE: " .. tostring(map.model:GetAttribute("DisplayName")), Color3.fromRGB(255, 214, 90), 3)
					task.wait(1.5)
				else
					warn("[RoundManager] map vote switch failed, staying on " .. tostring(map and map.name) .. ": " .. tostring(err))
					if not (map and map.model and map.model.Parent) then
						useMap(MapBuilder.build(MapBuilder.order[1]))
					end
				end
			end
			announce("MATCH STARTING", Color3.new(1, 1, 1), 3)
			task.wait(2)

			while score[1] < Config.ROUNDS_TO_WIN and score[2] < Config.ROUNDS_TO_WIN do
				if #readyPlayers() == 0 then
					break
				end
				round += 1
				if round == Config.HALF_TIME_AFTER + 1 then
					announce("HALF TIME: SIDES SWAP", Color3.new(1, 1, 1), 4)
					for _, p in ipairs(readyPlayers()) do
						p:SetAttribute("Primary", nil)
						p:SetAttribute("Secondary", nil)
						p:SetAttribute("Armor", 0)
						p:SetAttribute("Credits", Config.START_CREDITS)
					end
					RM.botCredits = {}
				end
				assignSquads()
				updateTeamsUi()
				spawnEveryone()
				task.wait(1)
				-- core goes to a random attacker (bots included)
				local attackers = {}
				for _, m in ipairs(fighters()) do
					if Combat.sideOf(m) == "Attackers" then
						table.insert(attackers, m)
					end
				end
				if #attackers > 0 then
					giveCore(attackers[math.random(#attackers)])
				end

				setPhase("Buy", Config.BUY_TIME)
				freeze(true)
				announce("ROUND " .. round .. " · BUY PHASE", Color3.new(1, 1, 1), 2.5)
				task.wait(Config.BUY_TIME)
				freeze(false)

				setPhase("Action", Config.ROUND_TIME)
				announce("GO!", Config.SIDE_COLORS.Attackers, 1.5)
				while phase == "Action" or phase == "Planted" do
					if os.clock() >= phaseEnds then
						if phase == "Action" then
							endRound("Defenders", "time ran out")
						else
							announce("💥 THE BOMB EXPLODED", Config.SIDE_COLORS.Attackers, 3)
							if coreModel then
								local boom = Instance.new("Explosion")
								boom.Position = coreModel.Position
								boom.BlastRadius = 30
								boom.BlastPressure = 0
								boom.DestroyJointRadiusPercent = 0
								boom.Parent = workspace
							end
							endRound("Attackers", "bomb exploded")
						end
					end
					task.wait(0.1)
				end
				-- save bot credits for next round
				for _, b in ipairs(Bots.all()) do
					local key = b:GetAttribute("LedgerKey")
					if key then
						RM.botCredits[key] = b:GetAttribute("Credits")
					end
				end
				-- survivors keep their primary weapon
				for _, p in ipairs(readyPlayers()) do
					if not (p.Character and Combat.isAlive(p.Character)) then
						p:SetAttribute("Primary", nil)
						p:SetAttribute("Secondary", nil)
						p:SetAttribute("Armor", 0)
					end
				end
				task.wait(Config.ROUND_END_TIME)
			end

			local winner = score[1] >= Config.ROUNDS_TO_WIN and 1 or 2
			setPhase("MatchEnd", Config.MATCH_END_TIME)
			state:SetAttribute("Winner", winner)
			for _, p in ipairs(readyPlayers()) do
				if p:GetAttribute("Squad") then
					Profile.stat(p, "MatchesPlayed")
					Profile.addXP(p, Config.XP.MATCH_PLAYED, "Match played")
					if p:GetAttribute("Squad") == winner then
						Profile.stat(p, "MatchesWon")
						Profile.addXP(p, Config.XP.MATCH_WIN, "Match won")
					end
				end
			end
			announce("SQUAD " .. winner .. " WINS THE MATCH " .. score[winner] .. "–" .. score[3 - winner], Color3.fromRGB(255, 210, 90), Config.MATCH_END_TIME)
			task.wait(Config.MATCH_END_TIME)
			Bots.removeAll()
		end
	end)
end

return RM
