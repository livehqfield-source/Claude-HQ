// Sets + props for The Worst Neighbour Ever: Maple Lane (two houses), the garage, the back yard pool.
import * as THREE from 'three';
import { toon, shade } from './character';
import { rng } from './util';
import { SetInfo, canvasTex, box, cyl, glowMat, ground, tree, lamp } from './sets';

function textPlane(text: string, w: number, h: number, bg: string | null, fg: string, font = 'Anton') {
  const H = Math.round(1024 * h / w);
  const c = document.createElement('canvas'); c.width = 1024; c.height = H; const g = c.getContext('2d')!;
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1024, H); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = H * 0.62; g.font = `bold ${size}px ${font}, Impact, sans-serif`;
  while (g.measureText(text).width > 960 && size > 10) { size -= 4; g.font = `bold ${size}px ${font}, Impact, sans-serif`; }
  g.fillText(text, 512, H * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !bg, toneMapped: false, depthWrite: !!bg }));
}
const grassTex = () => canvasTex(256, 256, (g) => { g.fillStyle = '#5f9e43'; g.fillRect(0, 0, 256, 256); const r = rng(5); for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,90,30,0.35)' : 'rgba(150,200,90,0.25)'; g.fillRect(r() * 256, r() * 256, 2, 3); } }, [24, 24]);
const sidingTex = (col: string) => canvasTex(128, 128, (g) => { g.fillStyle = col; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < 128; y += 12) g.fillRect(0, y, 128, 2); }, [4, 2]);

