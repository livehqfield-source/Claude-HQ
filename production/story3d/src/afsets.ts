// Sets + props for "Die Dag Toe Almal Vir Frans Gesoek Het": vulstasie, oop pad (Vrystaat), dorpsaal; Citi Golf, Mercedes, tas, trofee.
import * as THREE from 'three';
import { toon, shade } from './character';
import { rng } from './util';
import { SetInfo, canvasTex, box, cyl, glowMat, ground, tree } from './sets';

function label(text: string, w: number, h: number, bg: string | null, fg: string, font = 'Anton') {
  const H = Math.round(1024 * h / w);
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(16, H); const g = c.getContext('2d')!;
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1024, c.height); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = c.height * 0.62; g.font = `bold ${size}px ${font}, Impact, sans-serif`;
  while (g.measureText(text).width > 960 && size > 10) { size -= 4; g.font = `bold ${size}px ${font}, Impact, sans-serif`; }
  g.fillText(text, 512, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !bg, toneMapped: false }));
}
const veldTex = () => canvasTex(256, 256, (g) => { g.fillStyle = '#b8a76a'; g.fillRect(0, 0, 256, 256); const r = rng(7); for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,100,50,0.35)' : 'rgba(210,200,140,0.3)'; g.fillRect(r() * 256, r() * 256, 2, 3); } }, [30, 30]);
const asphalt = (rep: [number, number]) => canvasTex(256, 256, (g) => { g.fillStyle = '#3e4148'; g.fillRect(0, 0, 256, 256); const r = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * 256, r() * 256, 2, 2); } }, rep);

function koppie(group: THREE.Group, x: number, z: number, s: number) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * s, 5 * s, 3 * s, 9), toon('#8a7a52')); m.position.set(x, 1.5 * s, z); group.add(m);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.0 * s, 2.3 * s, 0.6 * s, 9), toon('#6a5a3a')); top.position.set(x, 3.2 * s, z); group.add(top);
}
function thorn(group: THREE.Group, x: number, z: number, s = 1) { // flat-topped acacia
  group.add(cyl(0.08 * s, 0.12 * s, 2.0 * s, toon('#4a3a2a'), x, 1.0 * s, z, 6));
  const c = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * s, 1.2 * s, 0.5 * s, 10), toon('#5a7a3a')); c.position.set(x, 2.2 * s, z); c.castShadow = true; group.add(c);
}

