#!/usr/bin/env python3
"""Turn an export_glb.mjs shot (prefix.glb + prefix.json) into a Jolteon script.
usage: shot2jolt.py prefix engine [spp] [extra jolt lines file] > shot.jolt"""
import json, sys, os
pre, engine = sys.argv[1], sys.argv[2]
spp = int(sys.argv[3]) if len(sys.argv) > 3 else 16
extra = open(sys.argv[4]).read() if len(sys.argv) > 4 else ''
d = json.load(open(pre + '.json')); c = d['cam']
zup = lambda v: (v[0], -v[2], v[1])          # three.js Y-up -> Jolteon Z-up
# copy the .glb with light strengths scaled for Jolteon (three.js candela -> Jolteon watts) and dark lights dropped
import struct
LK = float(os.environ.get('LIGHT_K', '4'))
raw = open(pre + '.glb', 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; gj = json.loads(raw[20:20 + jl]); rest = raw[20 + jl:]
for L in gj.get('extensions', {}).get('KHR_lights_punctual', {}).get('lights', []):
    L['intensity'] = L.get('intensity', 1) * LK
js = json.dumps(gj).encode(); js += b' ' * (-len(js) % 4)
body = struct.pack('<II', len(js), 0x4E4F534A) + js + rest
open(pre + '.j.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body)
p = zup(c['pos']); f = zup(c['dir']); t = tuple(p[i] + f[i] * 10 for i in range(3))
fmt = lambda v: '(' + ', '.join(f'{x:.3f}' for x in v) + ')'
print(f'''set = import("{os.path.basename(pre)}.j.glb", as="set")
{extra}
cam = camera(fov={c['fov']:.1f}, pos={fmt(p)}, target={fmt(t)})
render(engine="{engine}", res=(720, 1280), spp={spp}, tone="agx", denoise="atrous", bloom=0.08, strict=false, ev=EV)''')
