#!/usr/bin/env bash
# Build FIVE STACK with Rojo and upload it to the (private) Roblox experience via Open Cloud.
# The API key is injected by the session's network proxy for apis.roblox.com; it is never stored here.
#   ./publish.sh            -> Published version (playable by the owner while the game is private)
#   ./publish.sh Saved      -> Saved version only (open it in Studio)
set -euo pipefail
cd "$(dirname "$0")"
UNIVERSE=10780189745
PLACE=122144075036419
TYPE="${1:-Published}"
mkdir -p build
"${ROJO:-$HOME/.cargo/bin/rojo}" build default.project.json -o build/FiveStack.rbxl
curl -sS --fail-with-body -X POST \
  -H "Content-Type: application/octet-stream" \
  --data-binary @build/FiveStack.rbxl \
  "https://apis.roblox.com/universes/v1/${UNIVERSE}/places/${PLACE}/versions?versionType=${TYPE}"
echo