export function buildAfSets(): Record<string, (time: string) => SetInfo> {
  return {
    pad: (time) => { // long straight Free State road along x; veld, koppies, telephone poles
      const night = time === 'night'; const group = new THREE.Group(); const lights: THREE.Light[] = [];
      ground(group, veldTex(), '#ffffff', 300);
      group.add(box(400, 0.04, 7.5, new THREE.MeshStandardMaterial({ map: asphalt([80, 2]), roughness: 0.9 }), 0, 0.02, 0, false));
      for (let x = -200; x < 200; x += 4) group.add(box(2, 0.01, 0.15, toon('#f2f2f2'), x, 0.045, 0, false));
      for (const z of [-3.5, 3.5]) group.add(box(400, 0.012, 0.12, toon('#f2d040'), 0, 0.045, z, false));
      for (let x = -200; x < 200; x += 25) { group.add(cyl(0.09, 0.11, 6.5, toon('#6a5038'), x, 3.25, -7, 6)); group.add(box(0.06, 0.06, 1.4, toon('#6a5038'), x, 6.1, -7)); }
      for (let x = -200; x < 200; x += 2.5) group.add(cyl(0.03, 0.03, 1.1, toon('#7a6a5a'), x, 0.55, 6.5, 4));
      group.add(box(400, 0.02, 0.02, toon('#888'), 0, 0.9, 6.5, false)); group.add(box(400, 0.02, 0.02, toon('#888'), 0, 0.5, 6.5, false));
      const r = rng(3);
      for (let i = 0; i < 14; i++) koppie(group, -160 + i * 26 + r() * 10, -45 - r() * 30, 2 + r() * 2.5);
      for (let i = 0; i < 40; i++) thorn(group, -190 + i * 9.5 + r() * 4, (r() < 0.5 ? -1 : 1) * (10 + r() * 25), 0.8 + r() * 0.6);
      const sign = label('BLOEMFONTEIN 12', 2.4, 0.7, '#1f6a3a', '#ffffff', 'Inter'); sign.position.set(6, 2.4, 5.2); group.add(sign); group.add(cyl(0.05, 0.05, 2.1, toon('#aaa'), 5.2, 1.05, 5.2, 6)); group.add(cyl(0.05, 0.05, 2.1, toon('#aaa'), 6.8, 1.05, 5.2, 6));
      if (night) { const l = new THREE.PointLight('#ffe0b0', 6, 30, 1.4); l.position.set(0, 6, 4); group.add(l); lights.push(l); }
      return { group, lights };
    },
    vulstasie: (time) => {
      const night = time === 'night'; const group = new THREE.Group(); const lights: THREE.Light[] = [];
      ground(group, veldTex(), '#ffffff', 200);
      group.add(box(200, 0.04, 7.5, new THREE.MeshStandardMaterial({ map: asphalt([40, 2]), roughness: 0.9 }), 0, 0.02, 9, false));
      for (let x = -100; x < 100; x += 4) group.add(box(2, 0.01, 0.15, toon('#f2f2f2'), x, 0.045, 9, false));
      group.add(box(26, 0.05, 12, toon('#9a9a96'), 0, 0.03, -0.5, false)); // forecourt concrete
      // canopy
      group.add(box(14, 0.6, 7, toon('#e23b3b'), 0, 5.0, 0)); group.add(box(14.1, 0.18, 7.1, toon('#ffffff'), 0, 4.65, 0));
      const cl = label('VULSTASIE', 5, 0.55, null, '#ffffff'); cl.position.set(0, 5.02, 3.52); group.add(cl);
      for (const x of [-5, 5]) group.add(cyl(0.22, 0.22, 4.7, toon('#e6e6e6'), x, 2.35, 0, 10));
      for (let i = 0; i < 16; i++) group.add(box(0.6, 0.04, 0.6, glowMat('#fffbe8'), -5.25 + (i % 8) * 1.5, 4.56, -1.5 + Math.floor(i / 8) * 3, false));
      // pumps
      for (const x of [-2.5, 2.5]) { group.add(box(1.4, 0.2, 0.9, toon('#cfcfcf'), x, 0.1, 0)); group.add(box(0.8, 1.7, 0.5, toon('#f4f4f4'), x, 1.05, 0)); group.add(box(0.82, 0.4, 0.52, toon('#e23b3b'), x, 1.75, 0)); group.add(box(0.5, 0.3, 0.02, toon('#1a2a3a'), x, 1.35, 0.26, false)); }
      // shop
      group.add(box(10, 3.4, 5, toon('#f2ede2'), 0, 1.7, -7.5)); group.add(box(10.4, 0.3, 5.4, toon('#e23b3b'), 0, 3.5, -7.5));
      group.add(box(5, 2.2, 0.06, new THREE.MeshStandardMaterial({ color: night ? '#ffe6a8' : '#a9cfe8', emissive: night ? '#ffc070' : '#000', emissiveIntensity: night ? 0.7 : 0, roughness: 0.15 }), -1.5, 1.3, -4.97, false));
      const shop = label('PASTEIE · KOFFIE · KOELDRANK', 6.4, 0.6, '#e23b3b', '#ffffff'); shop.position.set(0, 3.0, -4.96); group.add(shop);
      group.add(box(1.0, 2.1, 0.06, toon('#2a3a4a'), 2.6, 1.05, -4.97));
      // price board
      group.add(cyl(0.1, 0.1, 4, toon('#888'), 10, 2, 4, 6)); const pb = label('95 · R24,10', 2.4, 1.0, '#1a1a1a', '#ffcf3a'); pb.position.set(10, 4.2, 4.05); group.add(pb);
      thorn(group, -12, -6); thorn(group, 13, -9, 1.2);
      const l = new THREE.PointLight('#fff6e0', night ? 18 : 6, 16, 1.3); l.position.set(0, 4.3, 0.5); group.add(l); lights.push(l);
      return { group, lights };
    },
    saal: () => { // dorpsaal: melktert competition
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const wood = canvasTex(256, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a8784a' : '#9a6c40'; g.fillRect(0, i * 8, 256, 7); } }, [10, 30]);
      ground(group, wood, '#ffffff', 40);
      const wall = toon('#e8dcc0');
      group.add(box(20, 6, 0.3, wall, 0, 3, -7)); for (const x of [-9, 9]) group.add(box(0.3, 6, 22, wall, x, 3, 2)); group.add(box(20, 0.2, 22, toon('#f4efe4'), 0, 6, 2, false));
      // stage + curtains + banner
      group.add(box(12, 0.8, 4, toon('#6a4a30'), 0, 0.4, -5)); group.add(box(12.2, 0.08, 4.1, toon('#7a5a3a'), 0, 0.82, -5));
      for (const x of [-5.6, 5.6]) group.add(box(1.4, 5.2, 0.3, toon('#8a1a2a'), x, 3.4, -6.6));
      group.add(box(12.6, 0.8, 0.3, toon('#8a1a2a'), 0, 5.6, -6.6));
      const ban = label('BLOEMFONTEIN MELKTERT KOMPETISIE', 9, 0.9, '#f4e8c8', '#8a1a2a'); ban.position.set(0, 4.4, -6.8); group.add(ban);
      // podium on stage
      group.add(box(1.0, 1.1, 0.6, toon('#4a3020'), 1.8, 1.37, -4.6));
      // tables with milk tarts
      for (const [x, z] of [[-5.5, 0.5], [5.5, 0.5], [-5.5, 3.5], [5.5, 3.5]] as [number, number][]) {
        group.add(box(2.6, 0.06, 1.0, toon('#f4f4f4'), x, 0.8, z)); for (const dx of [-1.1, 1.1]) group.add(box(0.06, 0.8, 0.9, toon('#ccc'), x + dx, 0.4, z));
        for (const dx of [-0.8, 0, 0.8]) { group.add(cyl(0.24, 0.22, 0.06, toon('#d8a860'), x + dx, 0.86, z, 16)); group.add(cyl(0.21, 0.21, 0.02, toon('#f6e8c0'), x + dx, 0.9, z, 16)); }
      }
      // bunting
      for (let i = 0; i < 18; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), toon(['#e23b3b', '#2f6bd8', '#ffb400', '#58c06c'][i % 4])); f.rotation.x = Math.PI; f.position.set(-8.5 + i, 5.3, 1); group.add(f); }
      const l = new THREE.PointLight('#fff0d8', 13, 24, 1.1); l.position.set(0, 5.4, 2); group.add(l); lights.push(l);
      return { group, lights };
    },
  };
}

