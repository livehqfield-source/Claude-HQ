// Sets for "The Underdogs" (soccer drama): stadium, Rooiwater dust pitch, dry riverbed, schoolyard, farm, dirt road,
// stadium tunnel and locker room, plus props (goats, bus, tractor + trailer, crates, radio, goals).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, shade } from './character';
import { rng } from './util';
import type { SetInfo } from './sets';

export const PITCH = { L: 52.5, W: 34 }; // stadium pitch half-length (x) and half-width (z)
export const DUST = { L: 30, W: 19 };

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
function plane(group: THREE.Group, size: [number, number], mat: THREE.Material, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; group.add(m); return m;
}

/** Goal frame with a net, facing +x (dir=1) or -x (dir=-1). */
export function goal(x: number, dir: number, wood = false) {
  const g = new THREE.Group(); g.position.set(x, 0, 0);
  const post = wood ? toon('#c9a26b') : toon('#f4f4f4');
  const w = 3.66, h = 2.44, r = wood ? 0.07 : 0.06, d = 1.8;
  for (const z of [-w, w]) g.add(cyl(r, r, h, post, 0, h / 2, z, 8));
  const bar = cyl(r, r, w * 2, post, 0, h, 0, 8); bar.rotation.x = Math.PI / 2; g.add(bar);
  const netTex = canvasTex(64, 64, (c) => { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; for (let i = 0; i <= 64; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); } }, [10, 6]);
  const netM = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: wood ? 0.55 : 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h), netM); back.rotation.y = Math.PI / 2; back.position.set(dir * d, h / 2, 0); g.add(back);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(d, w * 2), netM); top.rotation.x = Math.PI / 2; top.position.set(dir * d / 2, h, 0); g.add(top);
  for (const z of [-w, w]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(d, h), netM); s.position.set(dir * d / 2, h / 2, z); g.add(s); }
  g.userData.net = back;
  return g;
}

export function goat(x: number, z: number, rot = 0, color = '#e8e2d4') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const m = toon(color), dark = toon('#3a3430');
  g.add(box(0.75, 0.4, 0.34, m, 0, 0.62, 0));
  const head = box(0.26, 0.24, 0.2, m, 0.46, 0.85, 0); head.rotation.z = -0.3; g.add(head);
  for (const s of [-1, 1]) { const h = cyl(0.015, 0.03, 0.18, dark, 0.44, 1.02, s * 0.06, 4); h.rotation.z = 0.6; g.add(h); }
  for (const [lx, lz] of [[-0.28, -0.12], [-0.28, 0.12], [0.28, -0.12], [0.28, 0.12]]) g.add(cyl(0.035, 0.03, 0.44, m, lx, 0.22, lz, 5));
  g.add(box(0.04, 0.1, 0.04, dark, 0.58, 0.68, 0));
  return g;
}

export function bus(x: number, z: number, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const y = toon('#e8b923'), dark = toon('#22252b');
  g.add(box(8.4, 2.3, 2.4, y, 0, 1.55, 0));
  g.add(box(1.6, 1.3, 2.3, y, 4.6, 1.05, 0));
  g.add(box(8.2, 0.12, 2.45, dark, 0, 0.55, 0));
  const glass = new THREE.MeshToonMaterial({ color: '#8fc6e8', emissive: '#203040', emissiveIntensity: 0.3 });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.add(box(1.0, 0.75, 0.04, glass, -3.3 + i * 1.25, 2.05, s * 1.22, false));
  g.add(box(0.05, 0.8, 2.0, glass, 4.15, 2.0, 0, false));
  g.add(box(2.2, 0.35, 0.05, toon('#1d1d1d'), -1, 1.25, 1.23, false));
  for (const [wx, wz] of [[-2.6, 1.2], [2.8, 1.2], [-2.6, -1.2], [2.8, -1.2]]) { const w = cyl(0.5, 0.5, 0.3, dark, wx, 0.5, wz, 12); w.rotation.x = Math.PI / 2; g.add(w); }
  for (const s of [-0.8, 0.8]) g.add(box(0.06, 0.2, 0.35, glow('#fff4c8'), 5.42, 0.9, s, false));
  g.add(sign('ROOIWATER HIGH', '#1d1d1d', '#e8b923', 4.2, 0.5, -1, 1.7, 1.235, 0));
  return g;
}
function sign(text: string, fg: string, bg: string, w: number, h: number, x: number, y: number, z: number, rotY: number) {
  const tex = canvasTex(512, 64, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 64); g.fillStyle = fg; g.font = 'bold 44px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 34); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = rotY; return m;
}

