--!strict
-- Our own weapon line-up (original names and stats).
export type Weapon = {
	name: string,
	slot: string, -- "primary" | "sidearm"
	cost: number,
	damage: number,
	headMultiplier: number,
	fireRate: number, -- shots per second
	magazine: number,
	reloadTime: number,
	range: number,
	spread: number, -- degrees
	pellets: number,
	auto: boolean,
	color: Color3,
}

local W: { [string]: Weapon } = {
	Sidearm = { name = "Sidearm", slot = "sidearm", cost = 0, damage = 26, headMultiplier = 3, fireRate = 4, magazine = 12, reloadTime = 1.5, range = 160, spread = 1.2, pellets = 1, auto = false, color = Color3.fromRGB(180, 190, 200) },
	Ripper = { name = "Ripper", slot = "primary", cost = 1600, damage = 22, headMultiplier = 2.5, fireRate = 11, magazine = 30, reloadTime = 2.2, range = 140, spread = 2.4, pellets = 1, auto = true, color = Color3.fromRGB(31, 224, 255) },
	Vanguard = { name = "Vanguard", slot = "primary", cost = 2900, damage = 38, headMultiplier = 4, fireRate = 9, magazine = 25, reloadTime = 2.4, range = 300, spread = 1.0, pellets = 1, auto = true, color = Color3.fromRGB(255, 122, 26) },
	Longshot = { name = "Longshot", slot = "primary", cost = 4400, damage = 145, headMultiplier = 1.5, fireRate = 0.7, magazine = 5, reloadTime = 3, range = 600, spread = 0.1, pellets = 1, auto = false, color = Color3.fromRGB(190, 120, 255) },
	Breaker = { name = "Breaker", slot = "primary", cost = 1800, damage = 14, headMultiplier = 2, fireRate = 1.2, magazine = 6, reloadTime = 2.6, range = 60, spread = 6, pellets = 9, auto = false, color = Color3.fromRGB(255, 210, 80) },
}

local ORDER = { "Sidearm", "Ripper", "Breaker", "Vanguard", "Longshot" }

return { list = W, order = ORDER }
