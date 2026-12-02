#!/bin/bash
# Render episodes sequentially. Usage: story3d/render_all.sh [-d underdogs] 1 2 3 ...
# Default script folder: story3d/episodes (Level 1 Human). Logs: out/<slug>/epNN/render.log
cd "$(dirname "$0")/.."
DIR=episodes; SLUG=storymebro
if [ "$1" = "-d" ]; then DIR=$2; SLUG=$2; shift 2; fi
for n in "$@"; do
  e=$(printf "ep%02d" "$n"); mkdir -p out/$SLUG/$e
  echo "START $SLUG $e $(date -u +%H:%M)"
  if node story3d/render.mjs --ep story3d/$DIR/$e.json --stills > out/$SLUG/$e/render.log 2>&1; then echo "DONE $SLUG $e $(date -u +%H:%M)"; else echo "FAIL $SLUG $e"; fi
done
