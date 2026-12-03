-- Cover / sightline probe (python3 tools/run_luau.py tools/probe_cover.luau 120). For each map and site:
--   cover  = collidable pieces on or within 4 studs of the site pad that are 2.5-12 studs tall (crouch/stand cover)
--   open%  = share of a grid of points on the site pad visible (eye height) from each attacker entry point
--   spots  = the 6 most exposed grid points (seen from every entry), to place new cover
local SSS = game:GetService("ServerScriptService")
local MapBuilder = require(SSS.Server.MapBuilder)
local MapIntel = require(SSS.Server.MapIntel)
local out = {}
for _, name in ipairs(MapBuilder.order) do
	local map = MapBuilder.build(name)
	local I = MapIntel[name]
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { map.model }
	for site, pad in pairs(map.sites) do
		local cf, sz = pad.CFrame, pad.Size
		local n = 0
		local op = OverlapParams.new()
		op.FilterType = Enum.RaycastFilterType.Include
		op.FilterDescendantsInstances = { map.model }
		op.RespectCanCollide = true
		for _, p in ipairs(workspace:GetPartBoundsInBox(cf + Vector3.new(0, 4, 0), Vector3.new(sz.X + 8, 6, sz.Z + 8), op)) do
			if p.Size.Y >= 2.5 and p.Size.Y <= 12 and p.Size.X < 20 and p.Size.Z < 20 then
				n += 1
			end
		end
		local entries = { I.entry[site].main, I.entry[site].link }
		local seenBy, total = {}, 0
		local pts = {}
		for gx = -0.45, 0.46, 0.15 do
			for gz = -0.45, 0.46, 0.15 do
				local p = cf:PointToWorldSpace(Vector3.new(gx * sz.X, 0, gz * sz.Z)) + Vector3.new(0, 4.5, 0)
				total += 1
				local c = 0
				for _, e in ipairs(entries) do
					local from = e + Vector3.new(0, 4.5, 0)
					local hit = workspace:Raycast(from, p - from, params)
					if not hit then
						c += 1
					end
				end
				seenBy[#seenBy + 1] = c
				table.insert(pts, { p = p, c = c })
			end
		end
		local vis = { 0, 0 }
		for _, c in ipairs(seenBy) do
			if c >= 1 then
				vis[1] += 1
			end
			if c >= 2 then
				vis[2] += 1
			end
		end
		local exposed = {}
		for _, q in ipairs(pts) do
			if q.c == 2 then
				table.insert(exposed, string.format("(%.0f,%.0f)", q.p.X, q.p.Z))
			end
		end
		table.insert(out, string.format("%s site %s: %d cover pieces; %d%% visible from an entry, %d%% from both; both-seen spots: %s",
			name, site, n, math.floor(100 * vis[1] / total), math.floor(100 * vis[2] / total), table.concat(exposed, " ")))
	end
end
return table.concat(out, "\n")
