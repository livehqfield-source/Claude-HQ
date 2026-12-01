# Map preview (no Roblox needed)

Runs `MapBuilder.lua` with [Lune](https://lune-org.github.io/docs) to catch errors, dumps every part to `map.json`,
and renders rough previews with three.js in headless Chromium (no Roblox textures; real Roblox looks better).

```bash
cd roblox/five-stack/tools/preview
lune run run.luau ../..                      # -> map.json ("built N parts, M lights")
(cd ../../../../production && NODE_PATH=$PWD/node_modules npx esbuild ../roblox/five-stack/tools/preview/render.js \
  --bundle --format=iife --outfile=../roblox/five-stack/tools/preview/render.bundle.js)
node shot.js "$PWD"                          # -> overview.jpg, attacker_lane_a.jpg, mid.jpg, site_b.jpg
```