/** A two-storey-ish suburban house; front faces +z. */
function house(group: THREE.Group, x: number, z: number, wall: string, roof: string, door: string, night: boolean, opts: { garage?: boolean; w?: number } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
  const W = opts.w || 7, D = 6, H = 3.4;
  const wm = new THREE.MeshStandardMaterial({ map: sidingTex(wall), roughness: 0.85 });
  g.add(box(W, H, D, wm, 0, H / 2, 0));
  // pitched roof (prism along x)
  const shape = new THREE.Shape(); shape.moveTo(-D / 2 - 0.4, 0); shape.lineTo(0, 2.2); shape.lineTo(D / 2 + 0.4, 0); shape.lineTo(-D / 2 - 0.4, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: W + 0.6, bevelEnabled: false }); rg.translate(0, 0, -(W + 0.6) / 2);
  const rf = new THREE.Mesh(rg, toon(roof)); rf.rotation.y = Math.PI / 2; rf.position.y = H; rf.castShadow = true; g.add(rf);
  g.add(box(0.5, 1.4, 0.5, toon('#8a5a46'), W * 0.25, H + 1.6, -0.8)); // chimney
  // door + porch + step
  g.add(box(1.05, 2.1, 0.08, toon(door), -W * 0.18, 1.05, D / 2 + 0.03));
  g.add(cyl(0.05, 0.05, 0.02, toon('#d8b040'), -W * 0.18 + 0.38, 1.05, D / 2 + 0.08, 8).rotateX(Math.PI / 2));
  g.add(box(2.2, 0.18, 1.2, toon('#cfc8bb'), -W * 0.18, 0.09, D / 2 + 0.6));
  g.add(box(2.4, 0.12, 1.3, toon(shade(roof, 0.1)), -W * 0.18, 2.6, D / 2 + 0.6)); for (const dx of [-1.05, 1.05]) g.add(box(0.12, 2.5, 0.12, toon('#f2f2f2'), -W * 0.18 + dx, 1.3, D / 2 + 1.15));
  // windows
  const glass = new THREE.MeshStandardMaterial({ color: night ? '#ffd890' : '#a9cfe8', emissive: night ? '#ffc070' : '#000000', emissiveIntensity: night ? 0.8 : 0, roughness: 0.15 });
  for (const wx of opts.garage ? [-W * 0.42] : [-W * 0.42, W * 0.22, W * 0.4]) {
    g.add(box(1.1, 1.0, 0.06, glass, wx, 1.75, D / 2 + 0.03, false));
    g.add(box(1.3, 0.1, 0.12, toon('#f2f2f2'), wx, 1.2, D / 2 + 0.06)); g.add(box(0.06, 1.0, 0.08, toon('#f2f2f2'), wx, 1.75, D / 2 + 0.07, false));
  }
  if (opts.garage) { // garage door on the right
    const gd = canvasTex(128, 128, (c) => { c.fillStyle = '#eeeae2'; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 16; y < 128; y += 22) c.fillRect(0, y, 128, 3); });
    g.add(box(2.8, 2.4, 0.08, new THREE.MeshStandardMaterial({ map: gd, roughness: 0.7 }), W * 0.28, 1.2, D / 2 + 0.03));
  }
  // upper gable window
  g.add(box(0.9, 0.7, 0.06, glass, 0, H + 0.8, D / 2 + 0.02, false));
  return g;
}
function fence(group: THREE.Group, x0: number, x1: number, z: number) {
  const m = toon('#f4f2ec');
  for (let x = x0; x <= x1; x += 0.35) { const p = box(0.09, 0.85, 0.05, m, x, 0.42, z); group.add(p); }
  group.add(box(x1 - x0, 0.07, 0.05, m, (x0 + x1) / 2, 0.62, z + 0.04)); group.add(box(x1 - x0, 0.07, 0.05, m, (x0 + x1) / 2, 0.28, z + 0.04));
}
function fenceZ(group: THREE.Group, x: number, z0: number, z1: number) {
  const m = toon('#f4f2ec');
  for (let z = z0; z <= z1; z += 0.35) group.add(box(0.05, 0.85, 0.09, m, x, 0.42, z));
  group.add(box(0.05, 0.07, z1 - z0, m, x + 0.04, 0.62, (z0 + z1) / 2)); group.add(box(0.05, 0.07, z1 - z0, m, x + 0.04, 0.28, (z0 + z1) / 2));
}
function mailbox(group: THREE.Group, x: number, z: number, col: string) {
  group.add(cyl(0.04, 0.04, 1.05, toon('#6b4a2e'), x, 0.52, z, 6));
  const b = box(0.28, 0.26, 0.5, toon(col), x, 1.15, z); group.add(b);
  group.add(box(0.03, 0.18, 0.04, toon('#e23b3b'), x + 0.16, 1.25, z - 0.1));
}
function bush(group: THREE.Group, x: number, z: number, s = 1) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 * s, 1), toon('#3f8a3a')); m.position.set(x, 0.42 * s, z); m.scale.set(1.3, 0.85, 1); m.castShadow = true; group.add(m); }


function villainLair(col: string, screen: string, sub: string) {
  return () => {
    const group = new THREE.Group(); const lights: THREE.Light[] = [];
    const floor = canvasTex(128, 128, (g) => { g.fillStyle = '#1e2026'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#30343c'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, [16, 16]);
    ground(group, floor, '#ffffff', 40);
    const rock = toon('#3a3640');
    group.add(box(26, 8, 0.4, rock, 0, 4, -7)); for (const x of [-10, 10]) group.add(box(0.4, 8, 20, rock, x, 4, 1));
    // the big screen wall
    const scr = textPlane(screen, 6.4, 1.3, '#0a0610', col); scr.position.set(0, 3.9, -6.75); group.add(scr);
    const sb = textPlane(sub, 6.4, 0.5, '#0a0610', '#e8e8f0', 'Inter'); sb.position.set(0, 2.95, -6.75); group.add(sb);
    group.add(box(7, 2.4, 0.1, toon('#15141a'), 0, 3.5, -6.85, false));
    for (const x of [-5.2, 5.2]) { const m = box(2.6, 1.6, 0.06, new THREE.MeshBasicMaterial({ color: shade(col, -0.55), toneMapped: false }), x, 3.6, -6.76, false); group.add(m); }
    // console
    group.add(box(4.2, 1.0, 0.9, toon('#26232c'), 0, 0.5, -4.6)); group.add(box(4.2, 0.1, 0.9, toon('#3a3640'), 0, 1.05, -4.4));
    for (let i = 0; i < 9; i++) group.add(box(0.14, 0.05, 0.14, glowMat(['#ff3030', '#ffcf3a', col][i % 3]), -1.6 + i * 0.4, 1.12, -4.3, false));
    // glowing tubes
    for (const x of [-7.5, 7.5]) { group.add(cyl(0.6, 0.6, 4, new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0.55 }), x, 2, -5.4, 16)); group.add(cyl(0.7, 0.7, 0.3, toon('#222'), x, 4.1, -5.4, 16)); group.add(cyl(0.7, 0.7, 0.3, toon('#222'), x, 0.15, -5.4, 16)); }
    const l = new THREE.PointLight(col, 26, 18, 1.2); l.position.set(0, 4, -3); group.add(l); lights.push(l);
    const w = new THREE.PointLight('#fff0e0', 10, 14, 1.3); w.position.set(0, 5, 3); group.add(w); lights.push(w);
    return { group, lights };
  };
}

