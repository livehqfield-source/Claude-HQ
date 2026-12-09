// Low-poly stylised sets: street, school, gym, alley, arena (the Pit), rooftop, bedroom, end-card stage.
import * as THREE from 'three';
import { toon, shade } from './character';
import { rng } from './util';

export interface SetInfo { group: THREE.Group; lights: THREE.Light[]; neon?: THREE.Object3D[]; vipY?: number }

const R = rng(42);
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
  return t;
}
export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
export const basic = (color: string) => new THREE.MeshBasicMaterial({ color });
export const glowMat = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function windowsTex(lit: number, base: string, seed: number) {
  const r = rng(seed);
  return canvasTex(128, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 250; y += 22) for (let x = 8; x < 124; x += 20) {
      const on = r() < lit;
      g.fillStyle = on ? (r() < 0.7 ? '#ffd98a' : '#9fe6ff') : 'rgba(10,14,30,0.85)';
      g.fillRect(x, y, 12, 14);
    }
  });
}
/** A ring/row of simple buildings with window textures. */
export function skyline(group: THREE.Group, opts: { z: number; x0: number; x1: number; minH: number; maxH: number; night: boolean; seed: number; depth?: number }) {
  const r = rng(opts.seed);
  let x = opts.x0;
  while (x < opts.x1) {
    const w = 3 + r() * 4, h = opts.minH + r() * (opts.maxH - opts.minH), d = opts.depth || 4 + r() * 3;
    const base = ['#3a4a6b', '#5b4a6e', '#2f5160', '#6b5548', '#4a5560'][Math.floor(r() * 5)];
    const tex = windowsTex(opts.night ? 0.45 : 0.15, base, opts.seed + x * 13);
    tex.repeat.set(w / 3, h / 6);
    const mat = new THREE.MeshToonMaterial({ map: tex, emissive: opts.night ? '#ffffff' : '#000000', emissiveMap: opts.night ? tex : null, emissiveIntensity: opts.night ? 0.55 : 0 });
    const b = box(w, h, d, mat, x + w / 2, h / 2, opts.z - d / 2 - r() * 2, false);
    group.add(b);
    const roof = box(w + 0.2, 0.3, d + 0.2, toon(shade(base, -0.15)), x + w / 2, h + 0.15, b.position.z, false); group.add(roof);
    x += w + 0.3 + r() * 0.8;
  }
}
export function ground(group: THREE.Group, tex: THREE.Texture | null, color: string, size = 80) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshToonMaterial({ color, map: tex || null }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; group.add(m); return m;
}
export function lamp(group: THREE.Group, x: number, z: number, night: boolean, lights: THREE.Light[]) {
  group.add(cyl(0.06, 0.08, 4.2, toon('#2b2f3a'), x, 2.1, z, 6));
  group.add(box(0.9, 0.08, 0.12, toon('#2b2f3a'), x + 0.4, 4.2, z));
  const bulb = box(0.4, 0.1, 0.25, glowMat(night ? '#ffe2a0' : '#d8d8c8'), x + 0.75, 4.12, z, false); group.add(bulb);
  if (night) { const l = new THREE.PointLight('#ffcf8a', 14, 9, 1.6); l.position.set(x + 0.75, 3.9, z); group.add(l); lights.push(l); }
}
export function car(group: THREE.Group, x: number, z: number, color: string, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  g.add(box(2.2, 0.55, 1.0, toon(color), 0, 0.5, 0));
  g.add(box(1.2, 0.45, 0.92, toon(shade(color, -0.1)), -0.1, 0.98, 0));
  g.add(box(1.1, 0.36, 0.94, toon('#9fd4ff'), -0.1, 0.98, 0));
  for (const [wx, wz] of [[-0.7, 0.5], [0.7, 0.5], [-0.7, -0.5], [0.7, -0.5]]) { const w = cyl(0.22, 0.22, 0.16, toon('#151515'), wx, 0.24, wz, 10); w.rotation.x = Math.PI / 2; g.add(w); }
  g.add(box(0.06, 0.14, 0.24, glowMat('#fff4c8'), 1.11, 0.6, 0.3, false)); g.add(box(0.06, 0.14, 0.24, glowMat('#fff4c8'), 1.11, 0.6, -0.3, false));
  group.add(g);
}
export function tree(group: THREE.Group, x: number, z: number, s = 1) {
  group.add(cyl(0.1 * s, 0.14 * s, 1.4 * s, toon('#6b4a2e'), x, 0.7 * s, z, 6));
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * s, 0), toon('#3fa356')); crown.position.set(x, 1.9 * s, z); crown.castShadow = true; group.add(crown);
  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 * s, 0), toon('#58c06c')); c2.position.set(x + 0.3 * s, 2.4 * s, z + 0.2); c2.castShadow = true; group.add(c2);
}
export function neonSign(group: THREE.Group, text: string, color: string, x: number, y: number, z: number, w = 2.4, rotY = 0) {
  const tex = canvasTex(512, 128, (g) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 512, 128);
    g.font = 'bold 92px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(text, 256, 68);
    g.shadowBlur = 0; g.strokeStyle = color; g.lineWidth = 4; g.strokeText(text, 256, 68);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  m.position.set(x, y, z); m.rotation.y = rotY; group.add(m); return m;
}

