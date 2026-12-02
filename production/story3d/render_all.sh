#!/bin/bash
# Render episodes sequentially: story3d/render_all.sh 1 2 3 ...  (logs in out/storymebro/epNN/render.log)
cd "$(dirname "$0")/.."
for n in "$@"; do
  e=$(printf "ep%02d" "$n"); mkdir -p out/storymebro/$e
  echo "START $e $(date -u +%H:%M)"
  if node story3d/render.mjs --ep story3d/episodes/$e.json --stills > out/storymebro/$e/render.log 2>&1; then echo "DONE $e $(date -u +%H:%M)"; else echo "FAIL $e"; fi
done