export function buildLaneSets(): Record<string, (time: string) => SetInfo> {
  const lane = (empty: boolean) => (time: string) => {
    const night = time === 'night'; const group = new THREE.Group(); const lights: THREE.Light[] = [];
    ground(group, grassTex(), '#ffffff', 140);
    // street + sidewalk in front of the houses
    const asph = canvasTex(256, 256, (g) => { g.fillStyle = '#44474f'; g.fillRect(0, 0, 256, 256); const r = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * 256, r() * 256, 2, 2); } }, [30, 3]);
    group.add(box(empty ? 22 : 120, 0.04, 7, new THREE.MeshStandardMaterial({ map: asph, roughness: 0.9 }), 0, 0.02, 8.2, false));
    for (let x = empty ? -10 : -58; x < (empty ? 10 : 58); x += 3) group.add(box(1.4, 0.01, 0.14, toon('#f2e6a0'), x, 0.045, 8.2, false));
    group.add(box(empty ? 22 : 120, 0.12, 1.6, toon('#cfcbc2'), 0, 0.06, 4.0)); group.add(box(empty ? 22 : 120, 0.16, 0.2, toon('#e2ded6'), 0, 0.08, 4.75));
    // Sam's house (left) and Jenkins's house (right) with garage
    house(group, -5.2, -5.5, '#9cc3d8', '#3a4a5a', '#2f6bd8', night);
    house(group, 5.4, -5.5, '#e8d6a8', '#6a3a2a', '#7a2a2a', night, { garage: true, w: 7.6 });
    // paths + driveway
    group.add(box(1.4, 0.03, 5.4, toon('#d8d2c6'), -6.45, 0.03, 0.6, false));
    group.add(box(3.0, 0.03, 6.4, toon('#bdb8ae'), 7.5, 0.03, 0.9, false));
    fenceZ(group, 0, -2.4, -0.4);
    fence(group, -10.5, -2.2, 3.25); fence(group, 1.8, 5.8, 3.25);
    mailbox(group, -8.2, 3.6, '#2f6bd8'); mailbox(group, 9.4, 3.6, '#3a3a3a');
    bush(group, -8.2, -2.2); bush(group, -3.0, -2.2, 0.9); bush(group, 2.4, -2.2, 0.9); bush(group, 3.6, -2.25, 0.8);
    tree(group, -10, -9.5, 1.4); tree(group, 10.5, -9.5, 1.5);
    if (!empty) {
      house(group, -16.5, -5.5, '#d8a8a8', '#4a3a3a', '#3a6a3a', night); house(group, 17, -5.5, '#b8d8b0', '#3a4a3a', '#5a3a7a', night);
      house(group, -27.5, -5.5, '#e0e0e0', '#5a5a6a', '#b33', night); house(group, 28, -5.5, '#c8b8e0', '#3a3a5a', '#2a5a7a', night);
      for (let x = -40; x <= 40; x += 13) { if (Math.abs(x) < 2) continue; tree(group, x, 12.5, 1.3); }
      for (const x of [-12, 12]) lamp(group, x, 5.0, night, lights);
      // houses across the street (seen in reverse shots)
      for (let x = -24; x <= 24; x += 12) house(group, x, 18, ['#e0d0b0', '#b0c8e0', '#e0b8b8', '#c8e0b8', '#d8c8e8'][Math.abs(x / 12 + 2) % 5], '#4a3a3a', '#3a5a7a', night).rotation.y = Math.PI;
    } else {
      // the rest of the world is just... gone: bare ground fading to white
      const edge = new THREE.Mesh(new THREE.RingGeometry(15, 70, 48), new THREE.MeshBasicMaterial({ color: '#f4f6f8', toneMapped: false }));
      edge.rotation.x = -Math.PI / 2; edge.position.y = 0.05; group.add(edge);
      for (const x of [-16.5, 17, -27.5, 28]) group.add(box(7, 0.06, 6, toon('#8a7a62'), x, 0.04, -5.5, false)); // empty plots
    }
    if (night) { const l = new THREE.PointLight('#ffd9a0', 14, 22, 1.3); l.position.set(0, 5, 2); group.add(l); lights.push(l); }
    return { group, lights };
  };
  return {
    lane: lane(false),
    laneempty: lane(true),
    garage: () => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const conc = canvasTex(256, 256, (g) => { g.fillStyle = '#9a9894'; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 3, 3); } g.fillStyle = 'rgba(60,40,20,0.25)'; g.beginPath(); g.ellipse(150, 120, 40, 20, 0, 0, 6.28); g.fill(); }, [6, 6]);
      ground(group, conc, '#ffffff', 30);
      const wall = toon('#c9c3b5');
      group.add(box(14, 4.4, 0.3, wall, 0, 2.2, -4)); for (const x of [-6, 6]) group.add(box(0.3, 4.4, 12, wall, x, 2.2, 1));
      group.add(box(14, 0.2, 12, toon('#b9b3a5'), 0, 4.4, 1, false));
      // workbench + pegboard with tools
      group.add(box(4, 0.1, 1, toon('#7a5a3a'), -3.2, 1.0, -3.4)); for (const x of [-5, -1.4]) group.add(box(0.12, 1.0, 0.9, toon('#5a4030'), x, 0.5, -3.4));
      const peg = canvasTex(256, 128, (g) => { g.fillStyle = '#c8a878'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#7a5a3a'; for (let y = 6; y < 128; y += 12) for (let x = 6; x < 256; x += 12) g.fillRect(x, y, 2, 2); g.fillStyle = '#555'; g.fillRect(30, 20, 8, 70); g.fillRect(60, 25, 40, 8); g.fillRect(120, 15, 10, 80); g.fillStyle = '#c33'; g.fillRect(160, 30, 30, 18); g.fillStyle = '#ffcf3a'; g.fillRect(210, 20, 14, 60); });
      group.add(box(4, 1.8, 0.05, new THREE.MeshStandardMaterial({ map: peg, roughness: 0.8 }), -3.2, 2.2, -3.83, false));
      // shelves with boxes and suspicious glowing jars
      group.add(box(0.5, 3, 2.4, toon('#6a6a6a'), 5.6, 1.5, -2.2));
      for (let i = 0; i < 3; i++) { group.add(box(0.45, 0.4, 0.5, toon(['#c8a060', '#a07040', '#d0b080'][i]), 5.5, 0.6 + i, -2.8)); const j = cyl(0.12, 0.12, 0.3, glowMat(['#7af07a', '#46e0ff', '#ff6af0'][i]), 5.5, 0.55 + i, -1.6, 10); group.add(j); }
      // blueprints on the wall
      const bp = textPlane('PLAN Z', 1.6, 1.1, '#1d3f8a', '#e8f0ff'); bp.position.set(2.0, 2.6, -3.83); group.add(bp);
      group.add(box(14, 0.05, 0.05, glowMat('#fffbe8'), 0, 4.25, 0, false));
      const l = new THREE.PointLight('#fff4dc', 12, 16, 1.2); l.position.set(0, 3.8, 0.5); group.add(l); lights.push(l);
      return { group, lights };
    },
    doomlair: villainLair('#b46aff', 'DOCTOR DOOMSDAY', 'RETIRED 2006 · DO NOT DISTURB · GONE GARDENING'),
    mildewlair: villainLair('#9ac040', 'BARON MILDEW', 'MOULD · SPORES · REVENGE'),
    backyard: (time) => {
      const night = time === 'night'; const group = new THREE.Group(); const lights: THREE.Light[] = [];
      ground(group, grassTex(), '#ffffff', 60);
      // back of Sam's house with a sliding door
      group.add(box(14, 3.4, 0.4, new THREE.MeshStandardMaterial({ map: sidingTex('#9cc3d8'), roughness: 0.85 }), 0, 1.7, -6.2));
      group.add(box(3.2, 2.3, 0.06, new THREE.MeshStandardMaterial({ color: night ? '#ffd890' : '#a9cfe8', emissive: night ? '#ffc070' : '#000', emissiveIntensity: night ? 0.6 : 0, roughness: 0.15 }), -3, 1.15, -5.98, false));
      // deck
      const deck = canvasTex(256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a0744a' : '#94683f'; g.fillRect(0, i * 8, 256, 7); } }, [3, 3]);
      group.add(box(14, 0.2, 2.6, new THREE.MeshStandardMaterial({ map: deck, roughness: 0.8 }), 0, 0.1, -4.6));
      // the pool: tiled rim + water
      const rim = toon('#e8e4da');
      group.add(box(8.4, 0.2, 0.5, rim, 0, 0.1, -2.5)); group.add(box(8.4, 0.2, 0.5, rim, 0, 0.1, 2.5)); group.add(box(0.5, 0.2, 5.5, rim, -4.2, 0.1, 0)); group.add(box(0.5, 0.2, 5.5, rim, 4.2, 0.1, 0));
      const water = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.05, 4.5), new THREE.MeshStandardMaterial({ color: '#3fb6d8', roughness: 0.08, metalness: 0.1, emissive: '#0a3a4a', emissiveIntensity: 0.5, transparent: true, opacity: 0.92 }));
      water.position.set(0, 0.12, 0); group.add(water);
      // deck chairs + umbrella + fence + Jenkins's house roof peeking over the fence
      for (const x of [-6.4, -7.8]) { group.add(box(0.7, 0.3, 1.8, toon('#f2f2f2'), x, 0.3, -3.2)); const b = box(0.7, 0.08, 0.8, toon('#2ec4b6'), x, 0.65, -3.9); b.rotation.x = 0.6; group.add(b); }
      group.add(cyl(0.04, 0.04, 2.4, toon('#ddd'), -7.1, 1.2, -4.6, 6)); const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 12), toon('#e84a5f')); um.position.set(-7.1, 2.4, -4.6); um.castShadow = true; group.add(um);
      fenceZ(group, 9, -6, 6); fenceZ(group, -9, -6, 6); fence(group, -9, 9, 6.2);
      const jr = new THREE.Mesh(new THREE.ConeGeometry(4, 2.2, 4), toon('#6a3a2a')); jr.rotation.y = Math.PI / 4; jr.position.set(14, 4.2, -2); group.add(jr);
      group.add(box(5.5, 3.4, 5.5, toon('#e8d6a8'), 14, 1.7, -2));
      tree(group, -10, -3, 1.4);
      if (night) { const l = new THREE.PointLight('#ffd9a0', 10, 16, 1.3); l.position.set(-3, 3, -4); group.add(l); lights.push(l); }
      const pl = new THREE.PointLight('#7ae0ff', 4, 6, 1.6); pl.position.set(0, 0.6, 0); group.add(pl); lights.push(pl);
      return { group, lights };
    },
  };
}

