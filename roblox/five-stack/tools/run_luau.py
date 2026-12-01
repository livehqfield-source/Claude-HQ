#!/usr/bin/env python3
"""Run a Luau script on a real Roblox server running the published FIVE STACK place (Open Cloud Luau Execution).
The API key is injected by the session's network proxy for apis.roblox.com.

    python3 tools/run_luau.py script.luau [timeout_seconds]
Prints the task state, the returned values and the server log.
"""
import json
import sys
import time
import urllib.request

BASE = "https://apis.roblox.com/cloud/v2/"
PLACE = "universes/10780189745/places/122144075036419"
HEAD = {"x-api-key": "x", "Content-Type": "application/json"}


def call(method, url, body=None):
    req = urllib.request.Request(url, method=method, headers=HEAD, data=json.dumps(body).encode() if body is not None else None)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b"{}")


def main():
    script = open(sys.argv[1]).read()
    timeout = int(sys.argv[2]) if len(sys.argv) > 2 else 120
    task = call("POST", BASE + PLACE + "/luau-execution-session-tasks", {"script": script, "timeout": f"{timeout}s"})
    path = task["path"]
    while task.get("state") in ("QUEUED", "PROCESSING"):
        time.sleep(3)
        task = call("GET", BASE + path)
    print("STATE:", task.get("state"))
    if task.get("error"):
        print("ERROR:", json.dumps(task["error"], indent=1))
    if task.get("output"):
        print("OUTPUT:", json.dumps(task["output"].get("results"), indent=1))
    try:
        logs = call("GET", BASE + path + "/logs")
        for chunk in logs.get("luauExecutionSessionTaskLogs", []):
            for line in chunk.get("messages", []):
                print("LOG:", line)
    except Exception as e:  # logs are optional
        print("(no logs:", e, ")")


if __name__ == "__main__":
    main()