export function tractor(x: number, z: number, rot = 0, trailer = true) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const red = toon('#c0392b'), dark = toon('#1f1f1f');
  g.add(box(2.2, 0.9, 1.1, red, 0, 1.15, 0));
  for (const [px, pz] of [[-1.05, -0.55], [-1.05, 0.55], [-0.15, -0.55], [-0.15, 0.55]]) g.add(box(0.07, 1.25, 0.07, dark, px, 2.2, pz));
  g.add(box(1.1, 0.1, 1.3, red, -0.6, 2.85, 0));
  g.add(box(0.5, 0.35, 0.6, dark, -0.75, 1.75, 0)); // seat
  const big = cyl(0.8, 0.8, 0.4, dark, -0.8, 0.8, 0.75, 14); big.rotation.x = Math.PI / 2; g.add(big);
  const big2 = big.clone(); big2.position.z = -0.75; g.add(big2);
  for (const s of [-0.55, 0.55]) { const w = cyl(0.45, 0.45, 0.3, dark, 1.0, 0.45, s, 12); w.rotation.x = Math.PI / 2; g.add(w); }
  g.add(cyl(0.06, 0.06, 0.9, dark, 0.8, 2.0, 0.3, 6));
  if (trailer) {
    const t = new THREE.Group(); t.position.set(-4.6, 0, 0);
    t.add(box(5.0, 0.2, 2.4, toon('#7a5a3a'), 0, 0.9, 0));
    for (const s of [-1.2, 1.2]) t.add(box(5.0, 0.45, 0.08, toon('#6a4a2a'), 0, 1.2, s));
    for (let i = 0; i < 4; i++) t.add(box(1.0, 0.45, 0.9, toon('#e0c070'), -1.8 + i * 1.2, 1.2, i % 2 ? 0.6 : -0.6));
    for (const s of [-1.0, 1.0]) { const w = cyl(0.45, 0.45, 0.25, dark, 0, 0.45, s * 1.25, 12); w.rotation.x = Math.PI / 2; t.add(w); }
    g.add(t);
  }
  return g;
}
export function crate(x: number, z: number, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const w = toon('#b8874f');
  g.add(box(0.6, 0.35, 0.4, w, 0, 0.18, 0));
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), toon('#d63a2a')); t.position.set(-0.2 + (i % 3) * 0.2, 0.38, i < 3 ? -0.08 : 0.08); g.add(t); }
  return g;
}
export function radio(x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(box(1.4, 0.08, 0.8, toon('#7a5a3a'), 0, 0.85, 0));
  for (const [lx, lz] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) g.add(box(0.06, 0.85, 0.06, toon('#5a3a2a'), lx, 0.42, lz));
  g.add(box(0.6, 0.34, 0.2, toon('#3a3f4c'), 0, 1.06, 0));
  const spk = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), toon('#15171c')); spk.position.set(-0.13, 1.06, 0.101); g.add(spk);
  g.add(box(0.18, 0.08, 0.02, glow('#ffb347'), 0.16, 1.1, 0.101, false));
  g.add(cyl(0.008, 0.008, 0.6, toon('#aaa'), 0.22, 1.5, -0.05, 4));
  return g;
}

