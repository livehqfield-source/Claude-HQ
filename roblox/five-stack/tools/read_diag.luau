-- Read the bot flight recorder saved by real game servers (python3 tools/run_luau.py tools/read_diag.luau 60).
-- Shows the newest snapshot: place version the server ran, server warnings/errors, and the last bot samples.
local ds = game:GetService("DataStoreService"):GetDataStore("FiveStackDiag")
local ok, d = pcall(function()
	return ds:GetAsync("latest")
end)
if not ok or not d then
	return "no diagnostics saved yet (" .. tostring(d) .. ")"
end
local out = {
	string.format("server %s · place version %s · started %s UTC · saved %s UTC", tostring(d.job), tostring(d.placeVersion),
		os.date("!%d %b %H:%M", d.started or 0), os.date("!%d %b %H:%M:%S", d.saved or 0)),
	"-- warnings/errors (" .. #(d.log or {}) .. "):",
}
for _, l in ipairs(d.log or {}) do
	table.insert(out, "  " .. l)
end
local samples = d.samples or {}
table.insert(out, "-- last samples (" .. #samples .. " kept):")
for i = math.max(1, #samples - 5), #samples do
	local s = samples[i]
	table.insert(out, string.format("[%s] %s on %s, %d player(s), %s unsticks so far", s.t, tostring(s.phase), tostring(s.map), s.players or 0, tostring(s.unsticks or "?")))
	for _, b in ipairs(s.bots or {}) do
		table.insert(out, "  " .. b)
	end
end
return table.concat(out, "\n")
