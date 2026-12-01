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

-- level-up rewards (free, no Robux): titles show over your head, gun glows recolour your weapons
Config.REWARDS = {
	{ level = 2, kind = "title", name = "Recruit" },
	{ level = 3, kind = "glow", name = "Ember Glow", color = Color3.fromRGB(255, 120, 40) },
	{ level = 5, kind = "title", name = "Sharpshooter" },
	{ level = 7, kind = "glow", name = "Toxic Glow", color = Color3.fromRGB(120, 255, 90) },
	{ level = 10, kind = "title", name = "Veteran" },
	{ level = 12, kind = "glow", name = "Ice Glow", color = Color3.fromRGB(150, 225, 255) },
	{ level = 15, kind = "title", name = "Elite" },
	{ level = 18, kind = "glow", name = "Royal Glow", color = Color3.fromRGB(190, 110, 255) },
	{ level = 20, kind = "title", name = "Commander" },
	{ level = 25, kind = "glow", name = "Gold Glow", color = Color3.fromRGB(255, 205, 70) },
	{ level = 30, kind = "title", name = "Legend" },
}
-- best title and gun glow unlocked at a level (the newest one is used automatically)
function Config.rewardsAt(level: number)
	local title, glow = nil, nil
	for _, r in ipairs(Config.REWARDS) do
		if level >= r.level then
			if r.kind == "title" then
				title = r
			else
				glow = r
			end
		end
	end
	return title, glow
end
function Config.rewardFor(level: number)
	for _, r in ipairs(Config.REWARDS) do
		if r.level == level then
			return r
		end
	end
	return nil
end

-- What players see: A = left lane site, B = the mid lane (no site), C = right lane site.
-- Internally the right site is still keyed "B" (part SiteB), only the label changes.
Config.SITE_LABEL = { A = "A", B = "C" }
function Config.siteLabel(key: string?): string
	return key and (Config.SITE_LABEL[key] or key) or "?"
end

return Config
