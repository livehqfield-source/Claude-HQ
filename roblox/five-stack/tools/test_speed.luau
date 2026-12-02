-- Walk speed test (run with: python3 tools/run_luau.py tools/test_speed.luau 120).
-- Bots stand still in the real game when their WalkSpeed is stuck at 0. The Abilities heartbeat sets every
-- fighter's speed (0 while Frozen in the buy phase), so any error in that loop freezes everyone. This test
-- casts every legend's zones on enemies, kills and removes the casters mid-zone, and checks that speeds still
-- come back to normal after the buy phase and nothing errors.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local LogService = game:GetService("LogService")
local Config = require(RS.Shared.Config)
local Operators = require(RS.Shared.Operators)
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local rf = Instance.new("Folder")
rf.Name = "Remotes"
local r = {}
for _, n in ipairs({ "Fire", "Reload", "Buy", "Action", "Tracer", "Announce", "KillFeed", "Play", "XP", "Ability", "SelectOperator", "PickLegend", "HitMarker", "Callout", "Scope", "VoteMap" }) do
	local e = Instance.new("RemoteEvent")
	e.Name = n
	e.Parent = rf
	r[n] = e
end
rf.Parent = RS
local MapBuilder = require(SSS.Server.MapBuilder)
local Bots = require(SSS.Server.Bots)
local Combat = require(SSS.Server.Combat)
local Abilities = require(SSS.Server.Abilities)
local errors = {}
LogService.MessageOut:Connect(function(msg, kind)
	if kind == Enum.MessageType.MessageError or (kind == Enum.MessageType.MessageWarning and msg:find("%[")) then
		table.insert(errors, msg)
	end
end)
local map = MapBuilder.build("Foundry")
Combat.remotes = r
Combat.canShoot = function()
	return true
end
local active = true
Abilities.install()
Abilities.fighters = function()
	return Bots.all()
end
Abilities.active = function()
	return active
end
local out, fails = {}, 0
local function check(ok, msg)
	table.insert(out, (ok and "PASS " or "FAIL ") .. msg)
	if not ok then
		fails += 1
	end
end
-- casters (attackers) and targets (defenders) close together in the open
local centre = Vector3.new(-40, 3, 0)
local casters, targets = {}, {}
for i, id in ipairs(Operators.order) do
	table.insert(casters, Bots.spawn("Attackers", 1, centre + Vector3.new(-6, 0, (i - 3) * 5), id, "Caster " .. i))
	table.insert(targets, Bots.spawn("Defenders", 2, centre + Vector3.new(6, 0, (i - 3) * 5), id, "Target " .. i))
end
local function speeds(list)
	local lo, hi = math.huge, -math.huge
	for _, m in ipairs(list) do
		if m.Parent and Combat.isAlive(m) then
			local ws = m:FindFirstChildOfClass("Humanoid").WalkSpeed
			lo, hi = math.min(lo, ws), math.max(hi, ws)
		end
	end
	return lo, hi
end
-- buy phase: frozen
for _, m in ipairs(Bots.all()) do
	m:SetAttribute("Frozen", true)
end
task.wait(0.6)
local lo, hi = speeds(Bots.all())
check(hi == 0, "buy phase: everyone frozen (speed " .. lo .. ".." .. hi .. ")")
for _, m in ipairs(Bots.all()) do
	m:SetAttribute("Frozen", nil)
end
task.wait(0.6)
lo, hi = speeds(Bots.all())
check(lo > 0, "action: everyone can walk again (speed " .. lo .. ".." .. hi .. ")")
-- every legend uses both abilities at the targets
for i, c in ipairs(casters) do
	for slot = 1, 2 do
		local ok, err = pcall(Abilities.use, c, slot, targets[i]:GetPivot().Position)
		if not ok then
			table.insert(errors, "use " .. c.Name .. " " .. slot .. ": " .. tostring(err))
		end
	end
end
task.wait(1.5)
-- kill some targets inside zones, remove casters while their zones are still burning
for i = 1, 2 do
	Combat.damage(casters[i], targets[i], 500, false, "test")
end
for i = 1, 3 do
	casters[i]:Destroy()
end
task.wait(3)
-- next round: freeze and unfreeze the survivors
local alive = {}
for _, m in ipairs(Bots.all()) do
	if m.Parent and Combat.isAlive(m) then
		table.insert(alive, m)
		m:SetAttribute("Frozen", true)
	end
end
task.wait(0.6)
lo, hi = speeds(alive)
check(hi == 0, "next buy phase: survivors frozen (speed " .. lo .. ".." .. hi .. ")")
for _, m in ipairs(alive) do
	m:SetAttribute("Frozen", nil)
end
task.wait(8) -- let slows and stuns run out
lo, hi = speeds(alive)
check(lo >= 14, string.format("next action: survivors walk at normal speed again (%d alive, speed %s..%s)", #alive, tostring(lo), tostring(hi)))
check(#errors == 0, "no errors" .. (#errors > 0 and (":\n    " .. table.concat(errors, "\n    ")) or ""))
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
