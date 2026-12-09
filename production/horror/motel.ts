/**
 * Room 9 sets for the horror renderer: the Lowmoor Motor Lodge at night (neon sign, a row of numbered rooms under a
 * walkway, boarded Room 9, ice machine, parked car, drained pool), the reception desk (bell, ledger, rotary phone,
 * wall clock, key board, safe, CCTV monitor) and a motel room. Plus flat "paper" close-ups (keys, ledger pages,
 * licence, folded towels, notebook). Everything is drawn here; faces always stay in shadow.
 */
import * as THREE from 'three';
import type { Shot } from './scene';

export interface Kit {
  std: (c: number | string, rough?: number, extra?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  box: (w: number, h: number, d: number, m: THREE.Material, x?: number, y?: number, z?: number) => THREE.Mesh;
  person: (seated: boolean, cloth: number, seed: number) => THREE.Group;
  glowSprite: (color: number, size: number, p: number[]) => THREE.Sprite;
  canvasTex: (c: HTMLCanvasElement, srgb?: boolean, repeat?: [number, number]) => THREE.CanvasTexture;
  mk: (w: number, h: number) => readonly [HTMLCanvasElement, CanvasRenderingContext2D];
  boardsTex: (base: string, seed: number, vertical?: boolean) => HTMLCanvasElement;
  wallpaperTex: (seed: number) => HTMLCanvasElement;
  grassTex: (seed: number) => HTMLCanvasElement;
  gravelTex: (seed: number) => HTMLCanvasElement;
  fogSprites: (scene: THREE.Scene, n: number, area: [number, number, number, number], y: [number, number], seed: number, opacity?: number, color?: number) => (t: number) => void;
  dust: (scene: THREE.Scene, n: number, size: [number, number, number], center: THREE.Vector3, seed: number, color?: number) => (t: number) => void;
  Flashlight: any;
  noise1: (x: number, seed?: number) => number;
  speckle: (g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, col: string, size?: number) => void;
}
type CamPreset = { from: number[]; to: number[]; look: number[]; look2?: number[]; fov?: number; shake?: number };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ------------------------------------------------------------------ textures
function neonTex(K: Kit, noLit: boolean) {
  const [c, g] = K.mk(1024, 512);
  g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, 1024, 512);
  const glow = (txt: string, x: number, y: number, size: number, col: string, on: boolean) => {
    g.font = `700 ${size}px Oswald, sans-serif`; g.textAlign = 'center';
    if (on) { g.shadowColor = col; g.shadowBlur = 40; g.fillStyle = col; g.fillText(txt, x, y); g.shadowBlur = 12; g.fillStyle = '#fff8f8'; g.fillText(txt, x, y); }
    else { g.shadowBlur = 0; g.fillStyle = '#2a1a1e'; g.fillText(txt, x, y); }
    g.shadowBlur = 0;
  };
  glow('LOWMOOR', 512, 150, 140, '#ff2a4a', true);
  glow('MOTOR LODGE', 512, 260, 90, '#ff2a4a', true);
  glow('NO', 330, 420, 110, '#ff3a3a', noLit);
  glow('VACANCY', 600, 420, 110, '#4affd0', true);
  return c;
}
function plateTex(K: Kit, n: number) {
  const [c, g] = K.mk(128, 128);
  g.fillStyle = '#c9b98a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3a2a12'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#1a1208'; g.font = '700 84px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70);
  return c;
}
function clockTex(K: Kit, time: string) {
  const [c, g] = K.mk(256, 256);
  g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 8, 6, 16); }
  const [hh, mm] = time.split(':').map(Number);
  const hand = (ang: number, len: number, w: number) => { g.save(); g.translate(128, 128); g.rotate(ang); g.fillRect(-w / 2, -len, w, len); g.restore(); };
  hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 60, 10); hand(mm / 60 * Math.PI * 2, 92, 6);
  g.fillStyle = '#b01010'; hand(0.62, 96, 2);
  return c;
}
function ledgerPage(K: Kit, text: string, opts: { old?: boolean; mirror?: boolean } = {}) {
  const [c, g] = K.mk(560, 680);
  g.fillStyle = opts.old ? '#cbbf9c' : '#e6dfc8'; g.fillRect(0, 0, 560, 680);
  g.strokeStyle = 'rgba(40,60,120,0.35)'; g.lineWidth = 2; for (let y = 90; y < 680; y += 44) { g.beginPath(); g.moveTo(20, y); g.lineTo(540, y); g.stroke(); }
  g.strokeStyle = 'rgba(160,30,30,0.5)'; g.beginPath(); g.moveTo(140, 0); g.lineTo(140, 680); g.stroke();
  g.fillStyle = '#333'; g.font = '600 26px Oswald, sans-serif'; g.fillText('ROOM', 40, 70); g.fillText('GUEST', 160, 70);
  const rows = ['4  J. Ruiz', '2  P. Shaw', '7  D. Okafor', '11  L. Byrne'];
  g.font = 'italic 30px Georgia, serif'; g.fillStyle = '#1d2a55';
  rows.forEach((r, i) => g.fillText(r, 40, 128 + i * 44));
  g.save(); g.font = 'italic 44px Georgia, serif'; g.fillStyle = '#0e0e18';
  if (opts.mirror) { g.translate(560, 0); g.scale(-1, 1); }
  const y = 128 + 4 * 44 + 40;
  const words = text.split('  ');
  words.forEach((wd, i) => { g.save(); if (opts.mirror && i === 1) { /* second signature mirrored */ } g.fillText(wd, opts.mirror ? 40 : 60, y + i * 70); g.restore(); });
  g.restore();
  // a wet drip under the newest line
  g.fillStyle = 'rgba(20,20,40,0.35)'; g.beginPath(); g.ellipse(300, y + words.length * 70 - 30, 60, 8, 0, 0, Math.PI * 2); g.fill();
  K.speckle(g, 560, 680, 2500, text.length * 13, '#5a4a30', 2);
  return c;
}
function paperItem(K: Kit, kind: string, shot: Shot) {
  if (kind === 'ledger') return ledgerPage(K, shot.ledger || '', { old: !!shot.old, mirror: !!shot.mirror });
  const [c, g] = K.mk(560, 680);
  const wood = () => { g.fillStyle = '#2a1c12'; g.fillRect(0, 0, 560, 680); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.1 + (i % 3) * 0.05})`; g.fillRect(0, i * 17, 560, 3); } };
  wood();
  const lamp = (x: number, y: number, r: number) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,220,160,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 560, 680); };
  if (kind === 'key9') {
    g.save(); g.translate(280, 340); g.rotate(-0.4);
    g.fillStyle = '#b58a2e'; g.beginPath(); g.arc(0, -120, 70, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a1c12'; g.beginPath(); g.arc(0, -120, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c99a3a'; g.fillRect(-14, -60, 28, 230); for (const [y, w] of [[120, 40], [150, 30], [170, 48]]) g.fillRect(14, y, w, 14);
    g.restore();
    g.save(); g.translate(330, 180); g.rotate(0.2); g.fillStyle = '#7a1414'; g.beginPath(); (g as any).roundRect(-70, -45, 140, 90, 18); g.fill();
    g.fillStyle = '#f2e6c8'; g.font = '700 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('9', 0, 4); g.restore();
    lamp(280, 300, 400);
  } else if (kind === 'cord') {
    g.strokeStyle = '#151515'; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(80, 120); for (let i = 0; i < 9; i++) g.quadraticCurveTo(120 + i * 40, 160 + (i % 2) * 60, 140 + i * 40, 200 + i * 20); g.stroke();
    g.fillStyle = '#c47a3a'; g.fillRect(470, 360, 14, 10); g.fillRect(476, 352, 10, 8);
    g.strokeStyle = '#c47a3a'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(478, 360); g.lineTo(490 + i * 4, 380 + i * 3); g.stroke(); }
    lamp(400, 330, 300);
  } else if (kind === 'license') {
    g.save(); g.translate(280, 340); g.rotate(-0.08);
    g.fillStyle = '#d9e2e8'; g.beginPath(); (g as any).roundRect(-230, -150, 460, 300, 20); g.fill();
    g.fillStyle = '#2a4a7a'; g.fillRect(-230, -150, 460, 54); g.fillStyle = '#fff'; g.font = '700 30px Oswald, sans-serif'; g.fillText("DRIVER'S LICENCE", -210, -112);
    g.fillStyle = '#6a7680'; g.fillRect(-200, -70, 140, 180); g.fillStyle = '#1a1e24'; g.beginPath(); g.ellipse(-130, -10, 44, 54, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-190, 50, 120, 60);
    g.fillStyle = '#1a2230'; g.font = '600 28px Oswald, sans-serif';
    g.fillText('KAI', -30, -40); g.fillText('DOB  ●●/●●/●●', -30, 0); g.fillStyle = '#9a1010'; g.fillText('EXP  ●●/●●/2067', -30, 40); g.fillStyle = '#1a2230'; g.fillText('CLASS B', -30, 80);
    g.restore(); lamp(280, 330, 380);
  } else if (kind === 'towel') {
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, 560, 680);
    g.fillStyle = '#efece4'; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
    const t = shot.towel || 'swan';
    if (t === 'swan') { g.beginPath(); g.ellipse(300, 430, 150, 70, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(200, 420); g.quadraticCurveTo(140, 250, 210, 200); g.lineTo(240, 215); g.quadraticCurveTo(190, 260, 240, 420); g.fill(); g.stroke(); }
    else if (t === 'boat') { g.beginPath(); g.moveTo(120, 400); g.lineTo(440, 400); g.lineTo(380, 480); g.lineTo(180, 480); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(280, 390); g.lineTo(280, 220); g.lineTo(380, 380); g.fill(); g.stroke(); }
    else { g.beginPath(); g.moveTo(170, 220); g.lineTo(390, 220); g.lineTo(420, 300); g.lineTo(380, 540); g.lineTo(180, 540); g.lineTo(140, 300); g.closePath(); g.fill(); g.stroke();
      if (t !== 'coffin') { g.fillStyle = '#d8d4ca'; g.beginPath(); g.arc(280, 300, 30, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); (g as any).roundRect(240, 330, 80, 170, 30); g.fill(); g.stroke(); }
      if (t === 'badge') { g.fillStyle = '#c9a040'; g.fillRect(250, 360, 60, 26); g.fillStyle = '#222'; g.font = '700 20px Oswald'; g.textAlign = 'center'; g.fillText('KAI', 280, 380); } }
    lamp(280, 380, 360);
  } else if (kind === 'toycar') {
    g.fillStyle = '#b01818'; g.beginPath(); (g as any).roundRect(120, 300, 320, 110, 30); g.fill(); g.beginPath(); (g as any).roundRect(190, 230, 180, 90, 30); g.fill();
    g.fillStyle = '#9ad0ff'; g.fillRect(210, 250, 60, 50); g.fillRect(290, 250, 60, 50);
    g.fillStyle = '#111'; for (const x of [180, 380]) { g.beginPath(); g.arc(x, 420, 38, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#555'; g.lineWidth = 6; g.beginPath(); g.moveTo(380, 410); g.lineTo(390, 440); g.stroke();
    lamp(280, 330, 360);
  } else if (kind === 'lostfound') {
    g.fillStyle = '#5a4630'; g.fillRect(40, 120, 480, 460); g.fillStyle = '#3a2c1e'; g.fillRect(60, 140, 440, 420);
    g.fillStyle = '#111'; g.beginPath(); (g as any).roundRect(100, 180, 110, 200, 16); g.fill(); g.strokeStyle = '#aaa'; g.lineWidth = 2; g.beginPath(); g.moveTo(110, 200); g.lineTo(190, 330); g.moveTo(150, 190); g.lineTo(120, 300); g.stroke();
    g.fillStyle = '#e8e2d2'; g.fillRect(240, 200, 220, 140); g.fillStyle = '#2a4a7a'; g.fillRect(240, 200, 220, 36); g.fillStyle = '#555'; g.fillRect(256, 250, 60, 72);
    g.fillStyle = '#d88a9a'; g.save(); g.translate(330, 450); g.rotate(-0.2); g.fillRect(-90, -60, 180, 120); g.fillStyle = '#fff'; g.font = 'italic 26px Georgia'; g.fillText('Happy 7th', -70, 0); g.restore();
    lamp(280, 340, 380);
  } else if (kind === 'jacket') {
    g.fillStyle = '#101012'; g.beginPath(); g.moveTo(150, 160); g.lineTo(410, 160); g.lineTo(470, 560); g.lineTo(90, 560); g.closePath(); g.fill();
    g.strokeStyle = '#2a2a30'; g.lineWidth = 4; g.beginPath(); g.moveTo(280, 170); g.lineTo(280, 560); g.stroke();
    g.strokeStyle = '#3a3a44'; g.beginPath(); g.moveTo(140, 400); g.lineTo(230, 400); g.stroke(); g.beginPath(); g.moveTo(330, 400); g.lineTo(420, 400); g.stroke();
    g.strokeStyle = '#7a7a84'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(150 + i * 12, 402); g.lineTo(156 + i * 12, 430 + (i % 2) * 10); g.stroke(); }
    const gr = g.createRadialGradient(280, 360, 0, 280, 360, 260); gr.addColorStop(0, 'rgba(255,140,80,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 560, 680);
    lamp(280, 300, 380);
  } else if (kind === 'notebook') {
    g.fillStyle = '#e9e4d4'; g.fillRect(40, 40, 480, 600); g.strokeStyle = 'rgba(60,80,140,0.3)'; for (let y = 100; y < 640; y += 40) { g.beginPath(); g.moveTo(40, y); g.lineTo(520, y); g.stroke(); }
    const page = shot.page || 1; g.fillStyle = '#20243a';
    const texts: Record<number, string[]> = {
      1: ['Tues. Rain. Rm 4 checked out early.', 'Wed. Quiet. Fixed ice machine sign.', 'Thurs. 3:07 bell again.', 'Didn\'t look up.'],
      2: ['3:07 again.', 'It knows my name now.', 'It\'s practising', 'my signature.'],
      3: ['If you\'re reading this', '', 'look at the clock.'],
    };
    g.font = `italic ${page === 1 ? 28 : 40}px Georgia, serif`;
    (texts[page] || []).forEach((s, i) => { g.save(); g.translate(70, 130 + i * (page === 1 ? 40 : 80)); g.rotate((page - 1) * 0.03 * (i % 2 ? 1 : -1)); g.fillText(s, 0, 0); g.restore(); });
    lamp(280, 300, 380);
  }
  K.speckle(g, 560, 680, 3000, kind.length * 31, '#000', 2);
  const v = g.createRadialGradient(280, 340, 160, 280, 340, 460); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.7)'); g.fillStyle = v; g.fillRect(0, 0, 560, 680);
  return c;
}
export function paperFor(K: Kit, shot: Shot) { return paperItem(K, shot.photo || 'ledger', shot); }

/** the CCTV monitor screen: four grey quadrants; camera 3 shows the desk, the story state decides where "Kai" is */
function drawCctv(g: CanvasRenderingContext2D, state: string, t: number, close: boolean) {
  const W = 512, H = 384; g.fillStyle = '#060806'; g.fillRect(0, 0, W, H);
  const quad = (qx: number, qy: number, qw: number, qh: number, label: string, draw: (x: number, y: number, w: number, h: number) => void) => {
    g.save(); g.beginPath(); g.rect(qx, qy, qw, qh); g.clip();
    g.fillStyle = '#5a605a'; g.fillRect(qx, qy, qw, qh); draw(qx, qy, qw, qh);
    for (let y = qy; y < qy + qh; y += 3) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(qx, y, qw, 1); }
    g.fillStyle = 'rgba(220,230,220,0.8)'; g.font = `600 ${close ? 18 : 12}px monospace`; g.fillText(label, qx + 6, qy + (close ? 22 : 14));
    g.fillText('03:07:' + String(Math.floor(t) % 60).padStart(2, '0'), qx + qw - (close ? 120 : 76), qy + (close ? 22 : 14));
    g.restore();
  };
  const fig = (x: number, y: number, s: number, wave = false) => {
    g.fillStyle = '#050605'; g.beginPath(); g.ellipse(x, y - 30 * s, 9 * s, 11 * s, 0, 0, Math.PI * 2); g.fill(); g.fillRect(x - 12 * s, y - 18 * s, 24 * s, 34 * s);
    if (wave) { g.fillRect(x + 10 * s, y - 40 * s, 6 * s, 26 * s); }
  };
  const desk = (x: number, y: number, w: number, h: number) => { g.fillStyle = '#8a908a'; g.fillRect(x, y + h * 0.62, w, h * 0.38); g.fillStyle = '#3a3e3a'; g.fillRect(x + w * 0.1, y + h * 0.15, w * 0.25, h * 0.35); };
  const row = (x: number, y: number, w: number, h: number) => { g.fillStyle = '#7a807a'; g.fillRect(x, y + h * 0.3, w, h * 0.5); for (let i = 0; i < 5; i++) { g.fillStyle = i === 3 ? '#101210' : '#9aa09a'; g.fillRect(x + 10 + i * w / 5, y + h * 0.42, w / 8, h * 0.34); } };
  if (close) {
    quad(0, 0, W, H, state === 'desk' || state === 'stand' ? 'CAM 3 DESK' : state === 'wave' ? 'CAM 4' : 'CAM 2 ROW', (x, y, w, h) => {
      if (state === 'desk' || state === 'stand') { desk(x, y, w, h); fig(x + w * 0.5, y + h * (state === 'stand' ? 0.6 : 0.72), state === 'stand' ? 1.7 : 1.4); }
      else if (state === 'walk') { row(x, y, w, h); fig(x + w * (0.25 + (t % 6) * 0.07), y + h * 0.78, 1.1); }
      else if (state === 'door') { row(x, y, w, h); fig(x + w * 0.62, y + h * 0.78, 1.1); g.fillStyle = '#000'; g.fillRect(x + 10 + 3 * w / 5, y + h * 0.42, w / 8, h * 0.34); }
      else if (state === 'turn' || state === 'wave') { row(x, y, w, h); fig(x + w * 0.62, y + h * 0.8, 1.3, state === 'wave'); }
    });
  } else {
    quad(0, 0, W / 2, H / 2, 'CAM 1 LOT', (x, y, w, h) => { g.fillStyle = '#262a26'; g.fillRect(x, y + h * 0.6, w, h * 0.4); });
    quad(W / 2, 0, W / 2, H / 2, 'CAM 2 ROW', row);
    quad(0, H / 2, W / 2, H / 2, 'CAM 3 DESK', (x, y, w, h) => { desk(x, y, w, h); fig(x + w * 0.5, y + h * 0.7, 1.3); });
    quad(W / 2, H / 2, W / 2, H / 2, 'CAM 4', (x, y, w, h) => { desk(x, y, w, h); fig(x + w * 0.5, y + h * 0.7, 1.3); });
  }
  g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, 0); if (!close) { g.lineTo(W / 2, H); g.moveTo(0, H / 2); g.lineTo(W, H / 2); } g.stroke();
}

// ------------------------------------------------------------------ sets
export function makeMotelSets(K: Kit) {
  const { std, box, person, glowSprite, canvasTex, mk } = K;

  class Motel {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {};
    neonOff: THREE.CanvasTexture; neonOn: THREE.CanvasTexture; neonMat: THREE.MeshBasicMaterial; neonLight: THREE.PointLight;
    windows: THREE.MeshStandardMaterial[] = []; sil: THREE.Mesh[] = []; curtains9!: THREE.Mesh; win9!: THREE.MeshStandardMaterial;
    car: THREE.Group; carLights: THREE.SpotLight[] = []; cart: THREE.Group; prints: THREE.Group; ice: THREE.Group; plug: THREE.Mesh;
    torch: any; fog: (t: number) => void; hemi: THREE.HemisphereLight;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0x14121a); s.fog = new THREE.FogExp2(0x1a1620, 0.032);
      this.hemi = new THREE.HemisphereLight(0x5a5a78, 0x0a0808, 0.9); s.add(this.hemi);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), std(0xffffff, 0.95, { map: canvasTex(K.gravelTex(3), true, [60, 60]) })); ground.rotation.x = -Math.PI / 2; s.add(ground);
      const wet = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), std(0x111114, 0.15, { metalness: 0.3, transparent: true, opacity: 0.55 })); wet.rotation.x = -Math.PI / 2; wet.position.set(4, 0.01, 8); s.add(wet);
      // the room row along x, doors facing +z, walkway canopy
      const wall = std(0xffffff, 0.95, { map: canvasTex(K.boardsTex('#8a7d6a', 7), true, [12, 1]) });
      s.add(box(44, 3.2, 6, wall, 6, 1.6, -3));
      s.add(box(46, 0.25, 9, std(0x2a2420, 0.9), 6, 3.3, -1.5)); // roof
      s.add(box(46, 0.12, 3.2, std(0x3a3430, 0.9), 6, 3.0, 1.4)); // canopy
      s.add(box(46, 0.12, 3.2, std(0x4a4440, 0.9), 6, 0.06, 1.4)); // walkway slab
      for (let x = -15; x <= 27; x += 3.5) s.add(box(0.14, 3, 0.14, std(0x5a5450, 0.7), x, 1.5, 2.9));
      const doorM = std(0x5a2420, 0.7);
      for (let i = 1; i <= 12; i++) {
        const x = -14 + (i - 1) * 3.4;
        s.add(box(1.0, 2.1, 0.08, doorM, x, 1.05, 0.02));
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshStandardMaterial({ map: canvasTex(plateTex(K, i)) })); plate.position.set(x, 1.75, 0.08); s.add(plate);
        const wm = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.3, emissive: 0xffc070, emissiveIntensity: 0 });
        const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), wm); w.position.set(x + 1.3, 1.5, 0.02); s.add(w); this.windows.push(wm);
        const si = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.85), new THREE.MeshBasicMaterial({ color: 0x050302, transparent: true, opacity: 0 })); si.position.set(x + 1.3, 1.45, 0.03); s.add(si); this.sil.push(si);
        if (i === 9) {
          this.win9 = wm;
          const ply = std(0xffffff, 1, { map: canvasTex(K.boardsTex('#7a6a4a', 99, false), true, [1, 1]) });
          this.curtains9 = box(0.72, 1.1, 0.04, ply, x + 0.95, 1.5, 0.06); s.add(this.curtains9);
          s.add(box(0.66, 1.1, 0.04, ply, x + 1.68, 1.5, 0.06)); // gap between the two boards
          s.add(box(1.1, 0.06, 0.06, std(0x6a6a6a, 0.4, { metalness: 0.6 }), x, 1.1, 0.08)); // padlock hasp
        }
      }
      // office at the left end with glass door, warm light
      s.add(box(6, 3.2, 6, wall, -20, 1.6, -1));
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffd8a0, emissiveIntensity: 0.6, roughness: 0.2 })); glass.position.set(-20, 1.1, 2.02); s.add(glass);
      const officeLight = new THREE.PointLight(0xffd0a0, 12, 10, 1.5); officeLight.position.set(-20, 1.6, 3); s.add(officeLight);
      // neon sign on a pole
      this.neonOff = canvasTex(neonTex(K, false)); this.neonOn = canvasTex(neonTex(K, true));
      this.neonMat = new THREE.MeshBasicMaterial({ map: this.neonOff, toneMapped: false });
      const sign = new THREE.Group(); sign.position.set(-10, 0, 12); s.add(sign);
      sign.add(box(0.25, 6, 0.25, std(0x2a2a2a, 0.5, { metalness: 0.6 }), 0, 3, 0));
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), this.neonMat); panel.position.set(0, 6.4, 0.14); sign.add(panel);
      sign.add(box(4.6, 2.4, 0.2, std(0x1a1a1e, 0.6), 0, 6.4, 0));
      this.neonLight = new THREE.PointLight(0xff2040, 30, 22, 1.3); this.neonLight.position.set(-10, 6, 13.5); s.add(this.neonLight);
      sign.add(glowSprite(0xff2a4a, 9, [0, 6.4, 0.6])); (sign.children[sign.children.length - 1] as THREE.Sprite).material.opacity = 0.35;
      // ice machine near room 6
      this.ice = new THREE.Group(); this.ice.position.set(2.6, 0, 0.6); s.add(this.ice);
      this.ice.add(box(0.9, 1.7, 0.8, std(0x8a8e90, 0.4, { metalness: 0.5 }), 0, 0.85, 0));
      const iceLabel = (() => { const [c, g] = mk(256, 96); g.fillStyle = '#1a3a7a'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#e8f0ff'; g.font = '700 64px Oswald'; g.textAlign = 'center'; g.fillText('ICE', 128, 72); return c; })();
      const il = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshBasicMaterial({ map: canvasTex(iceLabel) })); il.position.set(0, 1.4, 0.41); this.ice.add(il);
      this.ice.add(box(0.7, 0.5, 0.05, std(0x2a2e30, 0.3, { metalness: 0.6 }), 0, 0.95, 0.41));
      this.plug = box(0.06, 0.04, 0.12, std(0x111111, 0.6), 0.7, 0.03, 0.9); this.ice.add(this.plug);
      const cable = box(0.03, 0.02, 0.9, std(0x111111, 0.6), 0.55, 0.02, 0.5); cable.rotation.y = 0.4; this.ice.add(cable);
      // car in the lot
      this.car = new THREE.Group(); this.car.position.set(6, 0, 11); this.car.rotation.y = Math.PI; s.add(this.car);
      const paint = std(0x2a3a4a, 0.35, { metalness: 0.4 });
      this.car.add(box(1.8, 0.6, 4.2, paint, 0, 0.6, 0)); this.car.add(box(1.6, 0.55, 2.2, paint, 0, 1.15, -0.2));
      this.car.add(box(1.5, 0.45, 2.1, new THREE.MeshStandardMaterial({ color: 0x8a96a0, roughness: 0.1, transparent: true, opacity: 0.7 }), 0, 1.16, -0.2));
      for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16), std(0x0a0a0a, 0.8)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.34, z); this.car.add(w); }
      for (const x of [-0.6, 0.6]) {
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d8 })); hl.position.set(x, 0.66, 2.11); this.car.add(hl);
        const sp = new THREE.SpotLight(0xfff0d0, 0, 30, 0.45, 0.5, 1.2); sp.position.set(x, 0.66, 2.2); sp.target.position.set(x, 0, 12); this.car.add(sp, sp.target); this.carLights.push(sp);
      }
      // housekeeping cart outside room 9
      this.cart = new THREE.Group(); this.cart.position.set(-14 + 8 * 3.4 + 1.3, 0, 1.4); s.add(this.cart);
      this.cart.add(box(1.2, 0.08, 0.6, std(0xcfcfcf, 0.6), 0, 0.3, 0), box(1.2, 0.08, 0.6, std(0xcfcfcf, 0.6), 0, 0.9, 0));
      for (const x of [-0.58, 0.58]) this.cart.add(box(0.04, 1.0, 0.6, std(0x888888, 0.4, { metalness: 0.6 }), x, 0.6, 0));
      for (let i = 0; i < 3; i++) this.cart.add(box(0.32, 0.18, 0.4, std(0xf2f0ea, 1), -0.35 + i * 0.36, 1.03, 0));
      // drained pool in front of the row
      const pool = new THREE.Group(); pool.position.set(16, 0, 9); s.add(pool);
      pool.add(box(8.4, 0.05, 4.4, std(0x9a9a92, 0.9), 0, 0.03, 0));
      const pf = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.6), std(0x3a6a8a, 0.8)); pf.rotation.x = -Math.PI / 2; pf.position.y = 0.07; pool.add(pf);
      for (let i = 0; i < 40; i++) { const lf = new THREE.Mesh(new THREE.CircleGeometry(0.08, 5), std(0x5a3a1a, 1)); lf.rotation.x = -Math.PI / 2; lf.position.set((Math.sin(i * 7.1)) * 3.5, 0.08, Math.cos(i * 3.3) * 1.6); pool.add(lf); }
      for (const x of [-3.9, 3.9]) pool.add(box(0.1, 0.4, 3.8, std(0xd0d0c8, 0.6), x, 0.2, 0));
      pool.add(box(0.05, 1.1, 0.05, std(0xcccccc, 0.3, { metalness: 0.8 }), 3.6, 0.55, 1.6), box(0.05, 1.1, 0.05, std(0xcccccc, 0.3, { metalness: 0.8 }), 3.2, 0.55, 1.6));
      // wet footprints (shown with shot.prints)
      this.prints = new THREE.Group(); s.add(this.prints);
      const pm = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75 });
      for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), pm); f.scale.set(0.8, 1.7, 1); f.rotation.x = -Math.PI / 2; f.position.set(12 - i * 0.55 + (i % 2) * 0.18, 0.09, 9 - i * 0.55); this.prints.add(f); }
      this.prints.visible = false;
      this.torch = new K.Flashlight(0xfff0d0, 80, 9, 0.3); s.add(this.torch.group);
      this.fog = K.fogSprites(s, 22, [-30, 40, -10, 30], [0.5, 3.5], 21, 0.12, 0x9a8a9a);
      this.cams = {
        sign: { from: [-6, 1.4, 22], to: [-7.5, 1.6, 19], look: [-10, 6.2, 12], fov: 46, shake: 0.4 },
        walkway: { from: [-14, 1.6, 2.0], to: [-6, 1.6, 2.0], look: [14, 1.4, 0.8], fov: 50, shake: 0.9 },
        ice: { from: [6, 1.6, 6], to: [4.8, 1.6, 4.2], look: [2.6, 1.0, 0.6], fov: 44, shake: 0.6 },
        iceClose: { from: [3.4, 1.4, 2.6], to: [3.1, 1.35, 2.1], look: [2.6, 1.0, 0.6], fov: 40, shake: 0.5 },
        iceOpen: { from: [3.6, 0.8, 2.4], to: [3.3, 0.7, 2.0], look: [3.2, 0.05, 1.3], fov: 44, shake: 0.4 },
        lot: { from: [-0.5, 1.7, 4.2], to: [0.3, 1.7, 4.8], look: [6, 0.8, 11], fov: 44, shake: 0.4 },
        lotWalk: { from: [-2, 1.6, 4], to: [3.6, 1.55, 7.6], look: [6, 1.0, 11], fov: 48, shake: 1.4 },
        carClose: { from: [7.6, 1.5, 9.0], to: [7.4, 1.4, 9.6], look: [6, 1.0, 10.6], fov: 40, shake: 0.5 },
        cart: { from: [11, 1.6, 7], to: [12.4, 1.6, 5], look: [13.5, 1.0, 1.0], fov: 44, shake: 0.5 },
        allLit: { from: [4, 1.8, 20], to: [5, 1.8, 18], look: [6, 1.6, 0], fov: 52, shake: 0.4 },
        curtain: { from: [-1.5, 1.6, 3.4], to: [-1.0, 1.55, 2.6], look: [-0.6, 1.45, 0], fov: 38, shake: 0.6 },
        room9: { from: [16, 1.7, 8], to: [15.2, 1.65, 6.6], look: [13.5, 1.5, 0], fov: 40, shake: 0.4 },
        gap: { from: [15.6, 1.6, 5], to: [15, 1.6, 3.6], look: [14.6, 1.5, 0], fov: 40, shake: 0.6 },
        gapClose: { from: [14.8, 1.5, 1.2], to: [14.75, 1.5, 0.7], look: [14.7, 1.5, 0], fov: 36, shake: 0.5 },
        pool: { from: [24, 1.8, 15], to: [22.5, 1.8, 14], look: [16, 0, 9], fov: 46, shake: 0.4 },
        poolLook: { from: [20.5, 1.6, 12.2], to: [20, 1.55, 11.6], look: [16, 0.1, 9], fov: 48, shake: 0.8 },
        ladder: { from: [21.5, 1.0, 12.6], to: [21.0, 0.9, 12.2], look: [19.4, 0.3, 10.6], fov: 40, shake: 0.6 },
        prints: { from: [4, 1.7, 3], to: [5, 1.6, 3.6], look: [12, 0.1, 9], fov: 46, shake: 0.6 },
        drive: { from: [-6, 1.3, 30], to: [-6, 1.3, 40], look: [-6, 1.6, 10], fov: 46, shake: 1.2 },
      };
    }
    update(t: number, u: number, shot: Shot, cam: THREE.PerspectiveCamera) {
      const day = !!shot.day;
      (this.scene.fog as THREE.FogExp2).color.set(day ? 0x8a8a90 : 0x1a1620); (this.scene.background as THREE.Color).set(day ? 0x8a8a90 : 0x14121a);
      this.hemi.intensity = day ? 2.4 : 0.9;
      const buzz = 0.85 + 0.15 * K.noise1(t * 20, 4) - (K.noise1(t * 1.3, 8) > 0.86 ? 0.5 : 0);
      this.neonMat.map = shot.no ? this.neonOn : this.neonOff; this.neonMat.color.setScalar(day ? 0.5 : buzz); this.neonLight.intensity = day ? 0 : 30 * buzz;
      this.windows.forEach((w, i) => {
        const room = i + 1; let on = shot.allLit ? room !== 9 : room === 2;
        if (room === 9) on = !!shot.lit9;
        w.emissiveIntensity = on ? 1.1 : 0;
        (this.sil[i].material as THREE.MeshBasicMaterial).opacity = shot.silhouettes && room !== 9 ? 0.92 : 0;
      });
      this.curtains9.visible = !shot.open9;
      this.car.visible = !!shot.car; this.carLights.forEach((l) => (l.intensity = shot.car ? 140 : 0));
      this.cart.visible = !!shot.cart; this.prints.visible = !!shot.prints;
      this.plug.visible = true;
      if (cam && !day) {
        const from = new THREE.Vector3(0.3, -0.3, -0.25).applyMatrix4(cam.matrixWorld);
        const dir = new THREE.Vector3(K.noise1(t * 0.9, 3) * 0.2, -0.15 + K.noise1(t, 4) * 0.08, -1).normalize().transformDirection(cam.matrixWorld);
        this.torch.aim(from, from.clone().add(dir.multiplyScalar(8)), 1);
      } else this.torch.aim(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 0);
      this.fog(t);
    }
  }

  class Desk {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {};
    tube: THREE.PointLight; tubeMesh: THREE.Mesh; clockMat: THREE.MeshBasicMaterial; clockCache: Record<string, THREE.Texture> = {};
    guest: THREE.Group; guestKai: THREE.Group; safeDoor: THREE.Group; phoneLed: THREE.MeshBasicMaterial; cord: THREE.Mesh;
    monitorTex: THREE.CanvasTexture; monitorCanvas: HTMLCanvasElement; reflection: THREE.Mesh; towel: THREE.Mesh; hands: THREE.Group; prints: THREE.Group;
    win: THREE.MeshBasicMaterial; dayLight: THREE.DirectionalLight; dust: (t: number) => void; ledger: THREE.Mesh;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x080608, 0.06);
      s.add(new THREE.AmbientLight(0x30303a, 0.6));
      const wall = std(0xffffff, 0.95, { map: canvasTex(K.wallpaperTex(31), true, [3, 1]) });
      const floor = std(0xffffff, 0.9, { map: canvasTex(K.boardsTex('#4a3a2a', 61, false), true, [3, 3]) });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floor); fl.rotation.x = -Math.PI / 2; s.add(fl);
      const ce = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), std(0x2a2620, 1)); ce.rotation.x = Math.PI / 2; ce.position.y = 2.8; s.add(ce);
      [[0, 1.4, -3, 0], [-4, 1.4, 0, Math.PI / 2], [4, 1.4, 0, -Math.PI / 2], [0, 1.4, 3.5, Math.PI]].forEach(([x, y, z, r]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.8), wall); w.position.set(x, y, z); w.rotation.y = r; s.add(w); });
      // counter runs along x at z=0; clerk side z<0, guest side z>0
      const wood = std(0x5a3a22, 0.6);
      s.add(box(4.2, 1.05, 0.7, wood, 0, 0.52, 0), box(4.4, 0.06, 0.85, std(0x3a2414, 0.4), 0, 1.07, 0));
      // bell
      const bell = new THREE.Group(); bell.position.set(0.5, 1.1, 0.15); s.add(bell);
      bell.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xd4b060, 0.2, { metalness: 0.9 })));
      bell.add(box(0.2, 0.02, 0.2, std(0x222222, 0.5), 0, 0, 0)); bell.add(box(0.014, 0.04, 0.014, std(0xd4b060, 0.2, { metalness: 0.9 }), 0, 0.1, 0));
      // ledger open on the counter
      this.ledger = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: canvasTex(ledgerPage(K, 'Kai')), roughness: 0.8 }));
      this.ledger.rotation.x = -Math.PI / 2; this.ledger.position.set(-0.4, 1.105, 0.0); s.add(this.ledger);
      // rotary phone
      const ph = new THREE.Group(); ph.position.set(-1.4, 1.1, -0.05); s.add(ph);
      ph.add(box(0.26, 0.1, 0.22, std(0x0e0e0e, 0.3), 0, 0.05, 0));
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), std(0xddd6c6, 0.4)); dial.position.set(0, 0.11, 0.03); dial.rotation.x = 0.4; ph.add(dial);
      ph.add(box(0.3, 0.06, 0.07, std(0x0e0e0e, 0.3), 0, 0.14, -0.06));
      this.phoneLed = new THREE.MeshBasicMaterial({ color: 0x220000 }); const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), this.phoneLed); led.position.set(0.1, 0.11, 0.1); ph.add(led);
      this.cord = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 24, Math.PI * 3), std(0x0e0e0e, 0.4)); this.cord.position.set(0.18, 0.05, -0.05); this.cord.rotation.y = 1.2; ph.add(this.cord);
      // back wall: key board, clock, safe
      const kb = new THREE.Group(); kb.position.set(-1.6, 1.7, -2.95); s.add(kb);
      kb.add(box(1.4, 0.9, 0.04, std(0x3a2414, 0.7), 0, 0, 0));
      for (let i = 0; i < 12; i++) { const x = -0.55 + (i % 6) * 0.22, y = 0.2 - Math.floor(i / 6) * 0.4; kb.add(box(0.02, 0.02, 0.06, std(0xaaaaaa, 0.3, { metalness: 0.8 }), x, y, 0.04)); if (i !== 8) kb.add(box(0.03, 0.12, 0.01, std(0xb58a2e, 0.3, { metalness: 0.8 }), x, y - 0.08, 0.06)); }
      this.clockMat = new THREE.MeshBasicMaterial({ map: this.clockTex('3:07') });
      const clock = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), this.clockMat); clock.position.set(0.6, 2.1, -2.97); s.add(clock);
      this.safeDoor = new THREE.Group(); this.safeDoor.position.set(1.5, 0.4, -2.55); s.add(box(0.8, 0.8, 0.8, std(0x5a605a, 0.35, { metalness: 0.5 }), 1.9, 0.4, -2.55));
      const sl = new THREE.PointLight(0xffe0b0, 3, 3, 1.5); sl.position.set(1.4, 1.0, -1.6); s.add(sl);
      this.safeDoor.add(box(0.78, 0.78, 0.05, std(0x3a3e3a, 0.3, { metalness: 0.7 }), 0.39, 0, 0)); this.safeDoor.position.set(1.51, 0.4, -2.13); s.add(this.safeDoor);
      const dialS = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 20), std(0xbbbbbb, 0.3, { metalness: 0.9 })); dialS.rotation.x = Math.PI / 2; dialS.position.set(0.39, 0.1, 0.04); this.safeDoor.add(dialS);
      // window to the lot (red neon outside) on the right wall
      this.win = new THREE.MeshBasicMaterial({ color: 0x3a0a12 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), this.win); win.position.set(3.97, 1.6, -0.8); win.rotation.y = -Math.PI / 2; s.add(win);
      const red = new THREE.PointLight(0xff2040, 6, 6, 1.4); red.position.set(3.5, 1.6, -0.8); s.add(red);
      this.reflection = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.0), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })); this.reflection.position.set(3.95, 1.45, -0.5); this.reflection.rotation.y = -Math.PI / 2; s.add(this.reflection);
      // CCTV monitor on the clerk side
      [this.monitorCanvas] = mk(512, 384); this.monitorTex = canvasTex(this.monitorCanvas);
      const mon = new THREE.Group(); mon.position.set(1.5, 1.1, -0.15); mon.rotation.y = -0.5; s.add(mon);
      mon.add(box(0.5, 0.42, 0.4, std(0x2a2a26, 0.6), 0, 0.21, 0));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32), new THREE.MeshBasicMaterial({ map: this.monitorTex, toneMapped: false })); scr.position.set(0, 0.22, 0.201); mon.add(scr);
      const scrLight = new THREE.PointLight(0xb0d0b0, 1.5, 2, 1.5); scrLight.position.set(0, 0.25, 0.5); mon.add(scrLight);
      // lost & found box, drawer, towel, handprints, door prints
      s.add(box(0.5, 0.3, 0.4, std(0x7a5a3a, 0.9), -0.9, 0.15, -0.8));
      this.towel = box(0.26, 0.1, 0.18, std(0xf0ece2, 1), 0.1, 1.15, 0.1); s.add(this.towel);
      this.hands = new THREE.Group(); s.add(this.hands);
      for (const x of [-0.25, 0.25]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.17), new THREE.MeshStandardMaterial({ color: 0x1a0f08, transparent: true, opacity: 0.85, roughness: 0.2 })); h.rotation.x = -Math.PI / 2; h.position.set(x, 1.106, 0.28); this.hands.add(h); }
      this.prints = new THREE.Group(); s.add(this.prints);
      // the office door (glass) at the front, guest side
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x0a0c12, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.85 })); glass.position.set(1.8, 1.1, 3.45); glass.rotation.y = Math.PI; s.add(glass);
      for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: 0x9aa4b0, transparent: true, opacity: 0.55 })); f.scale.set(0.8, 1.6, 1); f.position.set(1.6 + (i % 2) * 0.3, 0.3 + i * 0.12, 3.44); f.rotation.y = Math.PI; this.prints.add(f); }
      // guest across the counter (face always dark), plus "me" for CCTV-free shots
      this.guest = person(false, 0x1a1a20, 91); this.guest.position.set(0.2, 0, 0.75); this.guest.rotation.y = Math.PI; s.add(this.guest);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), std(0x0a0a0c, 0.8)); hat.position.set(0, 1.9, 0); this.guest.add(hat);
      hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.13, 16), std(0x0a0a0c, 0.8))); (hat.children[0] as THREE.Mesh).position.y = 0.07;
      this.guestKai = person(true, 0x161616, 17); this.guestKai.position.set(0, 0, -0.9); s.add(this.guestKai);
      // fluorescent tube
      this.tube = new THREE.PointLight(0xdfe8ff, 9, 9, 1.3); this.tube.position.set(0, 2.6, -0.5); s.add(this.tube);
      this.tubeMesh = box(1.2, 0.04, 0.08, new THREE.MeshBasicMaterial({ color: 0xe8f0ff }), 0, 2.74, -0.5); s.add(this.tubeMesh);
      this.dayLight = new THREE.DirectionalLight(0xfff0e0, 0); this.dayLight.position.set(5, 3, -1); s.add(this.dayLight);
      this.dust = K.dust(s, 400, [6, 2.4, 6], new THREE.Vector3(0, 1.4, 0), 44);
      this.cams = {
        bell: { from: [0.9, 1.35, 0.7], to: [0.75, 1.28, 0.5], look: [0.5, 1.12, 0.15], fov: 38, shake: 0.3 },
        guest: { from: [-0.3, 1.45, -1.6], to: [-0.2, 1.45, -1.25], look: [0.2, 1.55, 0.75], fov: 44, shake: 0.4 },
        safe: { from: [0.6, 1.2, -0.6], to: [0.9, 1.0, -1.0], look: [1.8, 0.45, -2.3], fov: 44, shake: 0.4 },
        phone: { from: [-0.4, 1.6, 1.2], to: [-0.7, 1.5, 0.8], look: [-1.4, 1.1, -0.05], fov: 42, shake: 0.4 },
        phoneClose: { from: [-1.15, 1.35, 0.45], to: [-1.25, 1.3, 0.3], look: [-1.4, 1.15, -0.05], fov: 38, shake: 0.3 },
        keys: { from: [-1.2, 1.7, -1.4], to: [-1.4, 1.7, -1.9], look: [-1.6, 1.7, -2.95], fov: 44, shake: 0.4 },
        window: { from: [2.2, 1.55, -0.6], to: [2.6, 1.55, -0.7], look: [3.97, 1.55, -0.7], fov: 44, shake: 0.4 },
        wide: { from: [-3.2, 1.9, 2.8], to: [-2.8, 1.85, 2.4], look: [0.4, 1.0, -0.6], fov: 56, shake: 0.4 },
        desk: { from: [0.4, 1.5, 1.4], to: [0.2, 1.45, 1.1], look: [0, 1.15, -0.6], fov: 46, shake: 0.4 },
        monitor: { from: [0.7, 1.45, 0.6], to: [0.85, 1.42, 0.45], look: [1.5, 1.32, -0.15], fov: 40, shake: 0.3 },
        monitorClose: { from: [1.02, 1.35, 0.62], to: [1.08, 1.34, 0.52], look: [1.5, 1.32, -0.15], fov: 30, shake: 0.2 },
        counterTowel: { from: [0.3, 1.5, -0.7], to: [0.25, 1.45, -0.55], look: [0.1, 1.12, 0.1], fov: 40, shake: 0.3 },
        box: { from: [-0.4, 1.2, -0.1], to: [-0.6, 1.0, -0.3], look: [-0.9, 0.2, -0.8], fov: 42, shake: 0.3 },
        counter: { from: [0.1, 1.5, -0.9], to: [0.0, 1.45, -0.75], look: [0, 1.1, 0.3], fov: 44, shake: 0.3 },
        counterLow: { from: [-0.2, 1.25, -0.6], to: [-0.15, 1.22, -0.5], look: [0.1, 1.1, 0.4], fov: 40, shake: 0.2 },
        clock: { from: [0.2, 1.6, -0.6], to: [0.35, 1.75, -1.2], look: [0.6, 2.1, -2.97], fov: 40, shake: 0.3 },
        clockClose: { from: [0.55, 2.05, -2.0], to: [0.58, 2.07, -2.3], look: [0.6, 2.1, -2.97], fov: 34, shake: 0.2 },
        handprints: { from: [0.05, 1.6, -0.5], to: [0.05, 1.5, -0.35], look: [0, 1.1, 0.28], fov: 40, shake: 0.2 },
        door: { from: [0.5, 1.6, 1.2], to: [0.8, 1.6, 1.8], look: [1.8, 1.1, 3.45], fov: 46, shake: 0.8 },
        doorPrints: { from: [1.6, 1.0, 2.4], to: [1.7, 0.9, 2.7], look: [1.75, 0.6, 3.45], fov: 40, shake: 0.4 },
        drawer: { from: [-0.4, 1.4, -0.8], to: [-0.3, 1.3, -0.6], look: [-0.5, 0.7, -0.1], fov: 42, shake: 0.3 },
      };
    }
    clockTex(time: string) { return (this.clockCache[time] ??= canvasTex(clockTex(K, time))); }
    update(t: number, u: number, shot: Shot) {
      const day = !!shot.day;
      const fl = 0.85 + 0.15 * K.noise1(t * 30, 2) - (K.noise1(t * 1.7, 5) > 0.84 ? 0.7 : 0);
      this.tube.intensity = 9 * fl; (this.tubeMesh.material as THREE.MeshBasicMaterial).color.setScalar(fl);
      this.dayLight.intensity = day ? 3 : 0; this.win.color.set(day ? 0xc8ccd0 : 0x3a0a12);
      this.clockMat.map = this.clockTex(shot.clock || (day ? '6:02' : '3:07'));
      this.guest.visible = !!shot.guest; this.guest.position.z = shot.close ? 0.55 : 0.75;
      this.guestKai.visible = !['guest', 'phone', 'phoneClose', 'keys', 'window', 'clock', 'clockClose', 'counter', 'counterLow', 'handprints', 'counterTowel', 'monitor', 'monitorClose', 'drawer', 'box', 'bell', 'door', 'doorPrints'].includes(shot.cam || '');
      this.safeDoor.rotation.y = shot.open ? -1.6 : 0;
      this.phoneLed.color.set(shot.phoneLight ? (Math.sin(t * 12) > 0 ? 0xff2020 : 0x300000) : 0x220000);
      this.cord.visible = !shot.cut;
      (this.reflection.material as THREE.MeshBasicMaterial).opacity = shot.reflection ? 0.9 : 0;
      this.towel.visible = shot.cam === 'counterTowel';
      this.hands.visible = shot.cam === 'handprints';
      this.prints.visible = !!shot.prints;
      if (shot.cctv) { drawCctv(this.monitorCanvas.getContext('2d')!, shot.cctv, t, shot.cam === 'monitorClose'); this.monitorTex.needsUpdate = true; }
      this.dust(t);
    }
  }

  class Room {
    scene = new THREE.Scene(); cams: Record<string, CamPreset> = {}; lamp: THREE.PointLight; mirrorMat: THREE.MeshBasicMaterial; mirrorTex: Record<string, THREE.Texture> = {}; torch: any;
    constructor() {
      const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x0a0806, 0.08);
      s.add(new THREE.AmbientLight(0x2a2a34, 0.4));
      const wall = std(0xffffff, 0.95, { map: canvasTex(K.wallpaperTex(77), true, [3, 1]) });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), std(0x3a2e24, 1)); fl.rotation.x = -Math.PI / 2; s.add(fl);
      [[0, 1.4, -2.5, 0], [-2.5, 1.4, 0, Math.PI / 2], [2.5, 1.4, 0, -Math.PI / 2], [0, 1.4, 2.5, Math.PI]].forEach(([x, y, z, r]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.8), wall); w.position.set(x, y, z); w.rotation.y = r; s.add(w); });
      s.add(box(1.6, 0.5, 2.1, std(0x6a2a2a, 0.9), -0.8, 0.25, -1.3), box(1.6, 0.9, 0.1, std(0x3a2414, 0.7), -0.8, 0.7, -2.4));
      s.add(box(0.6, 0.12, 0.35, std(0xe8e2d4, 1), -1.15, 0.56, -2.1), box(0.6, 0.12, 0.35, std(0xe8e2d4, 1), -0.45, 0.56, -2.1));
      s.add(box(0.5, 0.6, 0.45, std(0x3a2414, 0.7), 0.4, 0.3, -2.1));
      s.add(box(0.26, 0.1, 0.22, std(0x0e0e0e, 0.3), 0.4, 0.65, -2.1));
      const cal = (() => { const [c, g] = mk(256, 320); g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#8a1010'; g.font = '700 40px Oswald'; g.textAlign = 'center'; g.fillText('DECEMBER', 128, 60); g.fillText('1987', 128, 110); g.fillStyle = '#333'; for (let i = 0; i < 31; i++) g.fillRect(20 + (i % 7) * 32, 140 + Math.floor(i / 7) * 34, 24, 24); return c; })();
      const calM = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.56), new THREE.MeshStandardMaterial({ map: canvasTex(cal) })); calM.position.set(1.2, 1.7, -2.48); s.add(calM);
      // mirror on the right wall, facing the window on the left (+ painted "reflection")
      this.mirrorMat = new THREE.MeshBasicMaterial({ map: this.mirror(false), toneMapped: true });
      const mir = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), this.mirrorMat); mir.position.set(2.43, 1.5, 0); mir.rotation.y = -Math.PI / 2; s.add(mir);
      s.add(box(0.04, 1.5, 1.1, std(0x5a4a2a, 0.5), 2.48, 1.5, 0));
      this.lamp = new THREE.PointLight(0xffc080, 6, 6, 1.5); this.lamp.position.set(0.4, 1.2, -2.0); s.add(this.lamp);
      s.add(glowSprite(0xffc080, 0.8, [0.4, 1.0, -2.05]));
      this.torch = new K.Flashlight(0xfff0d0, 60, 6, 0.34); s.add(this.torch.group);
      this.cams = {
        bed: { from: [1.8, 1.6, 1.8], to: [1.4, 1.5, 1.2], look: [-0.8, 0.5, -1.3], fov: 48, shake: 0.4 },
        dark: { from: [1.9, 1.6, 2.2], to: [1.3, 1.6, 1.5], look: [-0.8, 0.6, -1.5], fov: 52, shake: 0.8 },
        room9: { from: [-2.2, 1.5, 1.6], to: [-2.0, 1.5, 1.2], look: [0.8, 1.3, -2.0], fov: 52, shake: 0.4 },
        mirror: { from: [-1.6, 1.5, 0.15], to: [-1.0, 1.5, 0.1], look: [2.47, 1.5, 0], fov: 38, shake: 0.3 },
      };
    }
    mirror(key: boolean) {
      const k = key ? 'k' : 'f';
      return (this.mirrorTex[k] ??= (() => {
        const [c, g] = mk(400, 560); const gr = g.createLinearGradient(0, 0, 0, 560); gr.addColorStop(0, '#1c1e22'); gr.addColorStop(1, '#0c0d10'); g.fillStyle = gr; g.fillRect(0, 0, 400, 560);
        g.fillStyle = '#060608'; g.beginPath(); g.ellipse(200, 210, 70, 88, 0, 0, Math.PI * 2); g.fill(); g.fillRect(100, 290, 200, 270);
        g.fillStyle = 'rgba(255,230,190,0.08)'; g.beginPath(); g.ellipse(170, 190, 20, 30, 0, 0, Math.PI * 2); g.fill();
        if (key) { g.fillStyle = '#c99a3a'; g.save(); g.translate(300, 380); g.rotate(-0.5); g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); g.fillRect(-4, 14, 8, 60); g.restore(); }
        else { const lg = g.createRadialGradient(300, 380, 0, 300, 380, 120); lg.addColorStop(0, 'rgba(255,245,220,0.9)'); lg.addColorStop(1, 'rgba(255,245,220,0)'); g.fillStyle = lg; g.fillRect(180, 260, 240, 240); }
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(40, 0, 30, 560);
        return canvasTex(c);
      })());
    }
    update(t: number, u: number, shot: Shot, cam: THREE.PerspectiveCamera) {
      const dark = shot.cam === 'dark' || shot.cam === 'room9' || shot.cam === 'mirror';
      this.lamp.intensity = dark ? 0 : 6 * (0.9 + 0.1 * K.noise1(t * 6, 3));
      this.mirrorMat.map = this.mirror(!!shot.reflectionKey); this.mirrorMat.needsUpdate = true;
      if (cam && dark) {
        const from = new THREE.Vector3(0.25, -0.3, -0.2).applyMatrix4(cam.matrixWorld);
        const dir = new THREE.Vector3(K.noise1(t * 0.8, 3) * 0.2, -0.05, -1).normalize().transformDirection(cam.matrixWorld);
        this.torch.aim(from, from.clone().add(dir.multiplyScalar(5)), 1);
      } else this.torch.aim(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 0);
    }
  }
  return { motel: new Motel(), desk: new Desk(), room: new Room() };
}
export const _clamp = clamp;
