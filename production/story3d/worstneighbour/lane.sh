#!/bin/bash
# Render + schedule The Worst Neighbour Ever episodes in order (restart-safe).
# Ep N goes out on 2027-01-(N+1) at 17:00 SAST (15:00Z) on YouTube + TikTok (TikTok inbox mode until the audit passes).
cd "$(dirname "$0")/../.."
for n in "$@"; do
  e=$(printf "ep%02d" $n); d=out/worstneighbour/$e; mkdir -p $d
  if [ ! -f $d/rendered.ok ]; then
    echo "START $e $(date -u +%H:%M)"
    if node story3d/render.mjs --ep story3d/worstneighbour/$e.json > $d/render.log 2>&1; then touch $d/rendered.ok; echo "DONE $e $(date -u +%H:%M)"; else echo "RENDER FAIL $e"; continue; fi
  fi
  if [ ! -f $d/posted.ok ]; then
    day=$(date -u -d "2027-01-01 +$n day" +%Y-%m-%d)
    if python3 story3d/post_livehq.py --series worstneighbour --ep $n --at "${day}T15:00:00Z" > $d/post.log 2>&1; then touch $d/posted.ok; echo "POSTED $e $day"; tail -1 $d/post.log; else echo "POST FAIL $e"; tail -2 $d/post.log; fi
  fi
done
echo "LANE DONE $*"