/** Animated crowd: one instanced mesh, bobbing in a shader driven by uTime/uExcite uniforms. */
export function crowd(group: THREE.Group, spots: { x: number; y: number; z: number; ry: number }[], palette: string[], seed: number) {
  const body = new THREE.BoxGeometry(0.45, 0.6, 0.3); body.translate(0, 0.3, 0);
  const head = new THREE.SphereGeometry(0.15, 6, 5); head.translate(0, 0.78, 0);
  const geo = mergeGeometries([body.toNonIndexed(), head.toNonIndexed()])!;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: false });
  const uniforms = { uTime: { value: 0 }, uExcite: { value: 0.2 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uExcite = uniforms.uExcite;
    sh.vertexShader = 'uniform float uTime; uniform float uExcite; attribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n float jump = max(0.0, sin(uTime * (5.0 + aPhase * 3.0) + aPhase * 40.0)) * uExcite * 0.45; transformed.y += jump; transformed.x += sin(uTime * 2.0 + aPhase * 20.0) * 0.04;');
  };
  const n = spots.length; const im = new THREE.InstancedMesh(geo, mat, n);
  const r = rng(seed); const phase = new Float32Array(n); const m4 = new THREE.Matrix4(); const col = new THREE.Color();
  spots.forEach((s, i) => {
    m4.makeRotationY(s.ry); m4.setPosition(s.x, s.y, s.z); im.setMatrixAt(i, m4);
    col.set(palette[Math.floor(r() * palette.length)]); col.offsetHSL(0, 0, (r() - 0.5) * 0.12); im.setColorAt(i, col); phase[i] = r();
  });
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  im.frustumCulled = false; group.add(im);
  return uniforms;
}

function stripesTex() {
  return canvasTex(1024, 1024, (g) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2f8a3a' : '#38983f'; g.fillRect(i * 64, 0, 64, 1024); }
    const r = rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,60,20' : '90,160,80'},${r() * 0.12})`; g.fillRect(r() * 1024, r() * 1024, 2, 3); }
  });
}
function pitchLines(group: THREE.Group, L: number, W: number, color = '#f6f6f0', opacity = 0.95, y = 0.015) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
  const line = (w: number, d: number, x: number, z: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); group.add(p); };
  const t = 0.12;
  line(2 * L, t, 0, W); line(2 * L, t, 0, -W); line(t, 2 * W, L, 0); line(t, 2 * W, -L, 0); line(t, 2 * W, 0, 0);
  const ring = new THREE.Mesh(new THREE.RingGeometry(9.15 - t / 2, 9.15 + t / 2, 64), m); ring.rotation.x = -Math.PI / 2; ring.position.y = y; group.add(ring);
  for (const s of [-1, 1]) {
    const bx = s * (L - 16.5 / 2); line(t, 40.3, s * (L - 16.5), 0); line(16.5, t, bx, 20.15); line(16.5, t, bx, -20.15);
    line(t, 18.3, s * (L - 5.5), 0); line(5.5, t, s * (L - 2.75), 9.15); line(5.5, t, s * (L - 2.75), -9.15);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), m); spot.rotation.x = -Math.PI / 2; spot.position.set(s * (L - 11), y, 0); group.add(spot);
  }
}
function hills(group: THREE.Group, color: string, dist = 120, seed = 4) {
  const r = rng(seed);
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI * 0.95 + (i / 13) * Math.PI * 0.9; const h = 10 + r() * 18;
    const m = new THREE.Mesh(new THREE.ConeGeometry(25 + r() * 25, h, 6), toon(shade(color, (r() - 0.5) * 0.08)));
    m.position.set(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist); group.add(m);
  }
}
function gumTree(group: THREE.Group, x: number, z: number, s = 1) {
  group.add(cyl(0.18 * s, 0.28 * s, 5 * s, toon('#cfc4b0'), x, 2.5 * s, z, 6));
  for (const [dx, dy, dz, r] of [[0, 5.6, 0, 1.8], [1.1, 4.8, 0.4, 1.3], [-1.0, 5.0, -0.3, 1.4]] as number[][]) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), toon('#6f8a5a')); c.position.set(x + dx * s, dy * s, z + dz * s); c.castShadow = true; group.add(c);
  }
}
function acacia(group: THREE.Group, x: number, z: number, s = 1) {
  group.add(cyl(0.12 * s, 0.18 * s, 2.6 * s, toon('#5a4030'), x, 1.3 * s, z, 5));
  const c = new THREE.Mesh(new THREE.CylinderGeometry(2.4 * s, 1.6 * s, 0.6 * s, 8), toon('#6a8040')); c.position.set(x, 2.8 * s, z); c.castShadow = true; group.add(c);
}
function windmill(group: THREE.Group, x: number, z: number) {
  for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = cyl(0.05, 0.05, 8.2, toon('#8a8f98'), x + dx * 0.5, 4, z + dz * 0.5, 4); l.rotation.set(dz * 0.07, 0, -dx * 0.07); group.add(l); }
  const hub = new THREE.Group(); hub.position.set(x, 8.2, z + 0.3); group.add(hub);
  for (let i = 0; i < 12; i++) { const b = box(0.25, 1.4, 0.02, toon('#b8bcc4'), 0, 0.8, 0, false); const p = new THREE.Group(); p.rotation.z = (i / 12) * Math.PI * 2; p.add(b); hub.add(p); }
  group.add(box(0.1, 0.7, 1.4, toon('#b8bcc4'), x, 8.2, z - 0.7));
  group.userData.windmill = hub;
}
function classroom(group: THREE.Group, x: number, z: number, w = 14) {
  const wall = toon('#e6d3b0'), roof = toon('#9aa3ad');
  group.add(box(w, 3.2, 5, wall, x, 1.6, z));
  const rf = box(w + 0.8, 0.12, 6.2, roof, x, 3.45, z + 0.1); rf.rotation.x = 0.12; group.add(rf);
  for (let i = 0; i < Math.floor(w / 2.6); i++) {
    group.add(box(1.4, 1.1, 0.06, new THREE.MeshToonMaterial({ color: '#7fa7c4', emissive: '#1a2530', emissiveIntensity: 0.3 }), x - w / 2 + 1.6 + i * 2.6, 1.9, z + 2.52, false));
  }
  group.add(box(1.0, 2.1, 0.06, toon('#3e6b8a'), x + w / 2 - 1.2, 1.05, z + 2.52, false));
  group.add(sign('ROOIWATER HIGH SCHOOL', '#ffffff', '#2f6b3a', 6, 0.6, x, 2.95, z + 2.56, 0));
}

