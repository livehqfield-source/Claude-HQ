-- Flight recorder for bot movement on real servers (the Roblox test servers have no physics or players,
-- so bugs like "bots stand still" can only be seen in real games). Every 5 s during a round it samples each bot:
-- position, distance moved, walk speed, walk order, move direction, humanoid state, Frozen, anchored, physics owner,
-- and its current goal. Server warnings/errors are kept too. Saved to DataStore "FiveStackDiag":
--   "latest"                - the most recent snapshot of the server that saved last
--   "server-<first 8 of JobId>" - per server
-- Read it with tools/read_diag.luau. Writes at most every 30 s (and at round end), well inside DataStore limits.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local LogService = game:GetService("LogService")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Diag = {}

local MAX_LOG = 40
local MAX_SAMPLES = 60

function Diag.start(Bots)
	if RunService:IsStudio() then
		return
	end
	local state = ReplicatedStorage:WaitForChild("GameState")
	local store
	pcall(function()
		store = DataStoreService:GetDataStore("FiveStackDiag")
	end)
	local data = {
		job = string.sub(game.JobId, 1, 8),
		placeVersion = game.PlaceVersion,
		started = os.time(),
		log = {},
		samples = {},
	}
	LogService.MessageOut:Connect(function(msg, kind)
		if kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError then
			table.insert(data.log, os.date("!%H:%M:%S") .. " " .. string.sub(msg, 1, 300))
			if #data.log > MAX_LOG then
				table.remove(data.log, 1)
			end
		end
	end)

	local last = {}
	local function sample()
		local phase = state:GetAttribute("Phase")
		if phase ~= "Action" and phase ~= "Planted" and phase ~= "Buy" then
			return
		end
		local bots = {}
		for _, m in ipairs(Bots.all()) do
			local hum = m:FindFirstChildOfClass("Humanoid")
			local root = m:FindFirstChild("HumanoidRootPart")
			if hum and root and hum.Health > 0 then
				local p = root.Position
				local moved = last[m] and (p - last[m]).Magnitude or -1
				last[m] = p
				local owner = "?"
				pcall(function()
					local o = root:GetNetworkOwner()
					owner = o and ("player " .. o.Name) or "server"
				end)
				local info = Bots.debugInfo(m) or {}
				local goal = info.goal
				local w = hum.WalkToPoint
				table.insert(bots, string.format(
					"%s pos(%.0f,%.1f,%.0f) moved %.1f ws %.0f walkTo(%.0f,%.0f) dir(%.1f,%.1f) %s frozen=%s anch=%s owner=%s goal=%s role=%s",
					m.Name, p.X, p.Y, p.Z, moved, hum.WalkSpeed, w.X, w.Z, hum.MoveDirection.X, hum.MoveDirection.Z,
					(tostring(hum:GetState()):gsub("Enum.HumanoidStateType.", "")), tostring(m:GetAttribute("Frozen")),
					tostring(root.AssemblyRootPart and root.AssemblyRootPart.Anchored), owner,
					goal and string.format("(%.0f,%.0f)", goal.X, goal.Z) or "none", tostring(info.role)))
			end
		end
		data.maxPlayers = math.max(data.maxPlayers or 0, #Players:GetPlayers())
		table.insert(data.samples, {
			t = os.date("!%H:%M:%S"),
			phase = phase,
			map = state:GetAttribute("Map"),
			players = #Players:GetPlayers(),
			unsticks = Bots.unsticks,
			bots = bots,
		})
		if #data.samples > MAX_SAMPLES then
			table.remove(data.samples, 1)
		end
	end

	local function save()
		if not store then
			return
		end
		data.saved = os.time()
		-- only servers where someone actually played may replace "latest" (test runs have no players)
		if (data.maxPlayers or 0) > 0 then
			pcall(function()
				store:SetAsync("latest", data)
			end)
		end
		pcall(function()
			store:SetAsync("server-" .. data.job, data)
		end)
	end

	task.spawn(function()
		local n = 0
		while true do
			task.wait(5)
			pcall(sample)
			n += 1
			if n % 6 == 0 and #Players:GetPlayers() > 0 then
				save()
			end
		end
	end)
	state:GetAttributeChangedSignal("Phase"):Connect(function()
		local phase = state:GetAttribute("Phase")
		if phase == "RoundEnd" or phase == "MatchEnd" or phase == "Waiting" then
			task.spawn(save)
		end
	end)
	game:BindToClose(save)
end

return Diag
