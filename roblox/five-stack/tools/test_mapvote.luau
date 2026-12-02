-- Map vote logic test (run with: python3 tools/run_luau.py tools/test_mapvote.luau 60).
-- Checks RoundManager.mapVoteWinner and that both maps can be switched to back to back.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local state = Instance.new("Folder")
state.Name = "GameState"
state.Parent = RS
local RM = require(SSS.Server.RoundManager)
local MapBuilder = require(SSS.Server.MapBuilder)

local out, fails = {}, 0
local function eq(got, want, msg)
	if got == want then
		table.insert(out, "PASS " .. msg)
	else
		fails += 1
		table.insert(out, "FAIL " .. msg .. " (got " .. tostring(got) .. ", want " .. tostring(want) .. ")")
	end
end
eq(RM.mapVoteWinner({}, "Foundry"), "Foundry", "no votes keeps the current map")
eq(RM.mapVoteWinner({}, "Dunehold"), "Dunehold", "no votes keeps the current map (Dunehold)")
eq(RM.mapVoteWinner({ "Dunehold" }, "Foundry"), "Dunehold", "one vote for the other map switches")
eq(RM.mapVoteWinner({ "Foundry", "Dunehold" }, "Dunehold"), "Dunehold", "tie keeps the current map")
eq(RM.mapVoteWinner({ "Foundry", "Dunehold" }, "Foundry"), "Foundry", "tie keeps the current map (Foundry)")
eq(RM.mapVoteWinner({ "Foundry", "Foundry", "Dunehold" }, "Dunehold"), "Foundry", "majority wins over the current map")
eq(RM.mapVoteWinner({ "Nowhere", "Nowhere", "Dunehold" }, "Foundry"), "Dunehold", "unknown map names are ignored")
eq(type(RM.VOTE_GRACE) == "number" and RM.VOTE_GRACE > 0 and RM.VOTE_GRACE < require(RS.Shared.Config).SELECT_TIME, true, "vote grace is shorter than legend select")
eq(RM.nextMapName("Foundry"), "Dunehold", "rotation Foundry -> Dunehold")
eq(RM.nextMapName("Dunehold"), "Foundry", "rotation Dunehold -> Foundry")
for _, name in ipairs({ "Dunehold", "Foundry", "Dunehold" }) do
	local ok, m = pcall(MapBuilder.build, name)
	eq(ok and m.name, name, "switch to " .. name)
	local maps = 0
	for _, c in ipairs(workspace:GetChildren()) do
		if c.Name == "Map" then
			maps += 1
		end
	end
	eq(maps, 1, "only one map in workspace after switching to " .. name)
end
table.insert(out, string.format("RESULT: %d failure(s)", fails))
return table.concat(out, "\n")