// ---------------------------------------------------------------- props
function gnome(hat = '#e23b3b') {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.2, 0.32, toon('#2f6bd8'), 0, 0.16, 0, 12));
  g.add(cyl(0.13, 0.16, 0.22, toon('#3a8a3a'), 0, 0.43, 0, 12));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), toon('#f0c8a0')); head.position.y = 0.62; g.add(head);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 12), toon('#f4f4f4')); beard.position.set(0, 0.52, 0.06); beard.rotation.x = Math.PI; g.add(beard);
  const h = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 12), toon(hat)); h.position.y = 0.82; h.rotation.x = -0.15; g.add(h);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), toon('#e8907a')); nose.position.set(0, 0.62, 0.11); g.add(nose);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshBasicMaterial({ color: '#111' })); e.position.set(sx * 0.04, 0.66, 0.1); g.add(e); }
  g.traverse((m: any) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function gnomeArmy(n = 7) {
  const g = new THREE.Group(); const cols = ['#e23b3b', '#2f6bd8', '#ffb400', '#7a5cff', '#58c06c', '#e23b3b', '#ff7a1a', '#2ec4b6'];
  for (let i = 0; i < n; i++) { const gn = gnome(cols[i % cols.length]); gn.position.set((i - (n - 1) / 2) * 0.55, 0, (i % 2) * 0.35); g.add(gn); }
  return g;
}
function rocket() {
  const g = new THREE.Group(); const body = toon('#e8e8ee'), red = toon('#e23b3b');
  g.add(cyl(0.55, 0.6, 3.0, body, 0, 2.0, 0, 24));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 24), red); nose.position.y = 4.1; nose.castShadow = true; g.add(nose);
  for (let i = 0; i < 4; i++) { const f = box(0.08, 1.0, 0.7, red, 0, 0.9, 0); f.position.set(Math.cos(i * Math.PI / 2) * 0.62, 0.9, Math.sin(i * Math.PI / 2) * 0.62); f.rotation.y = -i * Math.PI / 2; g.add(f); }
  const win = cyl(0.22, 0.22, 0.06, new THREE.MeshStandardMaterial({ color: '#7ad7ff', roughness: 0.1, emissive: '#1a4a6a', emissiveIntensity: 0.6 }), 0, 2.9, 0.58, 20); win.rotation.x = Math.PI / 2; g.add(win);
  g.add(cyl(0.4, 0.5, 0.4, toon('#444'), 0, 0.3, 0, 16));
  const lbl = textPlane('PLAN Z', 0.9, 0.3, null, '#1d3f8a'); lbl.position.set(0, 2.2, 0.62); g.add(lbl);
  return g;
}
function wheelieBin(col = '#2f7a3a') {
  const g = new THREE.Group(); g.add(box(0.6, 1.0, 0.7, toon(col), 0, 0.55, 0)); g.add(box(0.66, 0.08, 0.76, toon(shade(col, -0.1)), 0, 1.09, 0));
  for (const sx of [-1, 1]) { const w = cyl(0.11, 0.11, 0.06, toon('#111'), sx * 0.28, 0.11, -0.3, 12); w.rotation.z = Math.PI / 2; g.add(w); }
  return g;
}
function dinosaur() {
  const g = new THREE.Group(); const skin = new THREE.MeshStandardMaterial({ color: '#4f8a3a', roughness: 0.75 }), belly = toon('#b8c87a');
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 18), skin); body.scale.set(1.0, 1.15, 1.6); body.position.set(0, 1.9, 0); g.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(0.8, 20, 14), belly); bel.scale.set(0.9, 1.1, 1.0); bel.position.set(0, 1.8, 0.75); g.add(bel);
  const neck = cyl(0.5, 0.7, 1.4, skin, 0, 3.1, 0.9, 16); neck.rotation.x = 0.4; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), skin); head.scale.set(0.9, 0.8, 1.5); head.position.set(0, 3.85, 1.55); g.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), skin); jaw.scale.set(0.85, 0.45, 1.4); jaw.position.set(0, 3.5, 1.7); g.add(jaw);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 5), toon('#f4f4ea')); t.position.set((i - 2.5) * 0.12, 3.62, 2.25 - Math.abs(i - 2.5) * 0.05); t.rotation.x = Math.PI; g.add(t); }
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: '#f4e070', roughness: 0.3 })); e.position.set(sx * 0.32, 4.05, 1.7); g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#111' })); p.position.set(sx * 0.36, 4.06, 1.77); g.add(p);
    const arm = cyl(0.08, 0.06, 0.5, skin, sx * 0.62, 2.4, 1.1, 8); arm.rotation.x = -1.0; g.add(arm);
    const leg = cyl(0.35, 0.28, 1.2, skin, sx * 0.55, 0.6, -0.1, 12); g.add(leg);
  }
  const tail = cyl(0.55, 0.08, 2.6, skin, 0, 1.5, -2.2, 14); tail.rotation.x = -1.25; g.add(tail);
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), toon('#3a6a2a')); s.position.set(0, 3.0 - i * 0.18, 0.6 - i * 0.55); g.add(s); }
  g.traverse((m: any) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function casserole() {
  const g = new THREE.Group(); g.add(cyl(0.22, 0.18, 0.1, toon('#f4f4f4'), 0, 0.05, 0, 20));
  const food = cyl(0.19, 0.19, 0.03, glowMat('#7af07a'), 0, 0.1, 0, 20); g.add(food);
  return g;
}
function iceblock() {
  const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: '#cfefff', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.55, thickness: 0.5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.9), m); b.position.y = 1.1; g.add(b);
  const shine = box(1.02, 0.04, 0.92, glowMat('#ffffff'), 0, 2.2, 0, false); g.add(shine); return g;
}
function dog() {
  const g = new THREE.Group(); const fur = new THREE.MeshStandardMaterial({ color: '#d8a050', roughness: 0.9 }), dark = toon('#8a5a2a');
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), fur); body.scale.set(0.9, 0.85, 1.5); body.position.y = 0.38; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), fur); head.position.set(0, 0.6, 0.32); g.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), toon('#e8c08a')); snout.scale.set(0.9, 0.75, 1.2); snout.position.set(0, 0.55, 0.45); g.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), toon('#1a1a1a')); nose.position.set(0, 0.58, 0.54); g.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), dark); ear.scale.set(0.5, 1.2, 0.9); ear.position.set(sx * 0.13, 0.62, 0.28); ear.rotation.z = sx * 0.3; g.add(ear);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#111' })); e.position.set(sx * 0.06, 0.66, 0.45); g.add(e);
    for (const z of [0.18, -0.18]) g.add(cyl(0.045, 0.04, 0.3, fur, sx * 0.1, 0.15, z, 8));
  }
  const tail = cyl(0.03, 0.02, 0.28, fur, 0, 0.52, -0.36, 6); tail.rotation.x = -0.9; g.add(tail);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 16), toon('#e23b3b')); collar.position.set(0, 0.5, 0.27); collar.rotation.x = 1.2; g.add(collar);
  g.traverse((m: any) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function lawnText(text = 'HI NEIGHBOUR :)') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#2f6a22'; g.font = 'bold 200px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.85 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04; const g2 = new THREE.Group(); g2.add(m); return g2;
}
function snowGlobe() {
  const g = new THREE.Group(); g.add(cyl(0.5, 0.6, 0.35, toon('#5a3a2a'), 0, 0.18, 0, 24));
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.02, transmission: 0.85, transparent: true, opacity: 0.35, thickness: 0.2 }));
  glass.position.y = 0.88; g.add(glass);
  const base = cyl(0.5, 0.5, 0.04, toon('#5f9e43'), 0, 0.4, 0, 24); g.add(base);
  const r = rng(4);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const hx = Math.cos(a) * 0.3, hz = Math.sin(a) * 0.3;
    g.add(box(0.12, 0.1, 0.12, toon(['#9cc3d8', '#e8d6a8', '#d8a8a8', '#b8d8b0', '#e0e0e0', '#c8b8e0', '#e0d0b0'][i]), hx, 0.47, hz));
    const rf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 4), toon('#5a3a3a')); rf.position.set(hx, 0.56, hz); rf.rotation.y = Math.PI / 4; g.add(rf); }
  for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 4, 3), glowMat('#ffffff')); const a = r() * 6.28, d = r() * 0.5, y = 0.5 + r() * 0.8; s.position.set(Math.cos(a) * d, y, Math.sin(a) * d); g.add(s); }
  g.scale.setScalar(0.55); return g;
}
function snowCap() { // a layer of snow on Sam's roof/lawn (placed over Sam's house)
  const g = new THREE.Group(); const m = toon('#dfe8f0');
  const lawn = box(9, 0.06, 6, m, 0, 0.05, 0.5, false); g.add(lawn);
  const shape = new THREE.Shape(); shape.moveTo(-3.5, 0); shape.lineTo(0, 2.3); shape.lineTo(3.5, 0); shape.lineTo(-3.5, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: 7.8, bevelEnabled: false }); rg.translate(0, 0, -3.9);
  const rf = new THREE.Mesh(rg, m); rf.rotation.y = Math.PI / 2; rf.position.set(0, 3.45, -6); g.add(rf);
  for (const [x, z] of [[-2, 1.5], [1.8, 2]]) { const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), m); b1.position.set(x, 0.35, z); g.add(b1); const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), m); b2.position.set(x, 0.85, z); g.add(b2); const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), m); b3.position.set(x, 1.22, z); g.add(b3); }
  return g;
}
function mailbag() { const g = new THREE.Group(); const b = box(0.4, 0.32, 0.14, toon('#7a5a3a'), 0, -0.1, 0); g.add(b); return g; }
function cardBox() { const g = new THREE.Group(); g.add(box(0.6, 0.45, 0.45, toon('#c8a060'), 0, 0.22, 0)); g.add(box(0.62, 0.02, 0.06, toon('#d8c8a0'), 0, 0.45, 0, false)); return g; }

