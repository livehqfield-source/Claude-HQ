--!strict
-- FIVE STACK weapon line-up: 2 pistols, 2 SMGs, 2 assault rifles, 2 snipers.
-- Everything about a gun lives here: stats, accuracy rules, recoil pattern, crosshair, model shape, scope.
export type Weapon = {
	name: string,
	slot: string, -- "primary" | "sidearm"
	category: string, -- "Pistol" | "SMG" | "Rifle" | "Sniper"
	blurb: string,
	cost: number,
	damage: number,
	headMultiplier: number,
	fireRate: number, -- shots per second
	magazine: number,
	reloadTime: number,
	range: number,
	spread: number, -- degrees (first shot uses 35% of this)
	pellets: number,
	auto: boolean,
	color: Color3,
	bloom: number, -- extra spread per shot while spraying (degrees)
	movePenalty: number, -- extra spread when running (degrees)
	recoil: { up: number, side: number, climb: number, sway: number, recover: number, punch: number, shake: number },
	gap: number, -- crosshair gap (pixels)
	heavy: boolean?, -- big muzzle flash
	zoom: { number }?, -- scope field-of-view steps (right mouse / SCOPE button; scroll switches)
	shape: { recv: number, barrel: number, mag: number, stock: number, optic: string?, h: number, pistol: boolean?, revolver: boolean?, bullpup: boolean? },
}

