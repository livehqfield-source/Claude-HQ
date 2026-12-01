-- Bot movement test on a real Roblox server: build the map, spawn 5 bots per side, start "Action",
-- and report how far each bot walks and where it ends up. Run with tools/run_luau.py.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local RunService = game:GetService("RunService")
local Config = require(RS.Shared.Config)

-- what Main.server.lua normally sets up
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local remotesFolder = Instance.new("Folder")
remotesFolder.Name = "Remotes"
local r = {}
for _, name in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope" }) do
	local ev = Instance.new("RemoteEvent")
	ev.Name = name
	ev.Parent = remotesFolder
	r[name] = ev
end
remotesFolder.Parent = RS

local Server = SSS.Server
local MapBuilder = require(Server.MapBuilder)
local Combat = require(Server.Combat)
local Bots = require(Server.Bots)
local Abilities = require(Server.Abilities)
local map = MapBuilder.build()
Combat.remotes = r
Combat.canShoot = function() return true end
Abilities.install()
Abilities.fighters = function()
	return Bots.all()
end
Abilities.active = function()
	return true
end

local phase = "Buy"
state:SetAttribute("Phase", phase)
state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 100)
Bots.remotes = r
Bots.game = {
	sites = map.sites,
	phase = function() return phase end,
	plantedSite = function() return nil end,
	corePos = function() return Vector3.zero end,
	droppedCorePos = function() return nil end,
	siteAt = function(pos) return MapBuilder.siteAt(map.sites, pos) end,
	botAction = function() end,
	pickupCore = function() end,
}
local bots = {}
for _, side in ipairs(Config.SIDES) do
	for i = 1, 5 do
		local b = Bots.spawn(side, side == "Attackers" and 1 or 2, MapBuilder.spawnPoint(map.spawns[side], i), nil, nil)
		b:SetAttribute("Credits", 3500)
		Bots.buy(b)
		table.insert(bots, { m = b, start = b:GetPivot().Position, side = side })
	end
end
local beats = 0
RunService.Heartbeat:Connect(function() beats += 1 end)
task.wait(1)
phase = "Action"
state:SetAttribute("Phase", phase)
state:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + 100)
local t0 = os.clock()
task.wait(8)
-- diagnostics
local probe = Instance.new("Part")
probe.Position = Vector3.new(0, 30, 0)
probe.Parent = workspace
task.wait(2)
local b1 = bots[1].m
local root = b1:FindFirstChild("HumanoidRootPart")
local hum1 = b1:FindFirstChildOfClass("Humanoid")
local PFS = game:GetService("PathfindingService")
local path = PFS:CreatePath({ AgentRadius = 2.2, AgentHeight = 5, AgentCanJump = true })
local okp, errp = pcall(function() path:ComputeAsync(root.Position, Vector3.new(20, 0, -46)) end)
local diag = string.format("probe y=%.1f (falls if physics runs) | root anchored=%s | state=%s | movedir=%s | path ok=%s %s status=%s wps=%d",
	probe.Position.Y, tostring(root.Anchored), tostring(hum1:GetState()), tostring(hum1.MoveDirection), tostring(okp), tostring(errp), tostring(path.Status), #path:GetWaypoints())
local out = { diag, string.format("heartbeats=%d in %.1fs", beats, os.clock() - t0) }
for _, b in ipairs(bots) do
	local p = b.m:GetPivot().Position
	local hum = b.m:FindFirstChildOfClass("Humanoid")
	local tool = b.m:FindFirstChildOfClass("Tool")
	local wtp = hum and hum.WalkToPoint or Vector3.zero
	table.insert(out, string.format("%s %-12s moved %5.1f  told to walk to (%.0f, %.0f)  speed %s  gun %s", b.side, b.m.Name, (p - b.start).Magnitude, wtp.X, wtp.Z,
		hum and tostring(hum.WalkSpeed) or "?", tool and tool.Name or "-"))
end
return table.concat(out, "\n")