function shed(open?: string) {
  const g = new THREE.Group(); const wood = canvasTex(64, 64, (c) => { c.fillStyle = '#8a6a44'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(0,0,0,0.15)'; for (let x = 0; x < 64; x += 8) c.fillRect(x, 0, 1, 64); });
  const wm = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.9 });
  g.add(box(2.0, 2.0, 1.6, wm, 0, 1.0, 0));
  const r = box(2.3, 0.08, 1.9, toon('#4a3a2a'), 0, 2.15, 0); r.rotation.x = 0.12; g.add(r);
  if (open) { g.add(box(0.8, 1.7, 0.02, glowMat('#b46aff'), 0, 0.86, 0.81, false)); const d = box(0.8, 1.7, 0.05, toon('#6a4a2a'), -0.75, 0.86, 1.2); d.rotation.y = 1.2; g.add(d);
    const l = new THREE.PointLight('#b46aff', 6, 5, 1.4); l.position.set(0, 1, 1.4); g.add(l); }
  else g.add(box(0.8, 1.7, 0.05, toon('#6a4a2a'), 0, 0.86, 0.82));
  return g;
}
function cape() { const g = new THREE.Group(); g.add(cyl(0.03, 0.03, 1.6, toon('#555'), 0, 0.8, 0, 6)); const c = box(0.7, 1.1, 0.04, toon('#7a2aa8'), 0, 1.1, -0.06); g.add(c); g.add(box(0.5, 0.1, 0.2, toon('#ffcf3a'), 0, 1.62, 0)); return g; }

export const LANE_PROPS: Record<string, (arg?: string) => THREE.Object3D> = {
  gnome: (c) => gnome(c || '#e23b3b'), gnomes: (n) => gnomeArmy(n ? parseInt(n) : 7), rocket, bin: (c) => wheelieBin(c), dino: dinosaur, casserole, iceblock, dog,
  lawntext: (t) => lawnText(t), snowglobe: snowGlobe, shed: (a) => shed(a), capestand: cape, snowcap: snowCap, mailbag, cardbox: cardBox,
};
