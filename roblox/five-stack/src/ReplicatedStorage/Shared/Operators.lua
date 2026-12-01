--!strict
-- FIVE STACK operators (owner's designs). Ability 1 = Q (2 charges/round), Ability 2 = F (1 charge/round).
local Operators = {}

Operators.list = {
	Frostfang = {
		id = "Frostfang", emoji = "❄️", role = "Controller · Snow", color = Color3.fromRGB(150, 225, 255),
		abilities = {
			{ id = "Blizzard", name = "Blizzard Strike", desc = "Throw an icy storm. Enemies who run through it are slowed.", charges = 2, thrown = true },
			{ id = "IceWall", name = "Frozen Shield", desc = "Raise a wall of ice that blocks bullets until it is shot apart.", charges = 1 },
		},
	},
	Venomcoil = {
		id = "Venomcoil", emoji = "🐍", role = "Skirmisher · Snake", color = Color3.fromRGB(120, 255, 90),
		abilities = {
			{ id = "Venom", name = "Toxic Bite", desc = "Throw a venom splash. Enemies who walk on it take damage.", charges = 2, thrown = true },
			{ id = "Slither", name = "Shadow Slither", desc = "Move fast and nearly invisible for a few seconds. Hard to target.", charges = 1 },
		},
	},
	Infernox = {
		id = "Infernox", emoji = "🔥", role = "Duelist · Fire", color = Color3.fromRGB(255, 90, 40),
		abilities = {
			{ id = "Flame", name = "Flame Burst", desc = "Throw a fire spot that burns enemies who cross it.", charges = 2, thrown = true },
			{ id = "Phoenix", name = "Phoenix Revival", desc = "Arm it for the round. When you are shot dead you burn for 6 s: get a kill in that time to rise again with half health.", charges = 1 },
		},
	},
	Ironclad = {
		id = "Ironclad", emoji = "🛡️", role = "Tank · Shield", color = Color3.fromRGB(230, 190, 90),
		abilities = {
			{ id = "Fortress", name = "Fortress Mode", desc = "A shield bubble that blocks all damage for a few seconds.", charges = 2 },
			{ id = "Slam", name = "Ground Slam", desc = "Stun and hurt nearby enemies; the shockwave destroys enemy abilities nearby.", charges = 1 },
		},
	},
	Velocity = {
		id = "Velocity", emoji = "⚡", role = "Entry · Speed", color = Color3.fromRGB(255, 235, 60),
		abilities = {
			{ id = "Dash", name = "Lightning Dash", desc = "Dash forward in a flash, damaging enemies in your path.", charges = 2 },
			{ id = "TimeBlur", name = "Time Blur", desc = "Move at blinding speed while nearby enemies are slowed.", charges = 1 },
		},
	},
}

Operators.order = { "Frostfang", "Venomcoil", "Infernox", "Ironclad", "Velocity" }
Operators.default = "Frostfang"

return Operators