export function buildSets(): Record<string, (time: string) => SetInfo> {
  return {
    street: (time) => {
      const night = !['day', 'dusk', 'blackout'].includes(time);
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const asphalt = canvasTex(256, 256, (g) => {
        g.fillStyle = '#3b3f48'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.fillRect(R() * 256, R() * 256, 2, 2); }
      }, [20, 20]);
      ground(group, asphalt, '#ffffff');
      // lane markings + crosswalk
      for (let x = -30; x < 30; x += 3) group.add(box(1.5, 0.02, 0.15, toon('#f2e6a0'), x, 0.01, 3.2, false));
      for (let i = 0; i < 6; i++) group.add(box(0.5, 0.02, 2.6, toon('#f4f4f4'), 3.6 + i * 0.9, 0.012, 3.4, false));
      // sidewalk where the action is
      group.add(box(80, 0.16, 6, toon('#b9b6ae'), 0, 0.08, -0.6));
      for (let x = -30; x < 30; x += 2) group.add(box(0.03, 0.17, 6, toon('#a19e96'), x, 0.085, -0.6, false));
      group.add(box(80, 0.2, 0.25, toon('#d8d4ca'), 0, 0.1, 2.35));
      skyline(group, { z: -4, x0: -30, x1: 30, minH: 6, maxH: 16, night, seed: 7 });
      skyline(group, { z: -16, x0: -40, x1: 40, minH: 14, maxH: 30, night, seed: 9 });
      // shop fronts with awnings at the base of the near row
      for (let x = -12; x < 12; x += 5) {
        const col = ['#e84a5f', '#2ec4b6', '#ffb400', '#7a5cff'][Math.abs(Math.round(x)) % 4];
        group.add(box(3.6, 0.15, 1.1, toon(col), x, 3.0, -3.6));
        group.add(box(3.2, 2.2, 0.05, new THREE.MeshToonMaterial({ color: '#9fd4ff', emissive: night ? '#ffd890' : '#000', emissiveIntensity: night ? 0.6 : 0 }), x, 1.4, -4.02, false));
      }
      for (const x of [-7, 0.5, 8]) lamp(group, x, -3.1, night, lights);
      tree(group, -4, -3, 0.9); tree(group, 5, -3.1, 0.8);
      car(group, -6, 4.6, '#e23b3b'); car(group, 7, 5.2, '#2f7de1', Math.PI); car(group, 16, 4.6, '#ffc93c');
      group.add(box(0.9, 1.4, 0.5, toon('#2f6bd8'), 3, 0.85, -2.8)); // mailbox
      return { group, lights };
    },
    school: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const tiles = canvasTex(256, 256, (g) => {
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#b8b2a4' : '#a39d8f'; g.fillRect(x * 64, y * 64, 64, 64); }
      }, [16, 16]);
      ground(group, tiles, '#ffffff', 40);
      group.add(box(40, 6, 0.3, toon('#cfc6ae'), 0, 3, -3.2));
      group.add(box(40, 6, 0.3, toon('#e8e2cf'), 0, 3, 9));
      group.add(box(40, 0.2, 13, toon('#f3efe4'), 0, 4.2, 2.8, false));
      const cols = ['#2f7de1', '#2f7de1', '#e2493b', '#2f7de1', '#2ec4b6'];
      for (let i = 0; i < 30; i++) {
        const x = -15 + i * 0.95; const c = cols[i % 5];
        group.add(box(0.9, 2.2, 0.5, toon(c), x, 1.1, -2.85));
        for (let k = 0; k < 3; k++) group.add(box(0.5, 0.04, 0.02, toon(shade(c, -0.2)), x, 1.9 - k * 0.08, -2.59, false));
        group.add(box(0.05, 0.2, 0.04, toon('#ccc'), x + 0.3, 1.2, -2.58, false));
      }
      for (let x = -14; x < 15; x += 4) { group.add(box(1.8, 0.08, 0.5, glowMat('#fffbe8'), x, 4.08, 1, false)); }
      const l = new THREE.PointLight('#fff7e0', 9, 14, 1.4); l.position.set(0, 3.8, 1); group.add(l); lights.push(l);
      // banner
      neonSign(group, 'GO TIGERS!', '#ff9d2e', 3.5, 3.35, -3.0, 3.2);
      group.add(box(1.6, 0.9, 0.05, toon('#2a6b3f'), -4, 2.9, -3.02)); // notice board
      return { group, lights };
    },
    gym: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const rubber = canvasTex(256, 256, (g) => { g.fillStyle = '#2b2d33'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,80,80' : '80,160,255'},${R() * 0.25})`; g.fillRect(R() * 256, R() * 256, 2, 2); } }, [14, 14]);
      ground(group, rubber, '#ffffff', 40);
      group.add(box(40, 6, 0.3, toon('#3a3f4c'), 0, 3, -3.4));
      group.add(box(30, 2.4, 0.06, new THREE.MeshToonMaterial({ color: '#a9c7dd', emissive: '#203040', emissiveIntensity: 0.4 }), 0, 1.7, -3.2, false)); // mirror
      group.add(box(40, 0.5, 0.32, toon('#ff3b3b'), 0, 3.4, -3.25, false));
      for (const x of [-4.5, 4.5]) { // racks of dumbbells
        group.add(box(2.4, 0.08, 0.6, toon('#555a66'), x, 0.6, -2.6)); group.add(box(2.4, 0.08, 0.6, toon('#555a66'), x, 1.0, -2.6));
        for (let i = 0; i < 6; i++) for (const y of [0.72, 1.12]) { const d = cyl(0.09, 0.09, 0.34, toon('#18181c'), x - 1 + i * 0.4, y, -2.6, 8); d.rotation.z = Math.PI / 2; group.add(d); }
      }
      // bench + barbell
      group.add(box(0.5, 0.45, 1.6, toon('#c22d3a'), 2.6, 0.35, 1.6)); group.add(box(0.2, 0.35, 0.2, toon('#333'), 2.6, 0.15, 1.0));
      for (const x of [2.0, 3.2]) group.add(box(0.08, 1.2, 0.08, toon('#888'), x, 0.6, 1.0));
      const bar = cyl(0.025, 0.025, 2.2, toon('#bbb'), 2.6, 1.2, 1.0, 6); bar.rotation.z = Math.PI / 2; group.add(bar);
      for (const x of [1.6, 3.6]) { const p = cyl(0.28, 0.28, 0.08, toon('#111'), x, 1.2, 1.0, 12); p.rotation.z = Math.PI / 2; group.add(p); }
      // punching bag
      group.add(cyl(0.3, 0.3, 1.2, toon('#b3261e'), -3.2, 1.6, 1.4, 10)); group.add(box(0.02, 1, 0.02, toon('#222'), -3.2, 2.7, 1.4));
      neonSign(group, 'IRON HOUSE', '#ff3b3b', 0, 4.1, -3.2, 4);
      for (let x = -9; x < 10; x += 4.5) group.add(box(2.4, 0.08, 0.4, glowMat('#eef6ff'), x, 5.2, 0.5, false));
      const l = new THREE.PointLight('#ffe8d0', 24, 14, 1.3); l.position.set(0, 4.5, 1.5); group.add(l); lights.push(l);
      return { group, lights };
    },
    alley: (time) => {
      const night = time === 'night';
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const wet = canvasTex(256, 256, (g) => { g.fillStyle = '#2d2f36'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,160,255,${0.04 + R() * 0.08})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 10 + R() * 30, 4 + R() * 10, 0, 0, 7); g.fill(); } }, [12, 12]);
      ground(group, wet, '#ffffff', 50);
      const brick = canvasTex(256, 256, (g) => { g.fillStyle = '#5a2f28'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${8 + R() * 8},${40 + R() * 15}%,${26 + R() * 10}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }, [6, 3]);
      const wallM = new THREE.MeshToonMaterial({ map: brick });
      group.add(box(40, 9, 0.4, wallM, 0, 4.5, -2.8));
      const side = box(0.4, 9, 14, wallM, -8, 4.5, 3); group.add(side);
      group.add(box(0.4, 9, 14, wallM, 9, 4.5, 3));
      // dumpsters, boxes, pipes, fire escape
      group.add(box(1.8, 1.2, 1.0, toon('#2e7d4f'), -4.5, 0.6, -2.0)); group.add(box(1.9, 0.12, 1.1, toon('#235f3c'), -4.5, 1.25, -2.0));
      group.add(box(0.7, 0.6, 0.7, toon('#b08350'), 4.5, 0.3, -2.1)); group.add(box(0.5, 0.45, 0.5, toon('#c79a62'), 4.6, 0.82, -2.15));
      group.add(box(0.6, 0.55, 0.6, toon('#b08350'), 3.9, 0.28, -1.6));
      for (const x of [-2.5, 6]) group.add(cyl(0.08, 0.08, 9, toon('#6c6f78'), x, 4.5, -2.5, 6));
      for (let y = 3; y < 9; y += 2.6) { group.add(box(4, 0.08, 1, toon('#1e1f24'), 1.5, y, -2.1)); for (let x = -0.4; x <= 3.4; x += 0.38) group.add(box(0.03, 0.9, 0.03, toon('#1e1f24'), x, y + 0.45, -1.62, false)); }
      // chain fence at the far end
      for (let x = -7.5; x < 9; x += 0.5) group.add(box(0.03, 2.2, 0.03, toon('#8a8f98'), x, 1.1, 8.5, false));
      group.add(box(17, 0.05, 0.05, toon('#8a8f98'), 0.5, 2.2, 8.5, false));
      const neon = [neonSign(group, 'OPEN 24/7', '#ff2e88', -1.2, 3.0, -2.55, 2.6), neonSign(group, 'NOODLES', '#2ee6ff', 3.8, 4.2, -2.55, 2.2)];
      if (night) {
        const a = new THREE.PointLight('#ff2e88', 18, 9, 1.4); a.position.set(-1.2, 2.6, -1.6); group.add(a); lights.push(a);
        const b = new THREE.PointLight('#2ee6ff', 16, 9, 1.4); b.position.set(3.8, 3.8, -1.6); group.add(b); lights.push(b);
      }
      lamp(group, 6.5, -2.2, night, lights);
      return { group, lights, neon };
    },
    arena: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      ground(group, null, '#1a1a22', 60);
      // octagon ring
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.5, 8), toon('#a8a292')); ring.position.y = -0.24; ring.receiveShadow = true; group.add(ring);
      const logo = new THREE.Mesh(new THREE.CircleGeometry(1.6, 8), toon('#b3261e')); logo.rotation.x = -Math.PI / 2; logo.position.y = 0.012; group.add(logo);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.85, 8), toon('#1a1a1a')); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.013; group.add(ring2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 4.7, z = Math.sin(a) * 4.7;
        group.add(cyl(0.07, 0.07, 1.9, toon('#222'), x, 0.95, z, 6));
        const b = (i + 1) / 8 * Math.PI * 2 + Math.PI / 8, x2 = Math.cos(b) * 4.7, z2 = Math.sin(b) * 4.7;
        if (z + z2 > 6) continue; // keep the camera side open
        for (const y of [0.5, 1.0, 1.5]) {
          const len = Math.hypot(x2 - x, z2 - z); const rail = box(len, 0.03, 0.03, toon('#9aa0a8'), (x + x2) / 2, y, (z + z2) / 2, false);
          rail.rotation.y = -Math.atan2(z2 - z, x2 - x); group.add(rail);
        }
      }
      // crowd tiers (silhouettes with phone lights)
      const r = rng(5);
      for (let tier = 0; tier < 4; tier++) {
        const rad = 7 + tier * 1.3, y = tier * 0.7;
        group.add(new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.6, rad + 0.6, 0.1, 24, 1, true, Math.PI * 0.75, Math.PI * 1.5), toon('#15151c')));
        for (let k = 0; k < 40; k++) {
          const a = Math.PI * 0.85 + (k / 40) * Math.PI * 1.3, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
          if (z > 3) continue;
          const col = ['#2a2a38', '#3a2a30', '#283040', '#33302a'][Math.floor(r() * 4)];
          group.add(box(0.5, 0.8, 0.35, toon(col), x, y + 0.5, z, false));
          const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), toon(['#8d5a3b', '#efc19f', '#5a3622', '#c68c5d'][Math.floor(r() * 4)])); h.position.set(x, y + 1.08, z); group.add(h);
          if (r() < 0.15) group.add(box(0.08, 0.14, 0.02, glowMat('#ffffff'), x + 0.2, y + 1.3, z + 0.2, false));
        }
      }
      // VIP box
      group.add(box(4, 1.4, 1.6, toon('#22222c'), 0, 0.7, -5.6)); group.add(box(4.2, 0.12, 1.8, toon('#c9a640'), 0, 1.45, -5.6));
      group.add(box(4, 0.06, 0.06, glowMat('#ffcf3a'), 0, 1.52, -4.75, false));
      neonSign(group, 'THE PIT', '#ff3b3b', 0, 5.2, -7.5, 5);
      // spotlights
      for (const [x, z, c] of [[-3, 2, '#ffffff'], [3, 2, '#fff2d8'], [0, -3, '#ffd0d0']] as [number, number, string][]) {
        const s = new THREE.SpotLight(c, 12, 18, 0.45, 0.5, 1.2); s.position.set(x, 9, z); s.target.position.set(0, 0, 0); group.add(s, s.target); lights.push(s);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        cone.position.set(x * 0.5, 4.5, z * 0.5); cone.lookAt(x, 9, z); cone.rotateX(-Math.PI / 2); group.add(cone);
      }
      return { group, lights, vipY: 1.5 };
    },
    rooftop: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const roofTex = canvasTex(256, 256, (g) => { g.fillStyle = '#5b5e66'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, [6, 6]);
      const roof = box(18, 0.4, 14, new THREE.MeshToonMaterial({ map: roofTex }), 0, -0.2, 0); group.add(roof);
      for (const [x, z, w, d] of [[0, -7, 18, 0.3], [-9, 0, 0.3, 14], [9, 0, 0.3, 14]] as number[][]) group.add(box(w, 0.9, d, toon('#6e717a'), x, 0.45, z));
      // water tower + AC units + door hut
      const tw = new THREE.Group(); tw.position.set(-5, 0, -4.5);
      for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) tw.add(cyl(0.06, 0.06, 2.2, toon('#3a2a20'), x, 1.1, z, 5));
      tw.add(cyl(1.1, 1.1, 1.8, toon('#8b5a3a'), 0, 3.1, 0, 10)); const tcap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.7, 10), toon('#6b4a2e')); tcap.position.y = 4.35; tw.add(tcap);
      group.add(tw);
      for (const x of [3.5, 5.2]) { group.add(box(1.4, 1.0, 1.2, toon('#b8bcc4'), x, 0.5, -4.8)); const fan = cyl(0.45, 0.45, 0.05, toon('#333'), x, 1.03, -4.8, 12); group.add(fan); }
      group.add(box(2.4, 2.6, 2, toon('#7a7d86'), 6.5, 1.3, 3)); group.add(box(0.9, 1.9, 0.05, toon('#3a3d46'), 6.5, 0.95, 1.98));
      const bulb = box(0.25, 0.12, 0.12, glowMat('#ffd27a'), 6.5, 2.2, 1.95, false); group.add(bulb);
      const l = new THREE.PointLight('#ffd27a', 10, 7, 1.5); l.position.set(6.5, 2.1, 1.4); group.add(l); lights.push(l);
      // city all around, lower than the roof
      const city = new THREE.Group(); city.position.y = -14;
      skyline(city, { z: -10, x0: -40, x1: 40, minH: 8, maxH: 20, night: true, seed: 21 });
      skyline(city, { z: -26, x0: -60, x1: 60, minH: 16, maxH: 36, night: true, seed: 23 });
      group.add(city);
      neonSign(group, 'VALE TOWER', '#ffcf3a', 0, 6.5, -24, 9);
      // antenna with blinking light
      group.add(cyl(0.04, 0.06, 4, toon('#444'), 7.8, 2, -6, 5)); group.add(box(0.15, 0.15, 0.15, glowMat('#ff3030'), 7.8, 4.05, -6, false));
      return { group, lights };
    },
    bedroom: (time) => {
      const night = time === 'night';
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const wood = canvasTex(256, 256, (g) => { for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(28,${35 + R() * 10}%,${40 + R() * 8}%)`; g.fillRect(0, i * 16, 256, 15); } }, [8, 8]);
      ground(group, wood, '#ffffff', 30);
      const wallTex = canvasTex(128, 128, (g) => { g.fillStyle = '#5a6fa8'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 8, 128); }, [10, 3]);
      const wallM = new THREE.MeshToonMaterial({ map: wallTex });
      group.add(box(20, 6, 0.3, wallM, 0, 3, -2.6)); group.add(box(0.3, 6, 12, wallM, -4.2, 3, 3));
      // window with city view
      const view = canvasTex(256, 256, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, night ? '#0b1030' : '#79b8ff'); gr.addColorStop(1, night ? '#2a2060' : '#ffd8a8'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        const r = rng(3); for (let x = 0; x < 256; x += 22) { const h = 60 + r() * 120; g.fillStyle = night ? '#141a30' : '#4a5a7a'; g.fillRect(x, 256 - h, 20, h); g.fillStyle = night ? '#ffd98a' : 'rgba(255,255,255,0.4)'; for (let y = 256 - h + 6; y < 250; y += 12) for (let k = 3; k < 18; k += 7) if (r() < (night ? 0.4 : 0.3)) g.fillRect(x + k, y, 4, 5); }
      });
      group.add(box(2.2, 1.7, 0.05, new THREE.MeshBasicMaterial({ map: view }), 1.6, 2.6, -2.42, false));
      group.add(box(2.4, 0.1, 0.2, toon('#f2f2f2'), 1.6, 1.72, -2.35)); group.add(box(0.08, 1.7, 0.1, toon('#f2f2f2'), 1.6, 2.6, -2.38, false));
      // bed
      group.add(box(2.2, 0.45, 1.4, toon('#7a5236'), -2.6, 0.25, -1.4)); group.add(box(2.1, 0.22, 1.3, toon('#f2efe8'), -2.6, 0.58, -1.4));
      group.add(box(1.4, 0.12, 1.32, toon('#e2493b'), -2.2, 0.72, -1.4)); group.add(box(0.5, 0.18, 0.8, toon('#ffffff'), -3.4, 0.75, -1.4));
      // desk + monitor + lamp
      group.add(box(1.8, 0.08, 0.8, toon('#3a3f4c'), 3.4, 0.9, -2.0)); for (const x of [2.6, 4.2]) group.add(box(0.08, 0.9, 0.7, toon('#3a3f4c'), x, 0.45, -2.0));
      group.add(box(0.9, 0.55, 0.05, glowMat(night ? '#3ad4ff' : '#9fd4ff'), 3.4, 1.35, -2.25, false)); group.add(box(0.1, 0.3, 0.1, toon('#222'), 3.4, 1.05, -2.25));
      // posters + mirror
      for (const [x, c] of [[-1.0, '#ffb400'], [-2.6, '#2ec4b6']] as [number, string][]) group.add(box(0.8, 1.1, 0.03, toon(c), x, 3.0, -2.43, false));
      const mirror = box(0.7, 1.6, 0.04, new THREE.MeshToonMaterial({ color: '#cfe6ff', emissive: '#3a5070', emissiveIntensity: 0.5 }), -4.03, 1.7, 0.4, false);
      mirror.rotation.y = Math.PI / 2; group.add(mirror);
      const l = new THREE.PointLight(night ? '#ffb070' : '#fff1d8', night ? 12 : 8, 8, 1.4); l.position.set(3.4, 2.2, -1); group.add(l); lights.push(l);
      if (night) { const m = new THREE.PointLight('#3ad4ff', 6, 5, 1.6); m.position.set(3.4, 1.5, -1.6); group.add(m); lights.push(m); }
      return { group, lights };
    },
    end: () => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      ground(group, null, '#0c0b14', 60);
      const ringM = new THREE.MeshBasicMaterial({ color: '#ffcf3a', transparent: true, opacity: 0.8, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.32, 48), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; group.add(ring);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.75, 48), ringM); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.01; group.add(ring2);
      const l = new THREE.PointLight('#ffcf3a', 20, 8, 1.4); l.position.set(0, 1.0, 1.5); group.add(l); lights.push(l);
      return { group, lights };
    },
  };
}

export const SKY: Record<string, { top: string; bottom: string; sun: string; sunI: number; hemiI: number; amb: string; fog: string; fogD: [number, number] }> = {
  day: { top: '#3f8ff0', bottom: '#cfe9ff', sun: '#fff3dc', sunI: 2.6, hemiI: 1.3, amb: '#a8c8ff', fog: '#cfe2f5', fogD: [30, 90] },
  dusk: { top: '#2b2366', bottom: '#ff9a5a', sun: '#ffb070', sunI: 2.0, hemiI: 0.9, amb: '#8a70c0', fog: '#c98a7a', fogD: [25, 80] },
  golden: { top: '#3b6fb0', bottom: '#ffc98a', sun: '#ffd29a', sunI: 2.8, hemiI: 1.1, amb: '#c8b0a0', fog: '#e8c8a0', fogD: [60, 220] },
  dawn: { top: '#4a5a9a', bottom: '#ffb58a', sun: '#ffc8a0', sunI: 2.0, hemiI: 1.0, amb: '#b0a0c0', fog: '#d8b8a8', fogD: [50, 200] },
  noon: { top: '#3d8ae0', bottom: '#d8ecff', sun: '#fff6e8', sunI: 3.0, hemiI: 1.3, amb: '#b8d0f0', fog: '#d8e6f2', fogD: [80, 260] },
  floodlit: { top: '#04060f', bottom: '#141c3c', sun: '#f4f8ff', sunI: 2.6, hemiI: 1.0, amb: '#a8b8e0', fog: '#0c1228', fogD: [90, 260] },
  blackout: { top: '#020309', bottom: '#0a0e20', sun: '#8494c8', sunI: 1.0, hemiI: 0.62, amb: '#3a4470', fog: '#05070e', fogD: [16, 70] },
  night: { top: '#050817', bottom: '#1f2a5c', sun: '#b4c4ff', sunI: 1.5, hemiI: 1.0, amb: '#4a5aa0', fog: '#141a3a', fogD: [18, 70] },
};
