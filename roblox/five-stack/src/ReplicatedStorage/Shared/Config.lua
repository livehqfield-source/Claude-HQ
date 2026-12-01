--!strict
-- FIVE STACK: all tunable numbers in one place.
local Config = {}

Config.TEAM_SIZE = 5
Config.ROUNDS_TO_WIN = 7
Config.HALF_TIME_AFTER = 6 -- sides swap after this many rounds

Config.SELECT_TIME = 25
Config.BUY_TIME = 15
Config.ROUND_TIME = 100
Config.DETONATE_TIME = 40
Config.PLANT_TIME = 4
Config.DEFUSE_TIME = 7
Config.ROUND_END_TIME = 6
Config.MATCH_END_TIME = 12

Config.START_CREDITS = 800
Config.MAX_CREDITS = 9000
Config.WIN_CREDITS = 3000
Config.LOSS_CREDITS = 1900
Config.PLANT_CREDITS = 300
Config.KILL_CREDITS = 200

Config.ARMOR_COST = 400
Config.ARMOR_POINTS = 50 -- armour absorbs half of incoming damage until it is used up

Config.SIDES = { "Attackers", "Defenders" }
Config.SIDE_COLORS = {
	Attackers = Color3.fromRGB(255, 122, 26),
	Defenders = Color3.fromRGB(31, 224, 255),
}

-- starter missions (progress is saved; XP is awarded once)
Config.XP = { KILL = 100, HEADSHOT_BONUS = 25, ROUND_WIN = 200, OBJECTIVE = 150, MATCH_WIN = 500, MATCH_PLAYED = 250 }
Config.MISSIONS = {
	{ id = "kills", text = "Get 10 eliminations", stat = "Kills", goal = 10, xp = 1000 },
	{ id = "rounds", text = "Win 5 rounds", stat = "RoundsWon", goal = 5, xp = 1000 },
	{ id = "objectives", text = "Plant or defuse the core 3 times", stat = "Objectives", goal = 3, xp = 1500 },
	{ id = "match", text = "Win a match", stat = "MatchesWon", goal = 1, xp = 2500 },
}

return Config
