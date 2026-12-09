// Sets + props for The World's Worst Superhero: kitchen, supermarket, plaza, laundromat, villain lair.
import * as THREE from 'three';
import { toon, shade } from './character';
import { rng } from './util';
import { SetInfo, canvasTex, box, cyl, glowMat, skyline, ground, lamp, car, tree, neonSign } from './sets';

const R = rng(1234);
const PRODUCT_COLS = ['#e84a5f', '#2f7de1', '#ffb400', '#58c06c', '#7a5cff', '#ff7a1a', '#2ec4b6', '#f2f2f2', '#b3261e', '#ffd23a'];
function productsTex(seed: number) {
  const r = rng(seed);
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 4; row++) {
      g.fillStyle = '#8c8c8c'; g.fillRect(0, row * 64 + 58, 256, 6);
      let x = 2; while (x < 254) { const w = 10 + r() * 18, h = 26 + r() * 28; g.fillStyle = PRODUCT_COLS[Math.floor(r() * PRODUCT_COLS.length)]; g.fillRect(x, row * 64 + 58 - h, w - 2, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 2, row * 64 + 58 - h + 6, w - 6, 4); x += w; }
    }
  });
}
function shelf(group: THREE.Group, x: number, z: number, len: number, rotY: number, seed: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const tex = productsTex(seed); tex.repeat.set(len / 2.2, 1);
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const side = toon('#c8c3b6');
  g.add(box(len, 2.2, 0.9, [side, side, side, side, face, face] as any, 0, 1.1, 0));
  group.add(g);
}
function viewTex(night: boolean) {
  return canvasTex(256, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, night ? '#0b1030' : '#79b8ff'); gr.addColorStop(1, night ? '#2a2060' : '#ffe2b8'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const r = rng(3); for (let x = 0; x < 256; x += 22) { const h = 50 + r() * 110; g.fillStyle = night ? '#141a30' : '#5a6a8a'; g.fillRect(x, 256 - h, 20, h); g.fillStyle = night ? '#ffd98a' : 'rgba(255,255,255,0.4)'; for (let y = 256 - h + 6; y < 250; y += 12) for (let k = 3; k < 18; k += 7) if (r() < 0.35) g.fillRect(x + k, y, 4, 5); }
  });
}
function textBoard(text: string, w: number, h: number, bg: string, fg: string, font = 'Anton') {
  const tex = canvasTex(1024, Math.round(1024 * h / w), (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const H = Math.round(1024 * h / w); let size = H * 0.62; g.font = `bold ${size}px ${font}, Impact, sans-serif`;
    while (g.measureText(text).width > 960 && size > 10) { size -= 4; g.font = `bold ${size}px ${font}, Impact, sans-serif`; }
    g.fillText(text, 512, H * 0.54);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

export function buildHeroSets(): Record<string, (time: string) => SetInfo & { windmill?: THREE.Object3D }> {
  return {
    kitchen: (time) => {
      const night = time === 'night';
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const tiles = canvasTex(256, 256, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#e9e4da' : '#cfc8ba'; g.fillRect(x * 64, y * 64, 64, 64); } }, [14, 14]);
      ground(group, tiles, '#ffffff', 30);
      const wall = toon('#f1dcc0');
      group.add(box(16, 4.2, 0.3, wall, 0, 2.1, -2.75)); group.add(box(0.3, 4.2, 10, wall, -4.8, 2.1, 2.2)); group.add(box(16, 0.2, 10, toon('#f6f1e8'), 0, 4.2, 2.2, false));
      // backsplash tiles
      const bs = canvasTex(128, 64, (g) => { g.fillStyle = '#8fc7d8'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#e8f4f8'; g.lineWidth = 2; for (let x = 0; x <= 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } for (let y = 0; y <= 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } }, [6, 1]);
      group.add(box(7, 0.8, 0.04, new THREE.MeshStandardMaterial({ map: bs, roughness: 0.4 }), 0.6, 1.35, -2.58, false));
      // counter + cabinets
      const cab = toon('#3f6b8a'); const top = toon('#ece7de');
      group.add(box(7, 0.88, 0.62, cab, 0.6, 0.44, -2.27)); group.add(box(7.1, 0.06, 0.7, top, 0.6, 0.91, -2.25));
      for (let x = -2.6; x < 4; x += 0.75) group.add(box(0.02, 0.6, 0.02, toon('#d8d8d8'), x, 0.6, -1.95, false));
      for (const x of [-2.2, -0.8, 2.6, 3.6]) group.add(box(1.2, 0.8, 0.4, cab, x, 2.55, -2.4));
      // window above the sink
      group.add(box(1.8, 1.2, 0.05, new THREE.MeshBasicMaterial({ map: viewTex(night) }), 1.0, 2.45, -2.58, false));
      group.add(box(2.0, 0.08, 0.15, toon('#ffffff'), 1.0, 1.82, -2.5)); group.add(box(0.06, 1.2, 0.06, toon('#ffffff'), 1.0, 2.45, -2.55, false));
      group.add(box(0.7, 0.05, 0.45, toon('#b8bcc4'), 1.0, 0.93, -2.25, false)); // sink
      // stove
      group.add(box(0.9, 0.05, 0.6, toon('#1c1c1c'), 3.2, 0.95, -2.27, false));
      for (const [dx, dz] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.14], [0.2, 0.14]]) group.add(cyl(0.09, 0.09, 0.01, toon('#444'), 3.2 + dx, 0.98, -2.27 + dz, 12));
      // fridge with magnets + drawings
      group.add(box(0.95, 2.05, 0.75, toon('#e6e8ea'), -3.85, 1.03, -2.15));
      group.add(box(0.03, 0.5, 0.04, toon('#999'), -3.45, 1.4, -1.76, false));
      for (const [y, c] of [[1.75, '#ffb400'], [1.2, '#2ec4b6']] as [number, string][]) group.add(box(0.3, 0.38, 0.01, toon(c), -3.95, y, -1.77, false));
      // table + chairs
      group.add(box(1.6, 0.06, 0.9, toon('#8a5a36'), 2.6, 0.78, 0.9)); for (const [dx, dz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) group.add(box(0.06, 0.78, 0.06, toon('#6b4a2e'), 2.6 + dx, 0.39, 0.9 + dz));
      // pendant lamp
      group.add(cyl(0.01, 0.01, 1.2, toon('#333'), 2.6, 3.6, 0.9, 4)); group.add(cyl(0.12, 0.3, 0.25, toon('#2f7a3a'), 2.6, 2.95, 0.9, 12));
      const l = new THREE.PointLight(night ? '#ffc890' : '#fff4e0', night ? 10 : 7, 9, 1.3); l.position.set(1.5, 2.8, 0.4); group.add(l); lights.push(l);
      return { group, lights };
    },
    supermarket: () => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const tiles = canvasTex(256, 256, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#f2f0ea' : '#dedad0'; g.fillRect(x * 64, y * 64, 64, 64); } }, [24, 24]);
      ground(group, tiles, '#ffffff', 50);
      group.add(box(40, 4.6, 0.3, toon('#e9e2d0'), 0, 2.3, -10)); for (const x of [-11, 11]) group.add(box(0.3, 4.6, 24, toon('#e9e2d0'), x, 2.3, 0));
      group.add(box(40, 0.2, 26, toon('#f4f2ec'), 0, 4.6, 0, false));
      for (let x = -9; x <= 9; x += 3) for (const z of [-6, -2, 2]) group.add(box(1.6, 0.06, 0.25, glowMat('#fbfbf2'), x, 4.48, z, false));
      neonSign(group, 'BRIGHTWAY MARKET', '#e62e3d', 0, 3.7, -9.8, 7);
      // back aisles
      for (const z of [-8.4]) shelf(group, 0, z, 18, 0, 5);
      for (const x of [-8.8, 8.8]) shelf(group, x, -1, 12, Math.PI / 2, 9 + x);
      shelf(group, -5, -7.1, 6, 0, 11); shelf(group, 5, -7.1, 6, 0, 13);
      // checkout lanes 1..4
      for (let i = 0; i < 4; i++) {
        const lx = -4.5 + i * 3;
        group.add(box(0.7, 0.88, 2.4, toon('#2b2f3a'), lx, 0.44, -4.6)); group.add(box(0.5, 0.03, 2.3, toon('#111'), lx, 0.9, -4.6, false));
        group.add(box(0.5, 0.35, 0.4, toon('#d8d8d8'), lx, 1.06, -5.6)); group.add(box(0.35, 0.25, 0.04, glowMat('#7ad7ff'), lx, 1.38, -5.6, false));
        group.add(cyl(0.03, 0.03, 1.5, toon('#888'), lx - 0.3, 2.3, -5.4, 6));
        const sign = textBoard(String(i + 1), 0.6, 0.6, '#e62e3d', '#ffffff'); sign.position.set(lx - 0.3, 3.2, -5.4); group.add(sign);
        // candy rack
        group.add(box(0.25, 1.2, 0.8, toon(PRODUCT_COLS[i * 2]), lx + 0.45, 0.6, -6.2));
      }
      const l = new THREE.PointLight('#fffbe8', 10, 18, 1.2); l.position.set(0, 4, -1); group.add(l); lights.push(l);
      return { group, lights };
    },
    plaza: (time) => {
      const night = time === 'night' || time === 'dusk';
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const pav = canvasTex(256, 256, (g) => { g.fillStyle = '#b8b2a6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(80,70,60,0.35)'; g.lineWidth = 2; for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); for (let x = (y / 32) % 2 ? 16 : 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } }, [30, 30]);
      ground(group, pav, '#ffffff', 120);
      // bank with columns + steps
      const stone = toon('#e4dccb');
      group.add(box(16, 8, 5, stone, 0, 4, -15)); group.add(box(17, 1.4, 6, toon('#d4cbb6'), 0, 8.7, -14.6));
      for (let i = 0; i < 3; i++) group.add(box(14 - i * 0.6, 0.25, 1.2, toon('#cfc6b2'), 0, 0.125 + i * 0.25, -11.9 - i * 0.5));
      for (let x = -6; x <= 6; x += 2.4) group.add(cyl(0.35, 0.4, 6.5, toon('#f0ead8'), x, 4.0, -12.2, 12));
      const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 8.5, 2.4, 3, 1), toon('#e4dccb')); tri.rotation.z = Math.PI / 2; tri.rotation.y = Math.PI / 2; tri.scale.set(1, 1, 0.25);
      const bankSign = textBoard('BRIGHTWATER CITY BANK', 9, 0.9, '#1d2b4a', '#ffd23a'); bankSign.position.set(0, 8.7, -11.55); group.add(bankSign);
      group.add(box(2.4, 3.6, 0.1, toon('#2a1f14'), 0, 1.8, -12.5));
      skyline(group, { z: -20, x0: -50, x1: -9, minH: 14, maxH: 32, night, seed: 31 });
      skyline(group, { z: -20, x0: 9, x1: 50, minH: 14, maxH: 32, night, seed: 33 });
      skyline(group, { z: -34, x0: -60, x1: 60, minH: 24, maxH: 48, night, seed: 35 });
      // side buildings framing the plaza
      for (const sx of [-1, 1]) { const b = box(6, 18, 10, new THREE.MeshStandardMaterial({ color: sx < 0 ? '#5b6a84' : '#7a6a5e', roughness: 0.8 }), sx * 15, 9, -6); group.add(b); }
      // hero billboard
      const bb = textBoard('CAPTAIN APEX · CITY HERO #1', 9, 2.2, '#1d3fa8', '#ffffff'); bb.position.set(-11.9, 9, -5); bb.rotation.y = Math.PI / 2; group.add(bb);
      const bb2 = textBoard('CHANNEL 9 NEWS', 6, 1.4, '#e62e3d', '#ffffff'); bb2.position.set(11.9, 11, -6); bb2.rotation.y = -Math.PI / 2; group.add(bb2);
      // fountain
      const fx = -6.5, fz = -5.5;
      group.add(cyl(1.9, 2.0, 0.55, toon('#cfc6b2'), fx, 0.27, fz, 24));
      const water = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 24), new THREE.MeshStandardMaterial({ color: '#5fb6d8', roughness: 0.15, metalness: 0.1, emissive: '#123848', emissiveIntensity: 0.4 })); water.position.set(fx, 0.52, fz); group.add(water);
      group.add(cyl(0.25, 0.35, 1.6, toon('#cfc6b2'), fx, 1.1, fz, 12)); group.add(cyl(0.8, 0.5, 0.2, toon('#cfc6b2'), fx, 1.9, fz, 16));
      for (const [x, z] of [[-10, -1], [9.5, -1.5], [10, -9]]) tree(group, x, z, 1.1);
      for (const x of [-9, 8.5]) lamp(group, x, -3.5, night, lights);
      for (const x of [-3.5, 4.5]) { group.add(box(1.6, 0.08, 0.45, toon('#6b4a2e'), x, 0.45, -8.5)); for (const dx of [-0.6, 0.6]) group.add(box(0.06, 0.45, 0.4, toon('#2b2f3a'), x + dx, 0.22, -8.5)); }
      if (night) { const l = new THREE.PointLight('#ffd9a0', 18, 26, 1.2); l.position.set(0, 7, -9); group.add(l); lights.push(l); }
      return { group, lights };
    },
    laundromat: (time) => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const tiles = canvasTex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1c1c22' : '#e8e4da'; g.fillRect(x * 32, y * 32, 32, 32); } }, [16, 16]);
      ground(group, tiles, '#ffffff', 30);
      const wall = toon('#9fd8cf');
      group.add(box(16, 4.2, 0.3, wall, 0, 2.1, -2.75)); group.add(box(0.3, 4.2, 10, wall, -5.6, 2.1, 2.2)); group.add(box(16, 0.2, 10, toon('#f2f2ee'), 0, 4.2, 2.2, false));
      const glass = new THREE.MeshStandardMaterial({ color: '#28323c', roughness: 0.1, metalness: 0.3, emissive: '#0a1a22', emissiveIntensity: 0.6 });
      for (let i = 0; i < 9; i++) {
        const x = -4.8 + i * 0.85;
        for (const [y, kind] of [[0.45, 0], [1.45, 1]] as [number, number][]) {
          group.add(box(0.8, 0.95, 0.7, toon(kind ? '#d8dce0' : '#f2f2f2'), x, y, -2.25));
          const door = cyl(0.27, 0.27, 0.05, glass, x, y + 0.02, -1.88, 20); door.rotation.x = Math.PI / 2; group.add(door);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 20), toon('#9aa0a8')); rim.position.set(x, y + 0.02, -1.86); group.add(rim);
        }
      }
      neonSign(group, 'SPIN CITY LAUNDRY', '#ff4fa8', 0.2, 3.3, -2.55, 5.2);
      // folding table + baskets
      group.add(box(2.2, 0.06, 0.9, toon('#e8e2d0'), 2.8, 0.9, 0.6)); for (const [dx, dz] of [[-1, -0.38], [1, -0.38], [-1, 0.38], [1, 0.38]]) group.add(box(0.06, 0.9, 0.06, toon('#888'), 2.8 + dx, 0.45, 0.6 + dz));
      // staff door on the side wall (the secret way in)
      group.add(box(0.06, 2.1, 1.0, toon('#5a5f68'), -5.44, 1.05, 0.4)); const sd = textBoard('STAFF ONLY', 0.8, 0.22, '#ffd23a', '#111'); sd.position.set(-5.4, 1.7, 0.4); sd.rotation.y = Math.PI / 2; group.add(sd);
      for (let x = -4; x < 5; x += 2.5) group.add(box(1.6, 0.06, 0.2, glowMat('#f4fff8'), x, 4.08, 0.6, false));
      const l = new THREE.PointLight('#f0fff8', 9, 12, 1.3); l.position.set(0, 3.6, 0.8); group.add(l); lights.push(l);
      return { group, lights };
    },
    lair: () => {
      const group = new THREE.Group(); const lights: THREE.Light[] = [];
      const grate = canvasTex(128, 128, (g) => { g.fillStyle = '#23272e'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3a404a'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, [20, 20]);
      ground(group, grate, '#ffffff', 40);
      const steel = toon('#30353e');
      group.add(box(30, 9, 0.4, steel, 0, 4.5, -11)); for (const x of [-12, 12]) group.add(box(0.4, 9, 26, steel, x, 4.5, -1));
      for (let y = 1; y < 8; y += 1.6) group.add(cyl(0.12, 0.12, 30, toon(y % 3 < 1 ? '#8a5a2a' : '#4a5260'), 0, y, -10.6, 8).rotateZ(Math.PI / 2));
      // the Overload Core
      const cx = 0, cz = -6;
      group.add(cyl(1.6, 1.9, 0.6, toon('#1c2028'), cx, 0.3, cz, 20));
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 5.2, 20), new THREE.MeshBasicMaterial({ color: '#46e0ff', toneMapped: false, transparent: true, opacity: 0.9 })); inner.position.set(cx, 3.2, cz); group.add(inner);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; group.add(cyl(0.08, 0.08, 5.6, toon('#555c68'), cx + Math.cos(a) * 1.0, 3.1, cz + Math.sin(a) * 1.0, 6)); }
      const rings = new THREE.Group(); rings.position.set(cx, 0, cz); rings.rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) { const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 6, 28, Math.PI * 1.6), glowMat('#7af0ff')); r2.position.z = -(1.2 + i * 1.2); r2.rotation.z = i * 1.3; rings.add(r2); }
      group.add(rings);
      group.add(cyl(1.3, 1.0, 0.5, toon('#1c2028'), cx, 6.0, cz, 20));
      const cl = new THREE.PointLight('#46e0ff', 30, 16, 1.2); cl.position.set(cx, 3, cz + 1.5); group.add(cl); lights.push(cl);
      // cables snaking over the floor
      for (let i = 0; i < 7; i++) { const c = cyl(0.06, 0.06, 7, toon('#14161a'), cx - 3 + i, 0.06, cz + 3.4, 6); c.rotation.x = Math.PI / 2; c.rotation.z = (i - 3) * 0.18; group.add(c); }
      // control console
      group.add(box(2.4, 1.0, 0.8, toon('#262a32'), -4.2, 0.5, -3.2)); const scr = textBoard('OVERLOAD 98%', 2.2, 0.7, '#04141c', '#46e0ff'); scr.position.set(-4.2, 1.5, -3.55); group.add(scr);
      group.add(box(2.4, 0.1, 0.8, toon('#3a404a'), -4.2, 1.05, -3.0));
      // red warning lights
      for (const x of [-9, 9]) { group.add(box(0.3, 0.3, 0.2, glowMat('#ff3030'), x, 6.5, -10.7, false)); }
      return { group, lights, windmill: rings };
    },
  };
}