export function buildMatchSets(): Record<string, (time: string) => SetInfo & { crowd?: { uTime: { value: number }; uExcite: { value: number } }; windmill?: THREE.Object3D }> {
  return {
    stadium: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const L = PITCH.L, W = PITCH.W;
      plane(group, [2 * L + 12, 2 * W + 12], new THREE.MeshLambertMaterial({ map: stripesTex() }));
      plane(group, [300, 300], toon('#1c3a20'), -0.02);
      pitchLines(group, L, W);
      group.add(goal(L, 1), goal(-L, -1));
      // ad boards
      const adTex = canvasTex(1024, 64, (g) => { const ads = ['KINGSBRIDGE COLLEGE', 'NATIONAL SCHOOLS CUP', 'GO LIONS', 'SCHOOLS CUP · ROUND OF 32']; for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#0d1b4d' : '#c9a227'; g.fillRect(i * 256, 0, 256, 64); g.fillStyle = i % 2 ? '#f2d16b' : '#0d1b4d'; g.font = 'bold 34px Anton, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ads[i], i * 256 + 128, 34); } }, [6, 1]);
      const adM = new THREE.MeshBasicMaterial({ map: adTex, toneMapped: false });
      for (const s of [-1, 1]) { group.add(box(2 * L + 8, 0.9, 0.1, adM, 0, 0.45, s * (W + 3), false)); const e = box(2 * W + 6, 0.9, 0.1, adM, s * (L + 4), 0.45, 0, false); e.rotation.y = Math.PI / 2; group.add(e); }
      // stands (4 sides) + crowd
      const standM = toon('#2a2f3a'); const spots: { x: number; y: number; z: number; ry: number }[] = [];
      const r = rng(9);
      for (const side of [0, 1, 2, 3]) {
        const along = side < 2 ? 2 * L + 12 : 2 * W + 12; const base = side < 2 ? W + 6 : L + 7;
        for (let tier = 0; tier < 14; tier++) {
          const d = base + tier * 1.1, y = 0.6 + tier * 0.75;
          const step = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? along : 1.1, 0.75, side < 2 ? 1.1 : along), standM);
          const sx = side === 2 ? d : side === 3 ? -d : 0, sz = side === 0 ? d : side === 1 ? -d : 0;
          step.position.set(sx, y - 0.37, sz); group.add(step);
          for (let k = -along / 2 + 0.5; k < along / 2; k += 0.75 + r() * 0.35) {
            if (r() < 0.06) continue;
            const ry = side === 0 ? Math.PI : side === 1 ? 0 : side === 2 ? -Math.PI / 2 : Math.PI / 2;
            spots.push(side < 2 ? { x: k, y, z: sz, ry } : { x: sx, y, z: k, ry });
          }
        }
        // roof
        const rf = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? along : 3, 0.3, side < 2 ? 3 : along), toon('#3a3f4c'));
        const rd = base + 15; rf.position.set(side === 2 ? rd : side === 3 ? -rd : 0, 13, side === 0 ? rd : side === 1 ? -rd : 0); group.add(rf);
      }
      const crowdU = crowd(group, spots, ['#0d1b4d', '#0d1b4d', '#c9a227', '#1f2f6e', '#e8e8e8', '#0d1b4d', '#c9a227', '#2f7a3a'], 21);
      // floodlights
      for (const [x, z] of [[-L - 10, -W - 14], [L + 10, -W - 14], [-L - 10, W + 14], [L + 10, W + 14]]) {
        group.add(cyl(0.5, 0.7, 34, toon('#5a5f68'), x, 17, z, 8));
        const head = box(6, 3, 0.6, toon('#3a3f48'), x, 34, z, false); head.lookAt(0, 0, 0); group.add(head);
        const lamp = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6), glow('#f4f8ff')); lamp.position.set(x * 0.985, 34, z * 0.985); lamp.lookAt(0, 0, 0); group.add(lamp);
      }
      const big = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), glow('#0d1b4d')); big.position.set(0, 22, -(W + 26)); group.add(big);
      group.add(sign('KINGSBRIDGE STADIUM', '#f2d16b', '#0d1b4d', 16, 1.6, 0, 26.2, -(W + 25.9), 0));
      // dugouts
      for (const s of [-1, 1]) { const dg = box(8, 2.2, 2, new THREE.MeshToonMaterial({ color: '#9fc6e8', transparent: true, opacity: 0.55 }), s * 10, 1.1, W + 4.2); group.add(dg); }
      const hemi = new THREE.HemisphereLight('#c8d8ff', '#203020', 0.6); group.add(hemi); lights.push(hemi);
      return { group, lights, crowd: crowdU };
    },
    dustpitch: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const L = DUST.L, W = DUST.W;
      const dirt = canvasTex(512, 512, (g) => { g.fillStyle = '#b58a5c'; g.fillRect(0, 0, 512, 512); const r = rng(5); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,80,45' : '215,180,130'},${r() * 0.25})`; g.fillRect(r() * 512, r() * 512, 3, 3); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(110,130,60,${0.3 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6 + r() * 20, 3 + r() * 8, r() * 3, 0, 7); g.fill(); } }, [14, 14]);
      plane(group, [260, 260], new THREE.MeshLambertMaterial({ map: dirt }));
      pitchLines(group, L, W, '#efe6d2', 0.55);
      group.add(goal(L, 1, true), goal(-L, -1, true));
      for (let i = 0; i < 5; i++) group.add(goat(-L - 4 - (i % 3) * 1.6, -4 + i * 2.2, 0.4 * i, i % 2 ? '#e8e2d4' : '#6b4a2e'));
      classroom(group, 0, -W - 9, 22);
      // fence + spectators bench
      for (let x = -L - 6; x < L + 6; x += 2.5) group.add(cyl(0.05, 0.05, 1.2, toon('#7a6a50'), x, 0.6, W + 4, 4));
      const wire = box(2 * L + 12, 0.02, 0.02, toon('#666'), 0, 1.0, W + 4, false); group.add(wire);
      group.add(box(5, 0.45, 0.5, toon('#8a6a4a'), 8, 0.45, W + 2.5));
      windmill(group, L + 16, -18); gumTree(group, -L - 12, -16, 1.2); gumTree(group, L + 8, W + 10, 1.0); gumTree(group, -20, W + 14, 1.3);
      hills(group, '#9a7f5a', 140, 6);
      return { group, lights, windmill: group.userData.windmill };
    },
    riverbed: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const sand = canvasTex(512, 512, (g) => { g.fillStyle = '#e3c89a'; g.fillRect(0, 0, 512, 512); const r = rng(8); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '170,130,80' : '255,240,210'},${r() * 0.3})`; g.fillRect(r() * 512, r() * 512, 2, 2); } for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(160,120,70,0.25)'; g.lineWidth = 3; g.beginPath(); const y = r() * 512; g.moveTo(0, y); g.bezierCurveTo(170, y + 20, 340, y - 20, 512, y); g.stroke(); } }, [10, 10]);
      plane(group, [240, 240], new THREE.MeshLambertMaterial({ map: sand }));
      for (const s of [-1]) { const bank = new THREE.Mesh(new THREE.BoxGeometry(200, 3, 8), toon('#a07a50')); bank.position.set(0, 0.6, s * 12); bank.rotation.x = s * 0.25; group.add(bank); }
      for (let i = 0; i < 40; i++) { const r = rng(i + 3); const x = -60 + i * 3 + r() * 2; group.add(cyl(0.02, 0.04, 1.2 + r(), toon('#8a9a50'), x, 0.8, -8.5 + r() * 1.5, 3)); }
      for (const [x, z] of [[-14, -11], [9, -12], [26, -10.5]]) { const t = cyl(0.12, 0.2, 3.5, toon('#6a5a48'), x, 1.7, z, 5); t.rotation.z = 0.2; group.add(t); }
      for (let i = 0; i < 6; i++) group.add(box(0.12, 0.2, 0.12, toon('#ff7a1a'), -8 + i * 3.2, 0.1, 2));
      acacia(group, -30, -16, 1.3); acacia(group, 22, -18, 1.1);
      hills(group, '#a38763', 130, 7);
      return { group, lights };
    },
    schoolyard: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const dirt = canvasTex(256, 256, (g) => { g.fillStyle = '#c29a6a'; g.fillRect(0, 0, 256, 256); const r = rng(2); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(120,85,50,${r() * 0.25})`; g.fillRect(r() * 256, r() * 256, 3, 3); } }, [20, 20]);
      plane(group, [200, 200], new THREE.MeshLambertMaterial({ map: dirt }));
      classroom(group, 0, -6, 18);
      group.add(cyl(0.05, 0.06, 7, toon('#cfd3d8'), 7, 3.5, -2, 6));
      const flag = box(1.4, 0.9, 0.02, toon('#2f6b3a'), 7.7, 6.4, -2, false); group.add(flag);
      group.add(radio(0, 0.6));
      gumTree(group, -10, -3, 1.1); gumTree(group, 12, 2, 0.9);
      windmill(group, 26, -24); hills(group, '#9a7f5a', 130, 8);
      return { group, lights, windmill: group.userData.windmill };
    },
    farm: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const soil = canvasTex(256, 256, (g) => { g.fillStyle = '#7a5434'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(60,40,25,0.5)'; g.fillRect(0, y, 256, 10); } }, [30, 30]);
      plane(group, [220, 220], new THREE.MeshLambertMaterial({ map: soil }));
      const leaf = toon('#4f8a3a');
      for (let row = -5; row <= 3; row++) for (let x = -24; x <= 24; x += 1.2) {
        if (row === 0 || row === 1) continue; // path where the team works
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), leaf); b.position.set(x + (row % 2) * 0.6, 0.35, row * 1.6); group.add(b);
        if ((x * 7 + row) % 3 < 1) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), toon('#d63a2a')); t.position.set(x + 0.2, 0.5, row * 1.6 + 0.3); group.add(t); }
      }
      for (let i = 0; i < 10; i++) group.add(crate(-6 + (i % 5) * 0.8, 3.6 + Math.floor(i / 5) * 0.6, 0));
      const house = new THREE.Group(); house.position.set(16, 0, -14);
      house.add(box(8, 3, 6, toon('#efe8da'), 0, 1.5, 0)); const hr = box(8.6, 0.15, 6.8, toon('#8c2f2f'), 0, 3.4, 0); hr.rotation.x = 0.1; house.add(hr); group.add(house);
      windmill(group, -20, -16); gumTree(group, 24, -6, 1.1); hills(group, '#8a7a5a', 120, 10);
      return { group, lights, windmill: group.userData.windmill };
    },
    road: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const veld = canvasTex(256, 256, (g) => { g.fillStyle = '#b9a46a'; g.fillRect(0, 0, 256, 256); const r = rng(4); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '140,120,60' : '210,200,140'},${r() * 0.35})`; g.fillRect(r() * 256, r() * 256, 2, 5); } }, [40, 40]);
      plane(group, [400, 400], new THREE.MeshLambertMaterial({ map: veld }));
      const roadTex = canvasTex(256, 64, (g) => { g.fillStyle = '#a5784e'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(80,55,35,0.35)'; g.fillRect(0, 14, 256, 6); g.fillRect(0, 44, 256, 6); }, [60, 1]);
      plane(group, [400, 7], new THREE.MeshLambertMaterial({ map: roadTex }), 0.01);
      for (let x = -150; x < 150; x += 18) { group.add(cyl(0.1, 0.12, 6, toon('#6a5440'), x, 3, -6, 5)); group.add(box(1.2, 0.08, 0.08, toon('#6a5440'), x, 5.6, -6)); }
      const wire = box(300, 0.02, 0.02, toon('#333'), 0, 5.5, -6, false); group.add(wire);
      for (let i = 0; i < 12; i++) { const r = rng(i * 3 + 1); acacia(group, -120 + i * 22 + r() * 8, (i % 2 ? -1 : 1) * (14 + r() * 20), 0.9 + r() * 0.6); }
      group.add(sign('KINGSBRIDGE 40 KM', '#ffffff', '#1f6b3a', 2.6, 0.6, 9, 2.2, 4.6, 0)); group.add(cyl(0.05, 0.05, 2.2, toon('#888'), 9, 1.1, 4.6, 4));
      hills(group, '#a38763', 150, 11);
      return { group, lights };
    },
    tunnel: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const wall = toon('#3a3f4a');
      plane(group, [40, 6], toon('#2a2d33'));
      for (const s of [-1, 1]) group.add(box(40, 4, 0.3, wall, 0, 2, s * 3));
      group.add(box(40, 0.3, 6.3, wall, 0, 4.1, 0));
      for (let x = -16; x < 18; x += 4) { group.add(box(1.2, 0.06, 0.4, glow('#e8f0ff'), x, 3.92, 0, false)); }
      const light = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), glow('#ffffff')); light.position.set(20, 2, 0); light.rotation.y = -Math.PI / 2; group.add(light);
      group.add(sign('LIONS', '#f2d16b', '#0d1b4d', 4, 0.8, -4, 2.8, -2.84, 0));
      const pl = new THREE.PointLight('#dde8ff', 30, 30, 1.2); pl.position.set(0, 3.5, 0); group.add(pl); lights.push(pl);
      const pl2 = new THREE.PointLight('#ffffff', 60, 25, 1.2); pl2.position.set(18, 2.5, 0); group.add(pl2); lights.push(pl2);
      return { group, lights };
    },
    locker: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const tiles = canvasTex(128, 128, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#8a9096' : '#7a8086'; g.fillRect(x * 32, y * 32, 32, 32); } }, [12, 12]);
      plane(group, [30, 30], new THREE.MeshLambertMaterial({ map: tiles }));
      const wallM = toon('#c8ccd0');
      group.add(box(20, 4, 0.3, wallM, 0, 2, -4)); group.add(box(0.3, 4, 12, wallM, -7, 2, 1)); group.add(box(0.3, 4, 12, wallM, 7, 2, 1));
      for (const s of [-1, 1]) group.add(box(0.5, 0.45, 8, toon('#8a6a4a'), s * 6.2, 0.45, 0.5));
      group.add(box(12, 0.45, 0.5, toon('#8a6a4a'), 0, 0.45, -3.4));
      for (let i = 0; i < 11; i++) { const x = -5.5 + i * 1.1; group.add(box(0.06, 0.06, 0.2, toon('#888'), x, 2.3, -3.8)); const shirt = box(0.7, 0.8, 0.04, toon(i % 3 ? '#2f7a3a' : '#f0f0f0'), x, 1.85, -3.78, false); group.add(shirt); }
      // tactics board
      const wb = box(3.6, 2.2, 0.08, toon('#f4f6f8'), 0, 2.1, -3.75, false); group.add(wb);
      group.add(box(3.8, 0.1, 0.12, toon('#666'), 0, 0.98, -3.72));
      const l = new THREE.PointLight('#fff2dc', 28, 16, 1.3); l.position.set(0, 3.6, 0); group.add(l); lights.push(l);
      group.add(box(2.4, 0.06, 0.4, glow('#fff8e8'), 0, 3.95, 0, false));
      return { group, lights };
    },
  };
}
