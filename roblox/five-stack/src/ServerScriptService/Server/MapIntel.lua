-- What the bots know about each map: where the sites are, where to plant, stage, enter, hold, retake and
-- wait after a plant, plus how to name a spot in a callout and which lane (A / C) a position is on.
-- Every map in MapBuilder needs an entry here with the same keys.
local V = Vector3.new

local MapIntel = {}

-- ---------------------------------------------------------------- map 1: Foundry
MapIntel.Foundry = {
	site = { A = V(60, 0, -52), B = V(60, 0, 52) },
	plant = { A = { V(58, 0, -48), V(64, 0, -56), V(52, 0, -54) }, B = { V(58, 0, 48), V(64, 0, 56), V(52, 0, 54) } },
	-- where attackers regroup before hitting a site, per route
	stage = { A = { main = V(20, 0, -46), link = V(30, 0, -8) }, B = { main = V(20, 0, 46), link = V(30, 0, 8) } },
	entry = { A = { main = V(36, 0, -44), link = V(50, 0, -24) }, B = { main = V(36, 0, 44), link = V(50, 0, 24) } },
	-- defender hold spots: { stand, look-at }
	hold = {
		A = { { V(72, 0, -40), V(34, 0, -44) }, { V(54, 0, -61), V(34, 0, -44) }, { V(68, 0, -30), V(50, 0, -18) } },
		B = { { V(72, 0, 40), V(34, 0, 44) }, { V(48, 0, 60), V(34, 0, 44) }, { V(68, 0, 30), V(50, 0, 18) } },
		mid = { { V(64, 0, 6), V(25, 0, 0) }, { V(64, 0, -6), V(25, 0, 0) } },
	},
	retake = { A = V(88, 0, -28), B = V(88, 0, 28) },
	postplant = { A = { V(43, 0, -36), V(77, 0, -49), V(50, 0, -60), V(41, 0, -58) }, B = { V(43, 0, 36), V(77, 0, 49), V(50, 0, 60), V(41, 0, 58) } },
	mid = V(-10, 0, 0),
	lurk = { A = V(-20, 0, -60), B = V(-20, 0, 60) },
	-- which site's lane a position is on ("A", "B" or nil for mid/spawns)
	zone = function(p: Vector3): string?
		if math.abs(p.Z) > 22 then
			return p.Z < 0 and "A" or "B"
		end
		return nil
	end,
	-- callout name for a position (site pads are named by the caller first)
	area = function(p: Vector3): string
		if p.X < -90 then
			return "attacker spawn"
		elseif p.X > 80 then
			return "defender spawn"
		elseif p.X >= 32 then
			return p.Z < -22 and "A site" or (p.Z > 22 and "B site" or "courtyard")
		end
		return p.Z < -22 and "A lane" or (p.Z > 22 and "C lane" or "B lane (mid)")
	end,
}

-- ---------------------------------------------------------------- map 2: Dunehold
-- A gate opening: x 26, z -70..-54. Spice Alley (mid -> A): x 56..68 at z -30.
-- B gate opening: x 42, z 44..60. Tannery (mid -> B): x 46..56 at z 30. Garrison doors at x 99.
MapIntel.Dunehold = {
	site = { A = V(48, 0, -56), B = V(70, 0, 58) },
	plant = { A = { V(48, 0, -50), V(56, 0, -58), V(42, 0, -52) }, B = { V(68, 0, 54), V(74, 0, 62), V(62, 0, 58) } },
	stage = { A = { main = V(10, 0, -62), link = V(62, 0, -14) }, B = { main = V(26, 0, 52), link = V(51, 0, 14) } },
	entry = { A = { main = V(31, 0, -57), link = V(62, 0, -38) }, B = { main = V(49, 0, 52), link = V(51, 0, 38) } },
	hold = {
		A = { { V(62, 0, -70), V(26, 0, -62) }, { V(74, 0, -42), V(62, 0, -28) }, { V(36, 0, -78), V(26, 0, -62) } },
		B = { { V(84, 0, 52), V(42, 0, 52) }, { V(64, 0, 40), V(51, 0, 28) }, { V(84, 0, 70), V(42, 0, 52) } },
		mid = { { V(64, 0, 6), V(0, 0, 0) }, { V(64, 0, -8), V(0, 0, 0) } },
	},
	retake = { A = V(108, 0, -54), B = V(108, 0, 54) },
	postplant = { A = { V(32, 0, -38), V(62, 0, -64), V(76, 0, -48), V(34, 0, -78) }, B = { V(50, 0, 66), V(86, 0, 58), V(62, 0, 46), V(48, 0, 80) } },
	mid = V(-10, 0, 0),
	lurk = { A = V(-30, 0, -64), B = V(-30, 0, 64) },
	zone = function(p: Vector3): string?
		if math.abs(p.Z) > 30 then
			return p.Z < 0 and "A" or "B"
		end
		return nil
	end,
	area = function(p: Vector3): string
		if p.X < -90 then
			return "attacker spawn"
		elseif p.X > 100 then
			return "defender spawn"
		elseif p.Z < -30 then
			return p.X >= 26 and "A site (fountain court)" or "A lane"
		elseif p.Z > 30 then
			return p.X >= 42 and "B site (bazaar)" or "C lane"
		end
		return p.X >= 26 and "well plaza" or "B lane (mid)"
	end,
}

return MapIntel