// ---------------------------------------------------------------- props
function sock(color = '#e23b3b') {
  const g = new THREE.Group(); const m = toon(color); const st = toon('#ffffff');
  const leg = box(0.09, 0.24, 0.05, m, 0, 0.12, 0); g.add(leg); const foot = box(0.09, 0.07, 0.16, m, 0, 0.035, 0.06); g.add(foot);
  g.add(box(0.095, 0.03, 0.055, st, 0, 0.21, 0, false)); g.add(box(0.095, 0.03, 0.055, st, 0, 0.17, 0, false));
  g.rotation.z = Math.PI / 2; const w = new THREE.Group(); g.position.y = 0.05; w.add(g); return w;
}
function sockpile() {
  const w = new THREE.Group(); const r = rng(7);
  for (let i = 0; i < 26; i++) { const s = sock(['#e23b3b', '#2f7de1', '#ffb400', '#58c06c', '#f2f2f2', '#7a5cff', '#1c1c1c', '#ff7a1a'][i % 8]); const a = r() * 6.28, d = r() * 0.45; s.position.set(Math.cos(a) * d, (0.45 - d) * 0.6 * r(), Math.sin(a) * d); s.rotation.set(r() * 3, r() * 6, r() * 3); w.add(s); }
  return w;
}
function toaster(popped = false) {
  const g = new THREE.Group(); const chrome = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 0.85, roughness: 0.2 });
  const b = box(0.3, 0.2, 0.18, chrome, 0, 0.1, 0); g.add(b);
  for (const dx of [-0.06, 0.06]) g.add(box(0.03, 0.01, 0.13, toon('#111'), dx, 0.205, 0, false));
  g.add(box(0.02, 0.05, 0.03, toon('#111'), 0.16, 0.12, 0, false));
  if (popped) for (const dx of [-0.06, 0.06]) { g.add(box(0.025, 0.12, 0.12, toon('#c98a3a'), dx, 0.25, 0)); g.add(box(0.027, 0.11, 0.11, toon('#e8c890'), dx, 0.25, 0)); }
  return g;
}
function toastPlate() {
  const g = new THREE.Group(); g.add(cyl(0.14, 0.12, 0.02, toon('#f4f4f4'), 0, 0.01, 0, 20));
  const t = box(0.12, 0.015, 0.12, toon('#d0913e'), 0, 0.03, 0); t.rotation.y = 0.3; g.add(t); return g;
}
function cart() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#b8bec6', metalness: 0.7, roughness: 0.35, wireframe: false });
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.85), new THREE.MeshStandardMaterial({ color: '#b8bec6', metalness: 0.7, roughness: 0.35, wireframe: true })); basket.position.y = 0.78; g.add(basket);
  g.add(box(0.55, 0.02, 0.85, m, 0, 0.58, 0)); g.add(box(0.55, 0.03, 0.03, toon('#e62e3d'), 0, 1.05, -0.48));
  for (const [x, z] of [[-0.22, -0.35], [0.22, -0.35], [-0.22, 0.35], [0.22, 0.35]]) { g.add(cyl(0.012, 0.012, 0.5, m, x, 0.32, z, 4)); const w = cyl(0.05, 0.05, 0.03, toon('#111'), x, 0.05, z, 10); w.rotation.z = Math.PI / 2; g.add(w); }
  return g;
}
function meteor() {
  const g = new THREE.Group(); const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: '#2a2a33', roughness: 0.9, emissive: '#ffb02a', emissiveIntensity: 0.35 })); rock.position.y = 0.18; g.add(rock);
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.02), glowMat('#ffd25a')); c.position.set(Math.cos(i) * 0.13, 0.18 + Math.sin(i * 2) * 0.08, Math.sin(i) * 0.13); c.rotation.set(i, i * 2, 0); g.add(c); }
  const l = new THREE.PointLight('#ffc040', 3, 3, 1.5); l.position.y = 0.4; g.add(l);
  return g;
}
function basket() {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.6, side: THREE.DoubleSide })); b.position.y = 0.23; g.add(b);
  g.add(cyl(0.26, 0.26, 0.02, toon('#f2f2f2'), 0, 0.01, 0, 16));
  const pile = sockpile(); pile.scale.setScalar(0.55); pile.position.y = 0.3; g.add(pile); return g;
}
function stage(text = 'HERO LEAGUE TRYOUTS') {
  const g = new THREE.Group(); g.add(box(7, 0.5, 3, toon('#2b2f3a'), 0, 0.25, 0)); g.add(box(7.1, 0.06, 3.1, toon('#e62e3d'), 0, 0.5, 0, false));
  for (const x of [-3.3, 3.3]) g.add(cyl(0.06, 0.06, 4.2, toon('#888'), x, 2.1, -1.4, 6));
  const ban = textBoard(text, 6.6, 1.1, '#1d3fa8', '#ffd23a'); ban.position.set(0, 3.6, -1.4); g.add(ban);
  return g;
}
function cablenet() {
  const g = new THREE.Group(); const r = rng(17);
  for (let i = 0; i < 16; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32 + r() * 0.18, 0.022, 5, 18), toon(i % 3 ? '#16181c' : '#ffd23a')); t.position.set((r() - 0.5) * 0.15, 0.4 + r() * 1.3, (r() - 0.5) * 0.15); t.rotation.set(r() * 3, r() * 3, r() * 3); g.add(t); }
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), glowMat('#7af0ff')); s.position.set((r() - 0.5) * 0.8, 0.5 + r() * 1.2, (r() - 0.5) * 0.8); g.add(s); }
  return g;
}
function moneybag() {
  const g = new THREE.Group(); const m = toon('#9a7a4a'); const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), m); b.scale.set(1, 1.1, 1); b.position.y = -0.12; g.add(b);
  g.add(cyl(0.05, 0.08, 0.08, m, 0, 0.05, 0, 8));
  const lbl = textBoard('$', 0.16, 0.16, '#9a7a4a', '#1c3a1c'); lbl.position.set(0, -0.1, 0.19); g.add(lbl); return g;
}
function carProp(color = '#e23b3b') { const g = new THREE.Group(); car(g, 0, 0, color); return g; }
function lever() {
  const g = new THREE.Group(); g.add(box(0.9, 1.4, 0.4, toon('#3a404a'), 0, 0.7, 0));
  const w = textBoard('MAIN POWER', 0.8, 0.18, '#ffd23a', '#111'); w.position.set(0, 1.25, 0.205); g.add(w);
  const arm = new THREE.Group(); arm.position.set(0, 0.8, 0.25); arm.rotation.x = -0.7; g.add(arm);
  arm.add(cyl(0.03, 0.03, 0.5, toon('#c0c0c0'), 0, 0.25, 0, 6)); arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon('#e62e3d')).translateY(0.5));
  return g;
}
function badge() { const g = new THREE.Group(); const b = box(0.12, 0.08, 0.01, new THREE.MeshStandardMaterial({ color: '#ffd23a', metalness: 0.8, roughness: 0.25 }), 0, 0, 0); g.add(b); return g; }
function phone() { const g = new THREE.Group(); g.add(box(0.07, 0.14, 0.01, toon('#111'), 0, 0, 0)); g.add(box(0.06, 0.12, 0.002, glowMat('#7ad7ff'), 0, 0, 0.006, false)); return g; }
function sign(text = 'SIGN') { const g = new THREE.Group(); g.add(cyl(0.03, 0.03, 1.6, toon('#666'), 0, 0.8, 0, 6)); const b = textBoard(text, 1.2, 0.5, '#f4f4f4', '#e62e3d'); b.position.y = 1.7; g.add(b); return g; }
function cone() { const g = new THREE.Group(); g.add(cyl(0.02, 0.16, 0.5, toon('#ff7a1a'), 0, 0.25, 0, 10)); g.add(cyl(0.11, 0.12, 0.06, toon('#f4f4f4'), 0, 0.22, 0, 10)); g.add(box(0.36, 0.03, 0.36, toon('#ff7a1a'), 0, 0.015, 0)); return g; }
function dome() {
  const g = new THREE.Group();
  const domeMat = new THREE.MeshBasicMaterial({ color: '#46e0ff', transparent: true, opacity: 0.16, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(2.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(2.02, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7af0ff', wireframe: true, toneMapped: false, transparent: true, opacity: 0.5 })));
  g.add(cyl(2.1, 2.1, 0.12, toon('#1c2028'), 0, 0.06, 0, 24));
  const lock = box(0.5, 0.5, 0.2, toon('#262a32'), 0, 0.8, 2.05); g.add(lock); const r = rng(5);
  for (let i = 0; i < 10; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.12 + r() * 0.1, 0.012, 4, 10), toon(['#e62e3d', '#ffd23a', '#2f7de1', '#58c06c'][i % 4])); w.position.set((r() - 0.5) * 0.4, 0.8 + (r() - 0.5) * 0.4, 2.18); w.rotation.set(r() * 3, r() * 3, 0); g.add(w); }
  const l = new THREE.PointLight('#46e0ff', 10, 8, 1.4); l.position.set(0, 2.2, 1.4); g.add(l);
  return g;
}
function cat() {
  const g = new THREE.Group(); const m = toon('#e8902a');
  const b = box(0.32, 0.16, 0.14, m, 0, 0.18, 0); g.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m); h.position.set(0.2, 0.3, 0); g.add(h);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), m); e.position.set(0.2, 0.39, s * 0.05); g.add(e); }
  for (const [x, z] of [[-0.12, -0.05], [-0.12, 0.05], [0.12, -0.05], [0.12, 0.05]]) g.add(cyl(0.02, 0.02, 0.12, m, x, 0.06, z, 5));
  const t = cyl(0.015, 0.02, 0.28, m, -0.22, 0.3, 0, 5); t.rotation.z = 0.5; g.add(t); return g;
}

export const HERO_PROPS: Record<string, (arg?: string) => THREE.Object3D> = {
  sock: (c) => sock(c), sockpile, toaster: () => toaster(false), toasterpop: () => toaster(true), toast: toastPlate, cart, meteor, basket,
  stage: (t) => stage(t), cablenet, dome, moneybag, car: (c) => carProp(c), lever, badge, phone, sign: (t) => sign(t), cone, cat,
};
export { shade };