local W: { [string]: Weapon } = {
	-- pistols (sidearm slot)
	["Glock 19"] = {
		name = "Glock 19", slot = "sidearm", category = "Pistol", blurb = "Less damage, more accurate. Free every round.",
		cost = 0, damage = 24, headMultiplier = 3, fireRate = 5, magazine = 17, reloadTime = 1.4, range = 160, spread = 0.8, pellets = 1, auto = false,
		color = Color3.fromRGB(180, 190, 200), bloom = 0.25, movePenalty = 1.2,
		recoil = { up = 0.8, side = 0.12, climb = 1, sway = 0.15, recover = 24, punch = 0.6, shake = 0 }, gap = 5,
		shape = { recv = 1.0, barrel = 0.3, mag = 0.5, stock = 0, h = 0.4, pistol = true },
	},
	["Titan 357"] = {
		name = "Titan 357", slot = "sidearm", category = "Pistol", blurb = "More damage, less accurate. A headshot kills.",
		cost = 500, damage = 48, headMultiplier = 2.5, fireRate = 1.8, magazine = 6, reloadTime = 2.2, range = 170, spread = 1.8, pellets = 1, auto = false,
		color = Color3.fromRGB(255, 150, 60), bloom = 0.8, movePenalty = 2.4, heavy = true,
		recoil = { up = 2.6, side = 0.4, climb = 1, sway = 0, recover = 14, punch = 2, shake = 0.4 }, gap = 8,
		shape = { recv = 0.9, barrel = 0.75, mag = 0, stock = 0, h = 0.46, pistol = true, revolver = true },
	},
	-- SMGs
	["Viper-7"] = {
		name = "Viper-7", slot = "primary", category = "SMG", blurb = "Less damage, more accurate. Easy to control.",
		cost = 1100, damage = 21, headMultiplier = 2.5, fireRate = 12, magazine = 30, reloadTime = 1.9, range = 120, spread = 1.4, pellets = 1, auto = true,
		color = Color3.fromRGB(120, 255, 90), bloom = 0.07, movePenalty = 0.7,
		recoil = { up = 0.24, side = 0.15, climb = 6, sway = 0.22, recover = 16, punch = 0.2, shake = 0 }, gap = 6,
		shape = { recv = 1.3, barrel = 0.45, mag = 0.8, stock = 0.5, optic = "dot", h = 0.46 },
	},
	["Vector"] = {
		name = "Vector", slot = "primary", category = "SMG", blurb = "Fastest gun in the game, but the magazine empties fast.",
		cost = 1500, damage = 19, headMultiplier = 2.5, fireRate = 17, magazine = 25, reloadTime = 1.8, range = 100, spread = 2.2, pellets = 1, auto = true,
		color = Color3.fromRGB(31, 224, 255), bloom = 0.11, movePenalty = 0.8,
		recoil = { up = 0.2, side = 0.25, climb = 8, sway = 0.35, recover = 16, punch = 0.15, shake = 0 }, gap = 8,
		shape = { recv = 1.5, barrel = 0.5, mag = 1.0, stock = 0.7, optic = "dot", h = 0.62 },
	},
	-- assault rifles
	["M4"] = {
		name = "M4", slot = "primary", category = "Rifle", blurb = "Accurate, best at mid range.",
		cost = 2900, damage = 32, headMultiplier = 3.5, fireRate = 10, magazine = 30, reloadTime = 2.3, range = 220, spread = 0.8, pellets = 1, auto = true,
		color = Color3.fromRGB(255, 122, 26), bloom = 0.07, movePenalty = 2.4,
		recoil = { up = 0.42, side = 0.15, climb = 8, sway = 0.4, recover = 13, punch = 0.4, shake = 0.04 }, gap = 5,
		shape = { recv = 1.9, barrel = 1.1, mag = 0.85, stock = 0.9, optic = "dot", h = 0.48 },
	},
	["AUG Phantom"] = {
		name = "AUG Phantom", slot = "primary", category = "Rifle", blurb = "Hits harder and reaches further, slower to fire.",
		cost = 3100, damage = 38, headMultiplier = 3.5, fireRate = 8.5, magazine = 30, reloadTime = 2.6, range = 280, spread = 1.0, pellets = 1, auto = true,
		color = Color3.fromRGB(255, 205, 70), bloom = 0.1, movePenalty = 2.8,
		recoil = { up = 0.55, side = 0.2, climb = 7, sway = 0.5, recover = 12, punch = 0.5, shake = 0.06 }, gap = 6,
		shape = { recv = 2.3, barrel = 0.9, mag = 0.8, stock = 0, optic = "dot", h = 0.56, bullpup = true },
	},
	-- snipers (right mouse / SCOPE button to zoom; inaccurate when not scoped)
	["Titan .50"] = {
		name = "Titan .50", slot = "primary", category = "Sniper", blurb = "Heavy. One shot kills. Scroll to zoom in and out.",
		cost = 4700, damage = 150, headMultiplier = 1.5, fireRate = 0.6, magazine = 5, reloadTime = 3.4, range = 600, spread = 0.1, pellets = 1, auto = false,
		color = Color3.fromRGB(190, 120, 255), bloom = 0, movePenalty = 6, heavy = true, zoom = { 30, 14 },
		recoil = { up = 3.4, side = 0.4, climb = 1, sway = 0, recover = 8, punch = 2.4, shake = 0.8 }, gap = 3,
		shape = { recv = 2.6, barrel = 2.4, mag = 0.5, stock = 1.3, optic = "scope", h = 0.56 },
	},
	["Ghost AX"] = {
		name = "Ghost AX", slot = "primary", category = "Sniper", blurb = "Fast bolt, less power: a headshot kills, body shots don't.",
		cost = 2600, damage = 85, headMultiplier = 2, fireRate = 1.3, magazine = 7, reloadTime = 2.4, range = 450, spread = 0.2, pellets = 1, auto = false,
		color = Color3.fromRGB(150, 225, 255), bloom = 0, movePenalty = 4.5, heavy = true, zoom = { 32 },
		recoil = { up = 2.2, side = 0.3, climb = 1, sway = 0, recover = 11, punch = 1.6, shake = 0.5 }, gap = 3,
		shape = { recv = 2.2, barrel = 1.8, mag = 0.45, stock = 1.1, optic = "scope", h = 0.46 },
	},
}

local ORDER = { "Glock 19", "Titan 357", "Viper-7", "Vector", "M4", "AUG Phantom", "Titan .50", "Ghost AX" }

return { list = W, order = ORDER, DEFAULT_SIDEARM = "Glock 19" }