// ---------------------------------------------------------------- vehicles (front = +z, origin at the car's centre)
function wheel(g: THREE.Group, x: number, z: number, r = 0.31) { const w = cyl(r, r, 0.2, toon('#151515'), x, r, z, 14); w.rotation.z = Math.PI / 2; g.add(w); const hub = cyl(r * 0.5, r * 0.5, 0.21, toon('#bbb'), x, r, z, 10); hub.rotation.z = Math.PI / 2; g.add(hub); }
const glass = () => new THREE.MeshPhysicalMaterial({ color: '#9fc8e0', roughness: 0.05, transmission: 0.7, transparent: true, opacity: 0.35, thickness: 0.05 });
function golf(col = '#c8302a') { // boxy little 80s hatchback
  const g = new THREE.Group(); const body = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.2 });
  g.add(box(1.6, 0.55, 3.7, body, 0, 0.62, 0));
  g.add(box(1.5, 0.08, 1.9, body, 0, 1.43, -0.35)); // roof
  for (const sx of [-0.76, 0.76]) { g.add(box(0.06, 0.55, 0.08, body, sx, 1.15, 0.6)); g.add(box(0.06, 0.55, 0.12, body, sx, 1.15, -1.3)); }
  const gm = glass(); g.add(box(1.5, 0.55, 0.04, gm, 0, 1.15, 0.66, false)); g.add(box(1.5, 0.55, 0.04, gm, 0, 1.15, -1.32, false));
  for (const sx of [-0.78, 0.78]) g.add(box(0.03, 0.5, 1.9, gm, sx, 1.15, -0.35, false));
  g.add(box(1.62, 0.18, 0.1, toon('#222'), 0, 0.45, 1.86)); g.add(box(1.62, 0.18, 0.1, toon('#222'), 0, 0.45, -1.86));
  for (const sx of [-0.55, 0.55]) { g.add(box(0.32, 0.18, 0.04, glowMat('#fff4c8'), sx, 0.72, 1.86, false)); g.add(box(0.3, 0.16, 0.04, glowMat('#ff3030'), sx, 0.72, -1.86, false)); }
  const badge = label('CITI', 0.5, 0.15, null, '#ffffff'); badge.position.set(-0.5, 0.75, -1.87); badge.rotation.y = Math.PI; g.add(badge);
  // seats (driver sits on the RIGHT: South Africa)
  for (const sx of [-0.38, 0.38]) { g.add(box(0.5, 0.12, 0.5, toon('#2a2a2a'), sx, 0.5, 0.0)); g.add(box(0.5, 0.6, 0.1, toon('#2a2a2a'), sx, 0.8, -0.3)); }
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), toon('#111')); sw.position.set(0.38, 0.95, 0.42); sw.rotation.x = -0.4; g.add(sw);
  for (const [x, z] of [[-0.72, 1.15], [0.72, 1.15], [-0.72, -1.15], [0.72, -1.15]]) wheel(g, x, z, 0.29);
  g.traverse((m: any) => { if (m.isMesh && m.material !== gm) m.castShadow = true; });
  return g;
}
function merc() {
  const g = new THREE.Group(); const body = new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: 0.2, metalness: 0.6 });
  g.add(box(1.85, 0.6, 4.9, body, 0, 0.66, 0));
  g.add(box(1.7, 0.08, 2.3, body, 0, 1.47, -0.3));
  const tint = new THREE.MeshStandardMaterial({ color: '#141820', roughness: 0.1, metalness: 0.5 });
  g.add(box(1.72, 0.5, 2.3, tint, 0, 1.2, -0.3)); const ws = box(1.7, 0.6, 0.05, tint, 0, 1.18, 0.98); ws.rotation.x = -0.5; g.add(ws);
  g.add(box(1.0, 0.3, 0.06, toon('#c8c8d0'), 0, 0.68, 2.46)); // grille
  const star = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16), toon('#e0e0e8')); star.position.set(0, 0.7, 2.5); g.add(star);
  for (const sx of [-0.65, 0.65]) { g.add(box(0.35, 0.14, 0.04, glowMat('#eaf4ff'), sx, 0.78, 2.46, false)); g.add(box(0.4, 0.14, 0.04, glowMat('#ff2020'), sx, 0.8, -2.46, false)); }
  for (const [x, z] of [[-0.82, 1.5], [0.82, 1.5], [-0.82, -1.5], [0.82, -1.5]]) wheel(g, x, z, 0.34);
  g.traverse((m: any) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function heli() {
  const g = new THREE.Group(); const b = toon('#f2f2f2'), red = toon('#e62e3d');
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14), b); cab.scale.set(1, 0.9, 1.5); g.add(cab);
  g.add(box(0.25, 0.3, 3.2, b, 0, 0.2, -2.5)); g.add(box(0.06, 0.8, 0.5, red, 0, 0.6, -4.0));
  const lbl = label('NUUS 9', 1.4, 0.4, '#e62e3d', '#ffffff'); lbl.position.set(1.02, 0.1, 0); lbl.rotation.y = Math.PI / 2; g.add(lbl);
  for (const sx of [-0.7, 0.7]) g.add(box(0.06, 0.06, 2.2, toon('#333'), sx, -1.0, 0));
  const rotor = new THREE.Group(); rotor.position.y = 1.05; rotor.add(box(7, 0.04, 0.22, toon('#222'))); rotor.add(box(0.22, 0.04, 7, toon('#222'))); g.add(rotor); rotor.rotation.y = 0.6;
  const w = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 10), new THREE.MeshStandardMaterial({ color: '#1a3a5a', roughness: 0.1 })); w.scale.set(1.2, 0.7, 0.8); w.position.set(0, 0.2, 0.95); g.add(w);
  return g;
}
function tas(open?: string) { // black briefcase; open:trofee | open:geld
  const g = new THREE.Group(); const m = toon('#1a1a1a');
  if (!open) { g.add(box(0.5, 0.36, 0.12, m, 0, 0, 0)); g.add(box(0.16, 0.05, 0.03, toon('#c8a040'), 0, 0.2, 0)); return g; }
  g.add(box(0.5, 0.12, 0.36, m, 0, 0.06, 0)); const lid = box(0.5, 0.36, 0.04, m, 0, 0.3, -0.18); g.add(lid);
  if (open === 'geld') for (let i = 0; i < 8; i++) g.add(box(0.11, 0.04, 0.07, toon('#7ab07a'), -0.18 + (i % 4) * 0.12, 0.13, -0.08 + Math.floor(i / 4) * 0.16));
  else { const t = trofee(); t.scale.setScalar(0.35); t.position.y = 0.1; g.add(t); }
  return g;
}
function trofee() { // golden cup with a milk tart on top
  const g = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: '#e8b830', metalness: 0.8, roughness: 0.25 });
  g.add(cyl(0.18, 0.2, 0.08, toon('#3a2a1a'), 0, 0.04, 0, 16)); g.add(cyl(0.04, 0.06, 0.28, gold, 0, 0.22, 0, 10));
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.08, 0.28, 18), gold); cup.position.y = 0.5; g.add(cup);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), gold); h.position.set(sx * 0.22, 0.52, 0); h.rotation.z = sx * -Math.PI / 2; g.add(h); }
  g.add(cyl(0.19, 0.17, 0.05, toon('#d8a860'), 0, 0.67, 0, 18)); g.add(cyl(0.17, 0.17, 0.02, toon('#f6e8c0'), 0, 0.7, 0, 18));
  g.add(cyl(0.12, 0.12, 0.005, toon('#a8784a'), 0, 0.712, 0, 18)); // cinnamon
  return g;
}
function melktert() { const g = new THREE.Group(); g.add(cyl(0.24, 0.22, 0.06, toon('#d8a860'), 0, 0.03, 0, 18)); g.add(cyl(0.21, 0.21, 0.02, toon('#f6e8c0'), 0, 0.065, 0, 18)); g.add(cyl(0.14, 0.14, 0.004, toon('#a8784a'), 0, 0.077, 0, 18)); return g; }
function pastei() { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon('#d89a4a')); p.scale.set(1.2, 0.6, 0.9); g.add(p); g.add(box(0.28, 0.01, 0.22, toon('#f4f4f4'), 0, 0, 0, false)); return g; }

export const AF_PROPS: Record<string, (arg?: string) => THREE.Object3D> = {
  golf: (c) => golf(c || '#c8302a'), merc, heli, tas: (a) => tas(a), trofee, melktert, pastei,
};
