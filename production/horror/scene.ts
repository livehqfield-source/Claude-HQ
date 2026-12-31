/**
 * Midnight Archives horror renderer (1080x1920 Shorts), deterministic frame by frame:
 * window.__frame(t) draws the moment t seconds into the video and returns a JPEG/PNG data URL.
 * Everything is generated here: three.js night sets (farmhouse exterior in fog, kitchen, corridor,
 * barn darkroom, bedroom, photo wall), procedural "photographs" painted on canvas, flashlight cones,
 * film grain, flicker and burned-in captions. Faces are always kept in shadow.
 */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { makeMotelSets, paperFor as motelPaper } from './motel';
import { makeCooperSets, cooperPaper } from './cooper';
const paperFor = (K: any, shot: Shot) => (String(shot.photo || '').startsWith('c_') ? cooperPaper(K, shot.photo, shot) : motelPaper(K, shot));

const W = 1080, H = 1920;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/** smooth 1D value noise, deterministic */
function noise1(x: number, seed = 0) {
  const h = (n: number) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

// ------------------------------------------------------------------ spec types
export interface Shot {
  set: 'exterior' | 'kitchen' | 'corridor' | 'darkroom' | 'photo' | 'phone' | 'bedroom' | 'wall' | 'black';
  cam?: string; // camera preset name within the set
  [k: string]: any;
}
export interface Seg { t0: number; t1: number; shot: Shot; words: { w: string; t0: number; t1: number }[]; hot?: string[]; flash?: number[]; shake?: number[] }
export interface Plan { part: number; total: number; segs: Seg[]; endcard: { t0: number; text: string; sub: string }; series: string; final?: boolean; voiceEnd: number }

// ------------------------------------------------------------------ canvas textures
function canvasTex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}
function mk(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }
function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, col: string, size = 2) {
  const r = rng(seed); g.fillStyle = col;
  for (let i = 0; i < n; i++) { const s = r() * size + 0.5; g.globalAlpha = r() * 0.5; g.fillRect(r() * w, r() * h, s, s); }
  g.globalAlpha = 1;
}
function boardsTex(base: string, seed: number, vertical = true) {
  const [c, g] = mk(512, 512); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x = (i * 512) / n; const shade = 0.75 + r() * 0.35;
    g.fillStyle = `rgba(0,0,0,${0.35 - shade * 0.25})`;
    if (vertical) g.fillRect(x, 0, 512 / n, 512); else g.fillRect(0, x, 512, 512 / n);
    g.fillStyle = 'rgba(0,0,0,0.6)';
    if (vertical) g.fillRect(x, 0, 3, 512); else g.fillRect(0, x, 512, 3);
    for (let k = 0; k < 30; k++) { // grain streaks
      g.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; g.lineWidth = 1;
      g.beginPath();
      if (vertical) { const xx = x + r() * 512 / n; g.moveTo(xx, 0); g.lineTo(xx + r() * 4 - 2, 512); }
      else { const yy = x + r() * 512 / n; g.moveTo(0, yy); g.lineTo(512, yy + r() * 4 - 2); }
      g.stroke();
    }
  }
  // water stains / grime
  for (let k = 0; k < 14; k++) {
    const gx = r() * 512, gy = r() * 512, rad = 20 + r() * 90;
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, rad);
    gr.addColorStop(0, 'rgba(10,8,5,0.35)'); gr.addColorStop(1, 'rgba(10,8,5,0)');
    g.fillStyle = gr; g.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }
  speckle(g, 512, 512, 3000, seed + 1, '#000');
  return c;
}
function wallpaperTex(seed: number) {
  const [c, g] = mk(512, 512); const r = rng(seed);
  g.fillStyle = '#5a4a36'; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(30,22,14,0.35)'; g.fillRect(x, 0, 24, 512); }
  g.fillStyle = 'rgba(120,100,70,0.25)';
  for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) { // small flowers
    g.beginPath(); g.arc(x + 44, y + 32 + ((x / 64) % 2) * 20, 7, 0, Math.PI * 2); g.fill();
  }
  for (let k = 0; k < 10; k++) { // damp stains drip down
    const gx = r() * 512, len = 120 + r() * 380, wdt = 20 + r() * 60;
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, 'rgba(20,14,6,0.5)'); gr.addColorStop(1, 'rgba(20,14,6,0)');
    g.fillStyle = gr; g.fillRect(gx, 0, wdt, len);
  }
  speckle(g, 512, 512, 4000, seed + 2, '#000', 3);
  return c;
}
function grassTex(seed: number) {
  const [c, g] = mk(512, 512); const r = rng(seed);
  g.fillStyle = '#1b1f14'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    g.strokeStyle = `rgba(${40 + r() * 40},${45 + r() * 40},${25 + r() * 20},${0.3 + r() * 0.4})`;
    const x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 4 - r() * 8); g.stroke();
  }
  return c;
}
function gravelTex(seed: number) {
  const [c, g] = mk(256, 256); const r = rng(seed);
  g.fillStyle = '#3a3630'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { const v = 40 + r() * 70; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; const s = 1 + r() * 3; g.fillRect(r() * 256, r() * 256, s, s); }
  return c;
}
function signTex(name: string) {
  const [c, g] = mk(256, 96);
  g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 88);
  g.fillStyle = '#7a1d1d'; g.font = 'italic 700 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 128, 52);
  speckle(g, 256, 96, 600, name.length * 7, '#3a2a1a');
  return c;
}
function chalkTex(lines: string[]) {
  const [c, g] = mk(1024, 640);
  g.fillStyle = '#1d2420'; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + (i % 3) * 0.01})`; g.fillRect(Math.random() * 1024, Math.random() * 640, 200, 40); }
  g.fillStyle = 'rgba(235,235,225,0.88)'; g.font = '600 46px "Comic Sans MS", Oswald, sans-serif';
  lines.forEach((l, i) => g.fillText(l, 50, 90 + i * 74));
  return c;
}

// ------------------------------------------------------------------ painted photographs
/** Paint one of the story's photographs. Faces are always dark — only shapes and rim light. */
function paintPhoto(kind: string, seed: number, w = 640, h = 640) {
  const [c, g] = mk(w, h); const r = rng(seed);
  const figure = (x: number, y: number, s: number, col: string, rim = 'rgba(255,190,120,0.35)', seated = true) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = col;
    // shoulders / torso
    g.beginPath(); g.moveTo(-46, 120); g.quadraticCurveTo(-50, 20, -26, 6); g.lineTo(26, 6); g.quadraticCurveTo(50, 20, 46, 120); g.closePath(); g.fill();
    // neck + head
    g.fillRect(-9, -14, 18, 24);
    g.beginPath(); g.ellipse(0, -40, 24, 30, 0, 0, Math.PI * 2); g.fill();
    // rim light on one side
    g.strokeStyle = rim; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -40, 24, 30, 0, -1.2, 0.3); g.stroke();
    g.beginPath(); g.moveTo(28, 8); g.quadraticCurveTo(48, 22, 46, 100); g.stroke();
    if (!seated) { g.fillStyle = col; g.fillRect(-30, 118, 22, 110); g.fillRect(8, 118, 22, 110); }
    g.restore();
  };
  const lamp = (x: number, y: number, rad: number, col: string) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  };
  if (kind === 'table' || kind === 'table_old' || kind === 'theo' || kind === 'table_dev') {
    g.fillStyle = '#2b1d12'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 40) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 14, h * 0.62); }
    g.fillStyle = '#120c08'; g.fillRect(w * 0.06, h * 0.1, w * 0.2, h * 0.26); // dark window
    lamp(w * 0.5, h * 0.18, w * 0.75, 'rgba(255,190,110,0.55)');
    g.fillStyle = '#1a120c'; g.fillRect(0, h * 0.62, w, h * 0.38); // floor
    const people = kind === 'theo' ? [[0.5, 0.5, 1.5]] : [[0.2, 0.52, 0.95], [0.4, 0.47, 0.85], [0.6, 0.47, 0.85], [0.8, 0.52, 0.95]];
    people.forEach(([px, py, s], i) => figure(w * px, h * py, s * (w / 640), ['#14100d', '#17110e', '#120f0d', '#18120f'][i % 4]));
    // table
    g.fillStyle = '#3d2817'; g.beginPath(); g.ellipse(w * 0.5, h * 0.72, w * 0.46, h * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a0e'; g.fillRect(w * 0.08, h * 0.72, w * 0.84, h * 0.1);
    const plates = kind === 'theo' ? [0.5] : [0.22, 0.4, 0.6, 0.78];
    plates.forEach((px) => { g.fillStyle = '#cfc6b4'; g.beginPath(); g.ellipse(w * px, h * 0.71, w * 0.06, h * 0.018, 0, 0, Math.PI * 2); g.fill(); });
    if (kind === 'theo') { // the cast + a hand pressed against the inside of the photo
      g.fillStyle = '#d8d2c6'; g.fillRect(w * 0.36, h * 0.6, w * 0.08, h * 0.05);
      g.save(); g.translate(w * 0.6, h * 0.4); g.rotate(-0.1); g.scale(w / 900, w / 900);
      const skin = g.createRadialGradient(0, 30, 10, 0, 30, 120); skin.addColorStop(0, 'rgba(230,196,170,0.95)'); skin.addColorStop(1, 'rgba(150,110,90,0.9)');
      g.fillStyle = skin; g.beginPath(); g.moveTo(-60, 120); g.quadraticCurveTo(-75, 20, -55, -10); g.lineTo(55, -15); g.quadraticCurveTo(80, 30, 60, 120); g.closePath(); g.fill();
      const fingers: number[][] = [[-48, -10, 13, 70, -0.12], [-18, -14, 14, 88, -0.04], [14, -16, 14, 92, 0.03], [44, -12, 12, 74, 0.12]];
      for (const [fx, fy, fw, fh, a] of fingers) { g.save(); g.translate(fx, fy); g.rotate(a); g.beginPath(); (g as any).roundRect(-fw, -fh, fw * 2, fh + 10, fw); g.fill(); g.fillStyle = 'rgba(255,240,230,0.35)'; g.beginPath(); g.ellipse(0, -fh + 12, fw * 0.6, 8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = skin; g.restore(); }
      g.save(); g.translate(64, 60); g.rotate(-0.9); g.beginPath(); (g as any).roundRect(-12, -60, 24, 70, 12); g.fill(); g.restore();
      g.strokeStyle = 'rgba(90,50,40,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, 40); g.quadraticCurveTo(0, 20, 40, 50); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.ellipse(-10, 40, 40, 50, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  } else if (kind === 'bed') {
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
    lamp(w * 0.85, h * 0.25, w * 0.5, 'rgba(120,140,170,0.25)');
    g.fillStyle = '#1b2230'; g.fillRect(w * 0.1, h * 0.55, w * 0.8, h * 0.2); // bed
    g.fillStyle = '#26304a'; g.beginPath(); g.ellipse(w * 0.5, h * 0.55, w * 0.33, h * 0.07, 0, 0, Math.PI * 2); g.fill(); // sleeper
    g.fillStyle = '#0a0d12'; g.beginPath(); g.ellipse(w * 0.2, h * 0.53, w * 0.06, h * 0.05, 0, 0, Math.PI * 2); g.fill(); // head
    g.fillStyle = '#05070a'; g.fillRect(w * 0.7, h * 0.1, w * 0.2, h * 0.5); // door
    g.fillStyle = 'rgba(255,220,160,0.35)'; g.fillRect(w * 0.69, h * 0.1, w * 0.012, h * 0.5); // open crack of light
  } else if (kind === 'road') {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#c9c2ae'); sky.addColorStop(1, '#8c8470');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6d6a56'; g.fillRect(0, h * 0.55, w, h * 0.45);
    g.fillStyle = '#9d9583'; g.beginPath(); g.moveTo(w * 0.46, h * 0.55); g.lineTo(w * 0.54, h * 0.55); g.lineTo(w * 0.85, h); g.lineTo(w * 0.15, h); g.fill();
    [[0.3, 0.6], [0.42, 0.58], [0.58, 0.58], [0.7, 0.6]].forEach(([px, py], i) => figure(w * px, h * py, 0.55 * (w / 640), ['#3c3a34', '#47413a', '#3a3a3c', '#4a3f38'][i], 'rgba(255,255,240,0.3)', false));
    g.fillStyle = 'rgba(255,250,230,0.25)'; g.fillRect(0, 0, w, h); // washed-out, old
  } else if (kind === 'porch') {
    g.fillStyle = '#0e1012'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2a27'; g.fillRect(w * 0.05, h * 0.2, w * 0.9, h * 0.6);
    g.fillStyle = '#0b0b0b'; g.fillRect(w * 0.42, h * 0.32, w * 0.16, h * 0.42);
    [[0.25, 0.55], [0.4, 0.57], [0.6, 0.57], [0.75, 0.55]].forEach(([px, py], i) => figure(w * px, h * py, 0.7 * (w / 640), '#121212', 'rgba(255,255,255,0.4)', false));
  }
  // vintage: grain, faded edges
  speckle(g, w, h, Math.round(w * h / 60), seed + 9, '#000', 2);
  speckle(g, w, h, Math.round(w * h / 200), seed + 10, '#fff', 1.5);
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}
/** a Polaroid: white border, image area, optional handwritten caption / orange date stamp */
function polaroid(kind: string, seed: number, caption = '', stamp = '') {
  const [c, g] = mk(560, 680);
  g.fillStyle = '#e7e1d2'; g.fillRect(0, 0, 560, 680);
  speckle(g, 560, 680, 2500, seed, '#7a7060', 2);
  g.drawImage(paintPhoto(kind, seed, 500, 500), 30, 30);
  if (stamp) { g.font = '700 30px "Courier New", monospace'; g.fillStyle = 'rgba(255,140,40,0.92)'; g.textAlign = 'right'; g.fillText(stamp, 510, 505); }
  if (caption) { g.font = 'italic 40px "Segoe Script", "Comic Sans MS", cursive'; g.fillStyle = '#2a2a3a'; g.textAlign = 'center'; g.fillText(caption, 280, 605); }
  return c;
}

// ------------------------------------------------------------------ shared 3D bits
const coneVS = `varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*mv; }`;
const coneFS = `uniform vec3 color; uniform float strength; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float along = pow(vY, 1.7);
gl_FragColor = vec4(color * strength * edge * along, 1.0); }`;
/** volumetric-looking flashlight: a real spotlight + an additive soft cone mesh */
class Flashlight {
  group = new THREE.Group();
  light: THREE.SpotLight;
  cone: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  constructor(public color = 0xfff1d6, public power = 160, length = 9, angle = 0.36) {
    this.light = new THREE.SpotLight(color, power, 40, angle, 0.55, 1.6);
    this.group.add(this.light, this.light.target);
    const r = Math.tan(angle) * length;
    const geo = new THREE.CylinderGeometry(0.04, r, length, 32, 1, true);
    geo.translate(0, -length / 2, 0); geo.rotateX(-Math.PI / 2); // tip at origin, opening along +z (lookAt aims +z)
    this.mat = new THREE.ShaderMaterial({ vertexShader: coneVS, fragmentShader: coneFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(color) }, strength: { value: 0.07 } } });
    this.cone = new THREE.Mesh(geo, this.mat);
    this.group.add(this.cone);
  }
  aim(from: THREE.Vector3, to: THREE.Vector3, k = 1) {
    this.group.position.copy(from);
    this.light.position.set(0, 0, 0);
    this.light.target.position.copy(to).sub(from);
    this.cone.lookAt(to);
    this.light.intensity = this.power * k;
    this.mat.uniforms.strength.value = 0.07 * k;
    this.group.visible = k > 0.01;
  }
}
function std(color: number | string, rough = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
}
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b;
}
/** a person shape: dark clothes, head always in shadow (unlit near-black skin) */
function person(seated: boolean, cloth: number, seed: number) {
  const g = new THREE.Group(); const r = rng(seed);
  const clothM = std(cloth, 1);
  const dark = std(0x07060a, 1);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 14), clothM);
  torso.scale.set(1.05, 1, 0.7); torso.position.y = seated ? 0.85 : 1.25; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), dark); head.scale.set(0.92, 1.12, 1);
  head.position.y = torso.position.y + 0.5; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16, 0, Math.PI * 2, 0, Math.PI * (0.5 + r() * 0.2)), std(0x050403, 1));
  hair.position.copy(head.position).add(new THREE.Vector3(0, 0.02, -0.01)); hair.rotation.x = -0.4; g.add(hair);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 4, 8), clothM);
    arm.position.set(s * 0.26, torso.position.y - 0.02, seated ? 0.12 : 0); arm.rotation.x = seated ? -0.9 : 0.05; g.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, seated ? 0.36 : 0.62, 4, 8), std(0x0c0c10, 1));
    if (seated) { leg.position.set(s * 0.11, 0.48, 0.18); leg.rotation.x = Math.PI / 2; const low = leg.clone(); low.position.set(s * 0.11, 0.24, 0.4); low.rotation.x = 0; g.add(low); }
    else leg.position.set(s * 0.11, 0.5, 0);
    g.add(leg);
  }
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}
function chair(m: THREE.Material) {
  const g = new THREE.Group();
  g.add(box(0.46, 0.05, 0.46, m, 0, 0.46, 0));
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(box(0.04, 0.46, 0.04, m, x, 0.23, z));
  g.add(box(0.46, 0.5, 0.04, m, 0, 0.73, -0.21));
  return g;
}
/** an old instant camera */
function instantCamera() {
  const g = new THREE.Group();
  g.add(box(0.16, 0.12, 0.13, std(0x1a1a1a, 0.6)));
  g.add(box(0.162, 0.03, 0.132, std(0xd8d2c2, 0.7), 0, 0.045, 0));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.04, 24), std(0x050505, 0.2, { metalness: 0.5 })); lens.rotation.x = Math.PI / 2; lens.position.z = 0.08; g.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.05, metalness: 0.9 })); glass.position.z = 0.101; g.add(glass);
  const flashWin = box(0.05, 0.022, 0.005, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.1 }), 0.045, 0.03, 0.067); g.add(flashWin);
  (g as any).flashWin = flashWin;
  return g;
}
/** soft additive glow (windows, doorway, red cracks) */
function glowSprite(color: number, size: number, p: number[]) {
  const [c, g] = mk(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c, false), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.scale.set(size, size, 1); sp.position.fromArray(p); return sp;
}
/** drifting fog sheets (billboards) to make the fog move */
function fogSprites(scene: THREE.Scene, n: number, area: [number, number, number, number], y: [number, number], seed: number, opacity = 0.16, color = 0x9aa6b0) {
  const [c, g] = mk(256, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = canvasTex(c, false); const r = rng(seed); const list: { s: THREE.Sprite; base: THREE.Vector3; sp: number }[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: opacity * (0.5 + r()), depthWrite: false, fog: true });
    const s = new THREE.Sprite(m); const sc = 6 + r() * 10; s.scale.set(sc * 1.8, sc, 1);
    const base = new THREE.Vector3(lerp(area[0], area[1], r()), lerp(y[0], y[1], r()), lerp(area[2], area[3], r()));
    s.position.copy(base); scene.add(s); list.push({ s, base, sp: 0.2 + r() * 0.5 });
  }
  return (t: number) => list.forEach((f, i) => { f.s.position.x = f.base.x + Math.sin(t * 0.1 * f.sp + i) * 3 + t * f.sp * 0.4; });
}
/** floating dust motes, visible where light hits them */
function dust(scene: THREE.Scene, n: number, size: [number, number, number], center: THREE.Vector3, seed: number, color = 0xffe7c4) {
  const r = rng(seed); const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = center.x + (r() - 0.5) * size[0]; pos[i * 3 + 1] = center.y + (r() - 0.5) * size[1]; pos[i * 3 + 2] = center.z + (r() - 0.5) * size[2]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const [c, g] = mk(32, 32); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ size: 0.01, map: canvasTex(c, false), color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(geo, m); scene.add(p);
  return (t: number) => { p.position.y = Math.sin(t * 0.3) * 0.05; p.position.x = t * 0.01; p.rotation.y = t * 0.004; };
}

// ------------------------------------------------------------------ sets
interface CamPreset { from: number[]; to: number[]; look: number[]; look2?: number[]; fov?: number; shake?: number }
abstract class SetBase {
  scene = new THREE.Scene();
  cams: Record<string, CamPreset> = {};
  abstract update(t: number, u: number, shot: Shot, seg: Seg): void;
}

class Exterior extends SetBase {
  kitchenWin!: THREE.MeshStandardMaterial; atticWin!: THREE.MeshStandardMaterial; door!: THREE.Group; doorLight!: THREE.PointLight;
  kitchenLight!: THREE.PointLight; barnGlow!: THREE.MeshBasicMaterial; barnRed!: THREE.PointLight; barnDoors!: THREE.Group[];
  lights: Flashlight[] = []; fog!: (t: number) => void; atticFigure!: THREE.Mesh; glows: THREE.Sprite[] = []; doorGlow!: THREE.Sprite; redGlow!: THREE.Sprite;
  constructor() {
    super();
    const s = this.scene;
    s.background = new THREE.Color(0x1a2128);
    s.fog = new THREE.FogExp2(0x1a2128, 0.04);
    s.add(new THREE.HemisphereLight(0x6a7c94, 0x0a0a08, 1.1));
    const moon = new THREE.DirectionalLight(0x8fa3c0, 0.9); moon.position.set(-10, 20, 8); s.add(moon);
    const grass = canvasTex(grassTex(3), true, [40, 40]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std(0xffffff, 1, { map: grass })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);
    const gravel = canvasTex(gravelTex(5), true, [2, 30]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 80), std(0xffffff, 1, { map: gravel })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 44); s.add(road);
    // ---- farmhouse (front faces +z, porch at z≈4.9)
    const siding = canvasTex(boardsTex('#7d776c', 11), true, [3, 1.2]);
    const sideM = std(0xb8b2a6, 0.95, { map: siding });
    const house = new THREE.Group(); s.add(house);
    const body = box(10, 6, 8, sideM, 0, 3, 0); body.castShadow = body.receiveShadow = true; house.add(body);
    const roofM = std(0x1f1c1a, 0.9);
    const roofShape = new THREE.Shape(); roofShape.moveTo(-5.6, 0); roofShape.lineTo(0, 3.4); roofShape.lineTo(5.6, 0); roofShape.lineTo(-5.6, 0);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 8.8, bevelEnabled: false }), roofM); roof.position.set(0, 6, -4.4); house.add(roof);
    const gable = new THREE.Shape(); gable.moveTo(-5, 0); gable.lineTo(0, 3); gable.lineTo(5, 0); gable.lineTo(-5, 0);
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), sideM); gm.position.set(0, 6, 4.01); house.add(gm);
    const chim = box(0.8, 3, 0.8, std(0x3a2a24, 1), 3, 8, -1); house.add(chim);
    // windows: dark glass with frames; kitchen (ground left) can light up; attic in the gable
    const winFrame = std(0xcfc8b8, 0.9);
    const mkWin = (x: number, y: number, w: number, h: number) => {
      const m = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.25, metalness: 0.2, emissive: 0xffb45e, emissiveIntensity: 0 });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pane.position.set(x, y, 4.02); house.add(pane);
      house.add(box(w + 0.16, 0.1, 0.08, winFrame, x, y + h / 2, 4.04), box(w + 0.16, 0.1, 0.08, winFrame, x, y - h / 2, 4.04));
      house.add(box(0.08, h, 0.08, winFrame, x - w / 2, y, 4.04), box(0.08, h, 0.08, winFrame, x + w / 2, y, 4.04), box(0.05, h, 0.05, winFrame, x, y, 4.05), box(w, 0.05, 0.05, winFrame, x, y, 4.05));
      return m;
    };
    this.kitchenWin = mkWin(-3.2, 2.2, 1.5, 1.7);
    // the kitchen also has a window on the left side (seen from the barn / yard)
    const side = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), this.kitchenWin); side.position.set(-5.02, 2.2, 1.8); side.rotation.y = -Math.PI / 2; house.add(side);
    for (const [y, h] of [[3.05, 0.1], [1.35, 0.1]]) { const b = box(0.08, h, 1.56, winFrame, -5.05, y, 1.8); house.add(b); }
    house.add(box(0.08, 1.6, 0.08, winFrame, -5.05, 2.2, 1.02), box(0.08, 1.6, 0.08, winFrame, -5.05, 2.2, 2.58), box(0.05, 1.6, 0.05, winFrame, -5.06, 2.2, 1.8), box(0.05, 0.05, 1.5, winFrame, -5.06, 2.2, 1.8));
    this.glows = [glowSprite(0xffb050, 5, [-3.2, 2.2, 4.5]), glowSprite(0xffb050, 5, [-5.6, 2.2, 1.8])]; this.glows.forEach((g) => house.add(g));
    this.doorGlow = glowSprite(0xff9a40, 4, [0, 1.8, 4.4]); house.add(this.doorGlow);
    this.redGlow = glowSprite(0xff2010, 9, [0, 2.4, 7.6]);
    mkWin(3.2, 2.2, 1.5, 1.7); mkWin(-3.2, 5, 1.3, 1.4); mkWin(3.2, 5, 1.3, 1.4);
    this.atticWin = mkWin(0, 7.4, 0.9, 0.9);
    this.atticFigure = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 }));
    this.atticFigure.position.set(0.05, 7.3, 4.03); house.add(this.atticFigure);
    this.kitchenLight = new THREE.PointLight(0xffa850, 0, 18, 1.6); this.kitchenLight.position.set(-3.2, 2.2, 5.2); s.add(this.kitchenLight);
    // porch
    const porchM = std(0x5d5348, 1, { map: canvasTex(boardsTex('#5d5348', 21, false), true, [2, 1]) });
    house.add(box(10.4, 0.3, 2.6, porchM, 0, 0.45, 5.3));
    for (const x of [-4.9, -1.6, 1.6, 4.9]) house.add(box(0.18, 3.2, 0.18, winFrame, x, 2.2, 6.4));
    const pr = box(10.8, 0.15, 3, roofM, 0, 3.85, 5.4); pr.rotation.x = 0.12; house.add(pr);
    house.add(box(10.4, 0.08, 0.08, winFrame, 0, 1.4, 6.45)); // rail
    for (let i = 0; i < 3; i++) house.add(box(2.2, 0.15, 0.4, porchM, 0, 0.1 + i * 0.12, 7 - i * 0.35)); // steps
    // front door (hinged at the left edge), dark interior behind it with warm light
    const doorFrame = box(1.4, 2.5, 0.1, std(0x0a0806, 1), 0, 1.85, 4.0); house.add(doorFrame);
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), new THREE.MeshBasicMaterial({ color: 0x1a0d04 })); interior.position.set(0, 1.8, 4.03); house.add(interior);
    this.door = new THREE.Group(); this.door.position.set(-0.6, 1.8, 4.08);
    const dpanel = box(1.2, 2.3, 0.08, std(0x3a2c22, 0.9, { map: canvasTex(boardsTex('#3a2c22', 31), true, [0.6, 1]) }), 0.6, 0, 0); this.door.add(dpanel);
    house.add(this.door);
    this.doorLight = new THREE.PointLight(0xffa050, 0, 8, 1.4); this.doorLight.position.set(0, 1.8, 3.4); s.add(this.doorLight);
    // ---- barn (back-left), doors face +z
    const barn = new THREE.Group(); barn.position.set(-16, 0, -20); s.add(barn);
    const barnM = std(0x5a2a22, 1, { map: canvasTex(boardsTex('#5a2a22', 41), true, [4, 1.5]) });
    barn.add(box(12, 7, 14, barnM, 0, 3.5, 0));
    const bs = new THREE.Shape(); bs.moveTo(-6.4, 0); bs.lineTo(-4.5, 2.6); bs.lineTo(0, 4); bs.lineTo(4.5, 2.6); bs.lineTo(6.4, 0); bs.lineTo(-6.4, 0);
    const broof = new THREE.Mesh(new THREE.ExtrudeGeometry(bs, { depth: 14.6, bevelEnabled: false }), roofM); broof.position.set(0, 7, -7.3); barn.add(broof);
    this.barnGlow = new THREE.MeshBasicMaterial({ color: 0xff1a0a, transparent: true, opacity: 0 });
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 4.4), this.barnGlow); crack.position.set(0, 2.4, 7.04); barn.add(crack);
    const crack2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.06), this.barnGlow); crack2.position.set(0, 0.1, 7.04); barn.add(crack2);
    this.barnDoors = [-1, 1].map((sd) => { const d = new THREE.Group(); d.position.set(sd * 2.3, 2.4, 7.05); d.add(box(2.28, 4.6, 0.12, barnM, -sd * 1.14, 0, 0)); barn.add(d); return d; });
    this.barnRed = new THREE.PointLight(0xff2010, 0, 14, 1.5); this.barnRed.position.set(0, 2, 8.5); barn.add(this.barnRed); barn.add(this.redGlow);
    // dead trees, fence
    const r = rng(77); const bark = std(0x15110e, 1);
    for (let i = 0; i < 26; i++) {
      const x = (r() - 0.5) * 90, z = -40 + r() * 70; if (Math.abs(x) < 9 && z > -8 && z < 30) continue;
      const tr = new THREE.Group(); tr.position.set(x, 0, z); const hgt = 6 + r() * 7;
      tr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, hgt, 6), bark)); tr.children[0].position.y = hgt / 2;
      for (let b = 0; b < 5; b++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 2 + r() * 3, 5), bark); br.position.y = hgt * (0.5 + r() * 0.45); br.rotation.z = (r() - 0.5) * 2.2; br.rotation.y = r() * 6; tr.add(br); }
      s.add(tr);
    }
    for (let i = 0; i < 18; i++) { const z = 10 + i * 2.6; for (const x of [-3.2, 3.2]) { if (r() < 0.2) continue; const p = box(0.12, 1.1 + r() * 0.3, 0.12, bark, x, 0.55, z); p.rotation.z = (r() - 0.5) * 0.25; s.add(p); } }
    this.fog = fogSprites(s, 26, [-40, 40, -30, 50], [0.5, 4], 9, 0.13);
    for (let i = 0; i < 3; i++) { const f = new Flashlight(0xfff0d0, 60, 10, 0.3); this.lights.push(f); s.add(f.group); }
    this.cams = {
      wide: { from: [7, 1.7, 26], to: [5, 1.7, 21], look: [-1, 3.5, 0], fov: 40, shake: 0.4 },
      barnDoor: { from: [-14, 1.65, -11], to: [-13.4, 1.65, -11.6], look: [-3, 2.2, 3], fov: 45, shake: 0.6 },
      run: { from: [-12, 1.5, -6], to: [-9, 1.4, 12], look: [-6, 1.2, 40], fov: 55, shake: 2.2 },
      road: { from: [0.5, 1.55, 16], to: [0.3, 1.55, 11], look: [0, 1.3, 2], fov: 50, shake: 1 },
      porch: { from: [0.3, 1.5, 11.5], to: [0.2, 1.45, 9.6], look: [0, 0.5, 6.4], fov: 46, shake: 0.6 },
      door: { from: [0.0, 1.65, 10.5], to: [0.0, 1.65, 8.8], look: [0, 1.8, 4], fov: 44, shake: 0.4 },
      kitchenWin: { from: [-3.8, 1.8, 10.5], to: [-3.4, 1.9, 8.6], look: [-3.2, 2.1, 4], fov: 38, shake: 0.5 },
      attic: { from: [1.5, 1.6, 18], to: [1.2, 1.6, 16], look: [0, 7.3, 4], fov: 26, shake: 0.4 },
      barnApproach: { from: [-12, 1.6, 6], to: [-14.4, 1.6, -7], look: [-16, 2.4, -13], fov: 46, shake: 1.6 },
      barnFront: { from: [-16, 1.6, -9], to: [-16, 1.6, -10.5], look: [-16, 2.4, -13], fov: 50, shake: 0.6 },
      houseFromYard: { from: [-22, 1.6, -2], to: [-21, 1.6, -1.4], look: [-5, 3.4, 1], fov: 54, shake: 0.4 },
      daylight: { from: [10, 1.7, 30], to: [7, 1.7, 26], look: [0, 3.2, 0], fov: 40, shake: 0.2 },
    };
  }
  update(t: number, u: number, shot: Shot, seg: Seg) {
    const day = !!shot.day;
    const s = this.scene;
    (s.fog as THREE.FogExp2).color.set(day ? 0x9aa0a0 : 0x1a2128); (s.fog as THREE.FogExp2).density = day ? 0.018 : shot.thick ? 0.07 : 0.04;
    s.background = new THREE.Color(day ? 0x9aa0a0 : 0x1a2128);
    const hemi = s.children.find((o) => (o as any).isHemisphereLight) as THREE.HemisphereLight; hemi.intensity = day ? 2.6 : 1.1;
    // kitchen window light (flickers when it first comes on)
    let kl = shot.kitchenLight === 'on' ? 1 : shot.kitchenLight === 'turnOn' ? (u > 0.25 ? 1 : 0) : 0;
    if (shot.kitchenLight === 'turnOn' && u > 0.25 && u < 0.4) kl = noise1(t * 40, 2) > 0 ? 1 : 0.1;
    this.kitchenWin.emissiveIntensity = kl * 1.3; this.kitchenLight.intensity = kl * 40;
    this.glows.forEach((g) => (g.material.opacity = kl * 0.55));
    this.atticWin.emissiveIntensity = shot.atticFlash ? (Math.abs(u - shot.atticFlash) < 0.03 ? 12 : 0) : 0;
    (this.atticFigure.material as THREE.MeshBasicMaterial).opacity = shot.atticFigure ? 0.9 : 0;
    const open = shot.doorOpen === 'opening' ? smooth((u - 0.2) / 0.6) : shot.doorOpen ? 1 : 0;
    this.door.rotation.y = -open * 1.6; this.doorLight.intensity = open * 30 * (0.85 + 0.15 * noise1(t * 6, 4)); this.doorGlow.material.opacity = open * 0.5;
    const red = shot.barnRed === 'afterSlam' ? (u > (shot.slamAt ?? 0.45) + 0.05 ? 1 : 0) : shot.barnRed ? 1 : 0;
    this.barnGlow.opacity = red * (0.8 + 0.2 * noise1(t * 9, 5)); this.barnRed.intensity = red * 18; this.redGlow.material.opacity = red * 0.35;
    const sa = shot.slamAt ?? 0.45; const bd = shot.barnDoors === 'slam' ? (u < sa ? 0.9 : 0.9 * (1 - easeOut((u - sa) / 0.06))) : shot.barnDoors === 'open' ? 0.9 : 0;
    this.barnDoors.forEach((d, i) => (d.rotation.y = (i ? -1 : 1) * -bd));
    this.fog(t);
    // flashlights carried by the group, around the camera, bobbing
    const cam = (this as any).camRef as THREE.PerspectiveCamera;
    const nLights = day ? 0 : shot.lights ?? 3;
    this.lights.forEach((f, i) => {
      if (i >= nLights || !cam) { f.aim(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 0); return; }
      const run = shot.cam === 'run' || shot.cam === 'barnApproach' ? 1 : 0.25;
      const side = [-0.55, 0.5, 0.15][i];
      const from = new THREE.Vector3(side, -0.35 + noise1(t * 3 * run + i * 9, 1) * 0.1 * run, -0.25 - i * 0.15).applyMatrix4(cam.matrixWorld);
      const dir = new THREE.Vector3(noise1(t * 1.3 * (1 + run) + i * 4, 3) * 0.35 - side * 0.1, -0.12 + noise1(t * 1.7 + i * 7, 6) * 0.1 * (1 + run), -1).normalize().transformDirection(cam.matrixWorld);
      f.aim(from, from.clone().add(dir.multiplyScalar(10)), 1 + noise1(t * 20 + i, 8) * 0.06);
    });
  }
}

class Kitchen extends SetBase {
  bulb!: THREE.PointLight; bulbMesh!: THREE.Mesh; people: THREE.Group[] = []; us: THREE.Group[] = []; plates: THREE.Mesh[] = []; camObj!: THREE.Group; camFlash!: THREE.PointLight;
  torch = new Flashlight(0xfff0d0, 120, 6, 0.38); chairs: THREE.Group[] = []; d!: (t: number) => void;
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0x000000); s.fog = new THREE.FogExp2(0x050403, 0.09);
    s.add(new THREE.AmbientLight(0x2a2a35, 0.25));
    const wall = std(0xffffff, 0.95, { map: canvasTex(wallpaperTex(5), true, [3, 1]) });
    const floor = std(0xffffff, 0.9, { map: canvasTex(boardsTex('#3b2c20', 51, false), true, [3, 3]) });
    const room = new THREE.Group(); s.add(room);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), floor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; room.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), std(0x2a241e, 1)); ce.rotation.x = Math.PI / 2; ce.position.y = 3; room.add(ce);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 3), wall); back.position.set(0, 1.5, -3); back.receiveShadow = true; room.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wall); left.rotation.y = Math.PI / 2; left.position.set(-3.5, 1.5, 0); room.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wall); right.rotation.y = -Math.PI / 2; right.position.set(3.5, 1.5, 0); room.add(right);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, 3), wall); front.rotation.y = Math.PI; front.position.set(0, 1.5, 3); room.add(front);
    // window on the back wall (fog outside), fridge, counter, cabinets
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), new THREE.MeshBasicMaterial({ color: 0x1c2228 })); win.position.set(-1.8, 1.7, -2.98); room.add(win);
    const fr = std(0xcfc8b8, 0.9);
    room.add(box(1.3, 0.08, 0.06, fr, -1.8, 2.25, -2.96), box(1.3, 0.08, 0.06, fr, -1.8, 1.15, -2.96), box(0.05, 1.1, 0.05, fr, -1.8, 1.7, -2.95));
    room.add(box(0.8, 1.8, 0.7, std(0xb9b29f, 0.5), 2.8, 0.9, -2.5)); // fridge
    const pol = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.19), new THREE.MeshStandardMaterial({ map: canvasTex(polaroid('porch', 3)), roughness: 0.8 })); pol.position.set(2.8, 1.35, -2.14); room.add(pol);
    room.add(box(2.4, 0.9, 0.6, std(0x4a3a2c, 0.9), 0.6, 0.45, -2.7), box(2.4, 0.05, 0.64, std(0x8a8270, 0.6), 0.6, 0.92, -2.7), box(2.4, 0.7, 0.35, std(0x3e3024, 0.9), 0.6, 2.2, -2.8));
    // table + chairs + plates
    const wood = std(0x4a3020, 0.75);
    const table = box(2.2, 0.07, 1.2, wood, 0, 0.78, 0); table.castShadow = table.receiveShadow = true; s.add(table);
    for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) s.add(box(0.07, 0.78, 0.07, wood, x, 0.39, z));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), std(0x8f877a, 1)); cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.816; cloth.receiveShadow = true; s.add(cloth);
    const seats: [number, number, number][] = [[-0.6, -0.95, 0], [0.6, -0.95, 0], [-0.6, 0.95, Math.PI], [0.6, 0.95, Math.PI], [-1.45, 0, Math.PI / 2], [1.45, 0, -Math.PI / 2]];
    const chairM = std(0x3a2618, 0.85);
    seats.forEach(([x, z, ry]) => { const c = chair(chairM); c.position.set(x, 0, z); c.rotation.y = ry; s.add(c); this.chairs.push(c); });
    const plateM = std(0xe6e0d2, 0.35);
    seats.forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 28), plateM); p.position.set(x * 0.68, 0.83, z * 0.42); p.castShadow = true; s.add(p); this.plates.push(p);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xaabbcc, roughness: 0.05, transparent: true, opacity: 0.35 }));
      gl.position.set(x * 0.68 + 0.17, 0.88, z * 0.42); s.add(gl);
    });
    // the old four (seated, faces away/in shadow) and "us"
    const cloths = [0x1a2019, 0x241a1a, 0x191c26, 0x26221a];
    seats.slice(0, 4).forEach(([x, z, ry], i) => { const p = person(true, cloths[i], 100 + i); p.position.set(x, 0, z * 0.95); p.rotation.y = ry; s.add(p); this.people.push(p); });
    const theo = person(true, 0x161d2b, 7); theo.position.set(1.45, 0, 0); theo.rotation.y = -Math.PI / 2; s.add(theo); this.us.push(theo);
    const castM = box(0.1, 0.1, 0.22, std(0xe8e2d4, 0.9), -0.26, 0.82, 0.32); theo.add(castM);
    // the camera on the table aimed at the empty chair (−1.45, 0)
    this.camObj = instantCamera(); this.camObj.position.set(-0.55, 0.9, 0); this.camObj.rotation.y = -Math.PI / 2; s.add(this.camObj);
    this.camFlash = new THREE.PointLight(0xffffff, 0, 10, 1.2); this.camFlash.position.set(-0.7, 0.95, 0); s.add(this.camFlash);
    // pendant bulb
    this.bulb = new THREE.PointLight(0xffb060, 7, 9, 1.4); this.bulb.position.set(0, 2.05, 0); this.bulb.castShadow = true; this.bulb.shadow.mapSize.set(1024, 1024); this.bulb.shadow.bias = -0.002; s.add(this.bulb);
    this.bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); this.bulbMesh.position.copy(this.bulb.position); s.add(this.bulbMesh);
    const cord = box(0.01, 0.9, 0.01, std(0x111111, 1), 0, 2.55, 0); s.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 24, 1, true), std(0x2a2a20, 0.7, { side: THREE.DoubleSide })); shade.position.set(0, 2.15, 0); s.add(shade);
    s.add(this.torch.group);
    this.d = dust(s, 600, [5, 2.6, 5], new THREE.Vector3(0, 1.4, 0), 12);
    this.cams = {
      table: { from: [3.0, 1.75, 2.6], to: [2.2, 1.55, 1.9], look: [0, 0.9, 0], fov: 42, shake: 0.4 },
      plates: { from: [0.3, 1.5, 1.6], to: [-0.1, 1.25, 1.1], look: [0, 0.82, 0], fov: 40, shake: 0.3 },
      emptyChair: { from: [0.9, 1.25, 0.9], to: [0.4, 1.05, 0.5], look: [-1.45, 0.75, 0], look2: [-1.45, 0.65, 0], fov: 40, shake: 0.3 },
      camera: { from: [-1.6, 1.0, 0.35], to: [-1.25, 0.95, 0.12], look: [-0.55, 0.92, 0], fov: 38, shake: 0.3 },
      theo: { from: [-0.4, 1.35, 1.3], to: [-0.1, 1.3, 0.9], look: [1.45, 1.2, 0], fov: 36, shake: 0.3 },
      backs: { from: [0.0, 1.5, -2.4], to: [0.0, 1.45, -2.0], look: [0, 1.0, 0.9], fov: 46, shake: 0.4 },
      doorway: { from: [2.6, 1.65, 2.8], to: [1.9, 1.6, 2.2], look: [0, 1.0, 0], fov: 46, shake: 0.6 },
    };
  }
  update(t: number, u: number, shot: Shot) {
    const lightOn = shot.lit !== false;
    const fl = 0.8 + 0.2 * noise1(t * 7, 1) - (noise1(t * 1.7, 9) > 0.82 ? 0.6 : 0);
    this.bulb.intensity = lightOn ? 7 * fl : 0; (this.bulbMesh.material as THREE.MeshBasicMaterial).color.setScalar(lightOn ? fl : 0.05);
    const old = shot.old ?? 0; this.people.forEach((p, i) => (p.visible = i < old));
    this.us[0].visible = !!shot.theo;
    const plates = shot.plates ?? 4; this.plates.forEach((p, i) => (p.visible = i < plates));
    this.camObj.visible = !!shot.camera;
    const fu = shot.flashAt ?? -1; const f = fu >= 0 ? Math.max(0, 1 - Math.abs(u - fu) * 18) : 0;
    this.camFlash.intensity = f * 400; ((this.camObj as any).flashWin.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1 + f * 20;
    if (shot.whiteout) { const w = smooth((u - 0.25) / 0.6); this.camFlash.intensity = w * 3000; }
    const cam = (this as any).camRef as THREE.PerspectiveCamera;
    if (cam && shot.torch) {
      const from = new THREE.Vector3(0.3, -0.25, -0.3).applyMatrix4(cam.matrixWorld);
      const dir = new THREE.Vector3(noise1(t * 0.9, 3) * 0.15, -0.1 + noise1(t * 1.1, 4) * 0.08, -1).normalize().transformDirection(cam.matrixWorld);
      this.torch.aim(from, from.clone().add(dir.multiplyScalar(5)), 1);
    } else this.torch.aim(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 0);
    this.d(t);
  }
}

class Corridor extends SetBase {
  torch = new Flashlight(0xfff0d0, 320, 8, 0.34); d!: (t: number) => void; lightEnd!: THREE.PointLight; endGlow!: THREE.Sprite;
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x050505, 0.09);
    s.add(new THREE.AmbientLight(0x303644, 0.5));
    const wall = std(0xffffff, 0.95, { map: canvasTex(wallpaperTex(9), true, [8, 1]) });
    const floor = std(0xffffff, 0.9, { map: canvasTex(boardsTex('#33261b', 61, false), true, [1, 8]) });
    const L = 16;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2, L), floor); fl.rotation.x = -Math.PI / 2; fl.position.z = -L / 2 + 2; s.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(2, L), std(0x221d18, 1)); ce.rotation.x = Math.PI / 2; ce.position.set(0, 2.7, -L / 2 + 2); s.add(ce);
    for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.7), wall); w.rotation.y = -sd * Math.PI / 2; w.position.set(sd, 1.35, -L / 2 + 2); s.add(w); }
    const frameM = std(0x2a1d12, 0.6); const r = rng(5);
    const names = ['THEO', 'MARA', 'JUNY', 'WES'];
    for (let i = 0; i < 4; i++) {
      const sd = i % 2 ? 1 : -1, z = -1.5 - i * 3;
      const door = box(0.06, 2.1, 0.95, std(0x3a2a1e, 0.85), sd * 0.97, 1.05, z); s.add(door);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshStandardMaterial({ map: canvasTex(signTex(names[i])), roughness: 0.8 }));
      sign.position.set(sd * 0.93, 1.55, z); sign.rotation.y = -sd * Math.PI / 2; s.add(sign);
    }
    for (let i = 0; i < 10; i++) { // crooked frames
      const sd = r() > 0.5 ? 1 : -1, z = -0.2 - i * 1.4 - r() * 0.3; const w = 0.3 + r() * 0.2, h = 0.38 + r() * 0.2;
      const fr = box(0.03, h + 0.06, w + 0.06, frameM, sd * 0.98, 1.6 + r() * 0.3, z); fr.rotation.x = (r() - 0.5) * 0.15; s.add(fr);
      const ph = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(paintPhoto(['table', 'porch', 'bed'][i % 3], 50 + i, 256, 256)), roughness: 0.6 }));
      ph.position.set(sd * 0.96, fr.position.y, z); ph.rotation.y = -sd * Math.PI / 2; ph.rotation.z = fr.rotation.x * -sd; s.add(ph);
    }
    // end wall with an open doorway; warm light beyond it (the kitchen)
    const endW = std(0xffffff, 0.95, { map: canvasTex(wallpaperTex(9), true, [1, 1]) });
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.7), endW); p.position.set(sd * 0.725, 1.35, -L + 2); s.add(p); }
    const lintel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), endW); lintel.position.set(0, 2.4, -L + 2); s.add(lintel);
    const beyond = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: 0x3a1c08 })); beyond.position.set(0, 1.3, -L + 0.5); s.add(beyond);
    this.endGlow = glowSprite(0xffa050, 3.2, [0, 1.2, -L + 1.6]); s.add(this.endGlow);
    this.lightEnd = new THREE.PointLight(0xffa050, 0, 9, 1.3); this.lightEnd.position.set(0, 1.4, -L + 1.2); s.add(this.lightEnd);
    s.add(this.torch.group);
    this.d = dust(s, 500, [1.8, 2.4, 10], new THREE.Vector3(0, 1.3, -4), 22);
    this.cams = {
      walk: { from: [0, 1.6, 1.2], to: [0, 1.6, -2.8], look: [0, 1.45, -12], fov: 52, shake: 1.2 },
      slow: { from: [0.1, 1.6, 0.6], to: [0, 1.58, -0.8], look: [0, 1.5, -12], fov: 46, shake: 0.6 },
    };
  }
  update(t: number, u: number, shot: Shot) {
    const cam = (this as any).camRef as THREE.PerspectiveCamera;
    const from = new THREE.Vector3(0.25, -0.3, -0.2).applyMatrix4(cam.matrixWorld);
    const dir = new THREE.Vector3(noise1(t * 0.8, 3) * 0.3, -0.06 + noise1(t, 4) * 0.08, -1).normalize().transformDirection(cam.matrixWorld);
    this.torch.aim(from, from.clone().add(dir.multiplyScalar(6)), 1 - (noise1(t * 3, 7) > 0.85 ? 0.8 : 0));
    const we = shot.warmEnd ? 0.85 + 0.15 * noise1(t * 6, 2) : 0; this.lightEnd.intensity = we * 25; this.endGlow.material.opacity = we * 0.6;
    this.d(t);
  }
}

class Darkroom extends SetBase {
  prints: { m: THREE.Mesh; mat: THREE.MeshStandardMaterial; order: number }[] = []; reds: THREE.PointLight[] = []; theo!: THREE.Mesh; theoMat!: THREE.MeshStandardMaterial; theoBlank!: THREE.MeshBasicMaterial;
  torches: Flashlight[] = []; chalk!: THREE.Mesh; d!: (t: number) => void;
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x0a0202, 0.08);
    s.add(new THREE.AmbientLight(0x200505, 0.4));
    const wallM = std(0xffffff, 1, { map: canvasTex(boardsTex('#3a2a22', 71), true, [5, 1]) });
    const room = [[0, 2, -5, 0], [-4, 2, 0, Math.PI / 2], [4, 2, 0, -Math.PI / 2], [0, 2, 5, Math.PI]];
    room.forEach(([x, y, z, ry]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.5), wallM); w.position.set(x, y, z); w.rotation.y = ry; s.add(w); });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), std(0x1a1410, 1, { map: canvasTex(gravelTex(8), true, [6, 6]) })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    // trays, bench, chalkboard
    s.add(box(3, 0.9, 0.8, std(0x2a1d14, 0.9), -1.5, 0.45, -4.4));
    for (let i = 0; i < 3; i++) s.add(box(0.7, 0.06, 0.5, std(0x111111, 0.2), -2.5 + i * 0.95, 0.93, -4.4));
    this.chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshStandardMaterial({ map: canvasTex(chalkTex(['1. IT PHOTOGRAPHS WHOEVER COMES IN', '2. EVERY PICTURE IT KNOWS YOU BETTER', '3. IF A PICTURE SHOWS YOU HOME,', '    YOU ARE HOME', 'we let it finish', 'WES. DON\'T LOOK AT THE NEXT ONE'])), roughness: 0.9 }));
    this.chalk.position.set(1.6, 1.9, -4.95); s.add(this.chalk);
    // strings of drying prints
    const r = rng(31); const kinds = ['table', 'bed', 'porch', 'table_old', 'road'];
    const texs = kinds.map((k, i) => canvasTex(paintPhoto(k, 200 + i, 256, 256)));
    const strM = new THREE.LineBasicMaterial({ color: 0x777777 });
    for (let row = 0; row < 5; row++) {
      const z = 2.6 - row * 1.4, y = 2.55 + (row % 2) * 0.12;
      s.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4, y, z), new THREE.Vector3(4, y, z)]), strM));
      for (let i = 0; i < 18; i++) {
        const x = -3.6 + i * 0.42 + (r() - 0.5) * 0.08;
        const mat = std(0xffffff, 0.55, { map: texs[Math.floor(r() * texs.length)], emissive: 0xffffff, emissiveMap: texs[0], emissiveIntensity: 0, side: THREE.DoubleSide });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), mat);
        m.position.set(x, y - 0.22, z); m.rotation.set((r() - 0.5) * 0.1, (r() - 0.5) * 0.5, (r() - 0.5) * 0.08); s.add(m);
        const pin = box(0.02, 0.05, 0.01, std(0x8a6a40, 0.8), x, y - 0.03, z); s.add(pin);
        this.prints.push({ m, mat, order: r() });
      }
    }
    // Theo's print — in front, at eye level
    this.theoMat = std(0xffffff, 0.4, { map: canvasTex(polaroid('theo', 909, '', '')), emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
    this.theo = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.51), this.theoMat); this.theo.position.set(0.15, 1.62, 3.4); this.theo.rotation.y = 0.12; s.add(this.theo);
    this.theoMat.emissiveMap = this.theoMat.map; this.theoMat.emissiveIntensity = 0.35; this.theoMat.emissive.setHex(0xff9a8a);
    const tl = new THREE.PointLight(0xff3020, 2.5, 3, 1.5); tl.position.set(0.1, 2.0, 3.9); s.add(tl);
    this.theoBlank = new THREE.MeshBasicMaterial({ color: 0x2a3034, transparent: true, opacity: 0 });
    const blank = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), this.theoBlank); blank.position.set(0, 0.035, 0.002); this.theo.add(blank);
    s.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4, 1.92, 3.4), new THREE.Vector3(4, 1.92, 3.4)]), strM));
    for (const x of [-2.5, 0, 2.5]) { const l = new THREE.PointLight(0xff1a08, 6, 9, 1.4); l.position.set(x, 3.6, 0); s.add(l); this.reds.push(l); }
    for (let i = 0; i < 3; i++) { const f = new Flashlight(0xfff4e0, 160, 7, 0.4); this.torches.push(f); s.add(f.group); }
    this.d = dust(s, 600, [7, 3, 8], new THREE.Vector3(0, 1.8, 0), 32, 0xffaaaa);
    this.cams = {
      strings: { from: [2.4, 1.55, 4.4], to: [1.2, 1.6, 3.6], look: [-1.5, 2.2, -2], fov: 50, shake: 0.5 },
      enter: { from: [0, 1.6, 4.8], to: [0, 1.6, 4.1], look: [0, 1.9, -4], fov: 55, shake: 0.9 },
      theo: { from: [0.05, 1.62, 4.65], to: [0.1, 1.62, 4.4], look: [0.15, 1.62, 3.4], fov: 36, shake: 0.3 },
      chalk: { from: [1.0, 1.75, -2.4], to: [1.3, 1.85, -3.2], look: [1.6, 1.9, -5], fov: 50, shake: 0.3 },
      wide: { from: [-3, 1.8, 4.5], to: [-2.2, 1.8, 4.2], look: [1, 2.0, -2], fov: 58, shake: 0.4 },
    };
  }
  update(t: number, u: number, shot: Shot) {
    const redOn = shot.red !== false;
    this.reds.forEach((l, i) => (l.intensity = redOn ? 6 * (0.85 + 0.15 * noise1(t * 5 + i * 3, 2)) : 0));
    const bleach = shot.bleach === 'run' ? u : shot.bleach === 'done' ? 1 : 0;
    this.prints.forEach((p) => {
      const k = smooth((bleach * 1.5 - p.order * 0.9) / 0.4);
      p.mat.emissiveMap = k > 0.02 ? null : p.mat.map; p.mat.emissiveIntensity = k > 0.02 ? k * 0.9 : 0.12; p.mat.color.setScalar(1 - k * 0.3 + k * 0.3); p.mat.needsUpdate = p.mat.needsUpdate || (k > 0.02) !== (p as any).wasB; (p as any).wasB = k > 0.02;
    });
    // Theo's print: developing (blank fades out), or stopped half-finished
    const dev = shot.theoDev === 'run' ? u : shot.theoDev ?? 1;
    this.theoBlank.opacity = 1 - clamp(dev);
    this.theo.visible = shot.theoPrint !== false;
    const nT = shot.torches ?? 0; const cam = (this as any).camRef as THREE.PerspectiveCamera;
    this.torches.forEach((f, i) => {
      if (i >= nT || !cam) { f.aim(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 0); return; }
      const side = [-0.8, 0.8, 0.1][i];
      const from = new THREE.Vector3(side, -0.3, -0.3 - i * 0.4).applyMatrix4(cam.matrixWorld);
      const dir = new THREE.Vector3(noise1(t * 1.1 + i * 5, 3) * 0.5 - side * 0.15, 0.15 + noise1(t * 1.3 + i, 4) * 0.12, -1).normalize().transformDirection(cam.matrixWorld);
      f.aim(from, from.clone().add(dir.multiplyScalar(6)), 1.3);
    });
    this.d(t);
  }
}

/** a single photograph (or phone) held in a flashlight beam in the dark */
class Closeup extends SetBase {
  photo!: THREE.Mesh; photoMat!: THREE.MeshStandardMaterial; blank!: THREE.MeshBasicMaterial; phone!: THREE.Group; screenMat!: THREE.MeshBasicMaterial; screenCanvas!: HTMLCanvasElement;
  torch = new Flashlight(0xfff0d8, 30, 3, 0.45); key!: THREE.SpotLight; texCache: Record<string, THREE.Texture> = {}; screenTex!: THREE.CanvasTexture; screenLight!: THREE.PointLight;
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0); s.fog = new THREE.FogExp2(0x000000, 0.3);
    s.add(new THREE.AmbientLight(0x101018, 0.3));
    const table = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), std(0xffffff, 0.9, { map: canvasTex(boardsTex('#2e2118', 81, false), true, [2, 2]) })); table.rotation.x = -Math.PI / 2; table.position.y = -0.4; s.add(table);
    this.photoMat = std(0xffffff, 0.5, { side: THREE.DoubleSide });
    this.photo = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.68), this.photoMat); s.add(this.photo);
    this.blank = new THREE.MeshBasicMaterial({ color: 0x252b2f, transparent: true, opacity: 0 });
    const bl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), this.blank); bl.position.set(0, 0.06, 0.001); this.photo.add(bl);
    // phone
    this.phone = new THREE.Group(); s.add(this.phone);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.82, 0.04), std(0x0a0a0c, 0.3, { metalness: 0.4 })); this.phone.add(body);
    [this.screenCanvas] = mk(540, 1100);
    this.screenTex = canvasTex(this.screenCanvas);
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.77), this.screenMat); scr.position.z = 0.021; this.phone.add(scr);
    this.screenLight = new THREE.PointLight(0xbcd0ff, 2, 3, 1.5); this.screenLight.position.set(0, 0, 0.4); this.phone.add(this.screenLight);
    this.key = new THREE.SpotLight(0xfff0d8, 25, 6, 0.5, 0.7, 1.5); this.key.position.set(0.4, 0.8, 1.4); s.add(this.key, this.key.target);
    s.add(this.torch.group);
    this.cams = { photo: { from: [0, 0, 1.05], to: [0, 0, 0.88], look: [0, 0, 0], fov: 40, shake: 0.35 }, phone: { from: [0, 0, 1.25], to: [0, 0, 1.05], look: [0, 0, 0], fov: 40, shake: 0.35 } };
  }
  tex(key: string, make: () => HTMLCanvasElement) { return (this.texCache[key] ??= canvasTex(make())); }
  drawScreen(shot: Shot, u: number, t: number) {
    const g = this.screenCanvas.getContext('2d')!; const w = 540, h = 1100;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '600 30px Oswald, sans-serif'; g.textAlign = 'left'; g.fillText('9:47', 34, 52);
    g.textAlign = 'right'; g.fillText(shot.bars === 0 ? 'No Service' : '▂▄', 506, 52);
    if (shot.screen === 'text') {
      g.textAlign = 'center'; g.fillStyle = '#ccc'; g.font = '500 30px Oswald, sans-serif'; g.fillText(shot.from || 'Messages', w / 2, 130);
      const msgs: string[] = shot.msgs || [];
      msgs.forEach((m, i) => {
        const show = clamp((u - (shot.msgAt?.[i] ?? 0)) * 8); if (show <= 0) return;
        const y = 220 + i * 150; g.globalAlpha = show;
        g.fillStyle = '#2c2c2e'; g.beginPath(); (g as any).roundRect(30, y, 440, 110, 30); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '500 36px Oswald, sans-serif';
        const [who, txt] = m.includes('|') ? m.split('|') : ['', m];
        if (who) { g.fillStyle = '#8e8e93'; g.font = '500 24px Oswald, sans-serif'; g.fillText(who, 54, y + 34); g.fillStyle = '#fff'; g.font = '500 34px Oswald, sans-serif'; g.fillText(txt, 54, y + 82); }
        else g.fillText(txt, 54, y + 68);
        g.globalAlpha = 1;
      });
    } else {
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '600 32px Oswald, sans-serif'; g.fillText(shot.header || '1 New Photo', w / 2, 120);
      const img = paintPhotoCached(shot.photo || 'table', 400);
      const dev = shot.develop === 'run' ? lerp(shot.devFrom ?? 0.1, shot.devTo ?? 0.7, u) : shot.develop ?? 1;
      g.drawImage(img, 20, 220, 500, 500);
      g.fillStyle = `rgba(40,46,50,${1 - dev})`; g.fillRect(20, 220, 500, 500);
      if (shot.grid) { for (let i = 0; i < 9; i++) { const x = 20 + (i % 3) * 168, y = 760 + Math.floor(i / 3) * 110; g.drawImage(paintPhotoCached('bed', 160), x, y, 160, 104); } }
    }
    this.screenTex.needsUpdate = true;
  }
  update(t: number, u: number, shot: Shot) {
    const isPhone = shot.set === 'phone';
    this.photo.visible = !isPhone; this.phone.visible = isPhone;
    const sway = new THREE.Euler(noise1(t * 0.6, 1) * 0.05 - 0.08, noise1(t * 0.5, 2) * 0.07, noise1(t * 0.4, 3) * 0.03);
    if (isPhone) { this.phone.rotation.copy(sway); this.drawScreen(shot, u, t); this.screenLight.intensity = 2; }
    else {
      const key = `${shot.photo}|${shot.caption || ''}|${shot.stamp || ''}`;
      const fkey = shot.flat ? 'flat|' + JSON.stringify(shot) : key;
      this.photoMat.map = this.tex(fkey, () => shot.flat ? paperFor(KIT_REF, shot) : polaroid(shot.photo || 'table', 400 + key.length, shot.caption || '', shot.stamp || ''));
      this.photoMat.needsUpdate = true; this.photo.rotation.copy(sway);
      const dev = shot.develop === 'run' ? lerp(shot.devFrom ?? 0, shot.devTo ?? 1, u) : shot.develop ?? 1;
      this.blank.opacity = 1 - clamp(dev);
    }
    this.key.intensity = shot.day ? 60 : 22 * (0.9 + 0.1 * noise1(t * 8, 4));
    (this.scene.background as THREE.Color).set(shot.day ? 0x2a2620 : 0x000000);
  }
}
const photoCache: Record<string, HTMLCanvasElement> = {};
function paintPhotoCached(kind: string, size: number) { return (photoCache[kind + size] ??= paintPhoto(kind, 700 + kind.length, size, size)); }

class Bedroom extends SetBase {
  win!: THREE.RectAreaLight | THREE.SpotLight; d!: (t: number) => void;
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0x05070a); s.fog = new THREE.FogExp2(0x101520, 0.05);
    s.add(new THREE.HemisphereLight(0xb0c0d8, 0x2a2420, 1.4));
    const wall = std(0x55607a, 1);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), std(0xffffff, 0.9, { map: canvasTex(boardsTex('#4a3a2c', 91, false), true, [2, 2]) })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    [[0, 1.4, -2.5, 0], [-2.5, 1.4, 0, Math.PI / 2], [2.5, 1.4, 0, -Math.PI / 2], [0, 1.4, 2.5, Math.PI]].forEach(([x, y, z, ry]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.8), wall); w.position.set(x, y, z); w.rotation.y = ry; s.add(w); });
    s.add(box(1.2, 0.45, 2.1, std(0x2a2f40, 1), -1.4, 0.22, -0.8)); // bed
    const blanket = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), std(0x3a4560, 1)); blanket.scale.set(1.05, 0.28, 1.6); blanket.position.set(-1.4, 0.5, -0.6); s.add(blanket);
    s.add(box(0.6, 0.12, 0.35, std(0xcfcfd8, 1), -1.4, 0.52, -1.6));
    // closed door with a little light under it
    s.add(box(0.95, 2.1, 0.06, std(0x6a5a4a, 0.8), 1.2, 1.05, 2.47));
    const under = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); under.position.set(1.2, 0.012, 2.43); under.rotation.y = Math.PI; s.add(under);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), std(0xb8a070, 0.3, { metalness: 0.8 })); knob.position.set(0.85, 1.0, 2.42); s.add(knob);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ color: 0xffe8d0 })); win.position.set(-2.48, 1.6, 0.6); win.rotation.y = Math.PI / 2; s.add(win);
    const sl = new THREE.SpotLight(0xffe2c0, 70, 8, 0.6, 0.8, 1.2); sl.position.set(-2.3, 1.7, 0.6); sl.target.position.set(0, 0, 0.6); s.add(sl, sl.target);
    this.d = dust(s, 300, [4, 2.5, 4], new THREE.Vector3(0, 1.3, 0), 41, 0xcfe0ff);
    this.cams = {
      wake: { from: [-1.35, 0.9, -1.2], to: [-1.3, 1.05, -1.1], look: [0.2, 1.4, 1.8], look2: [1.2, 1.1, 2.47], fov: 50, shake: 0.2 },
      door: { from: [0.0, 1.65, 10.5], to: [0.0, 1.65, 8.8], look: [0, 1.8, 4], fov: 44, shake: 0.4 },
    };
  }
  update(t: number) { this.d(t); }
}

class PhotoWall extends SetBase {
  constructor() {
    super();
    const s = this.scene; s.background = new THREE.Color(0x111); s.fog = new THREE.FogExp2(0x2a2620, 0.04);
    s.add(new THREE.HemisphereLight(0xe8e0d0, 0x302820, 0.9));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), std(0xffffff, 1, { map: canvasTex(wallpaperTex(13), true, [4, 1]) })); wall.position.set(0, 1.6, 0); s.add(wall);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), std(0xffffff, 0.9, { map: canvasTex(boardsTex('#4a3a2c', 95, false), true, [3, 2]) })); fl.rotation.x = -Math.PI / 2; fl.position.z = 2.5; s.add(fl);
    const r = rng(17);
    for (let i = 0; i < 26; i++) { // pale rectangles where frames used to hang + nails
      const x = -3.4 + (i % 9) * 0.85 + (r() - 0.5) * 0.1, y = 0.9 + Math.floor(i / 9) * 0.75 + (r() - 0.5) * 0.1;
      if (Math.abs(x) < 0.5 && y > 1.4 && y < 2.1) continue;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 1, transparent: true, opacity: 0.35 })); p.position.set(x, y, 0.005); s.add(p);
      s.add(box(0.015, 0.015, 0.03, std(0x333333, 0.4), x, y + 0.28, 0.02));
    }
    const fr = box(0.52, 0.62, 0.04, std(0x2a1d12, 0.6), 0, 1.75, 0.02); s.add(fr);
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.54), new THREE.MeshStandardMaterial({ map: canvasTex(polaroid('road', 77)), roughness: 0.6 })); ph.position.set(0, 1.75, 0.045); s.add(ph);
    const sun = new THREE.SpotLight(0xffe8c0, 120, 12, 0.35, 0.6, 1); sun.position.set(-3, 3.5, 3); sun.target.position.set(0, 1.6, 0); s.add(sun, sun.target);
    dust(s, 400, [3, 3, 3], new THREE.Vector3(-1, 2, 1.5), 51);
    this.cams = { wall: { from: [1.4, 1.65, 3.6], to: [0.5, 1.7, 2.6], look: [0, 1.7, 0], fov: 42, shake: 0.25 }, frame: { from: [0.1, 1.75, 1.3], to: [0.05, 1.75, 0.95], look: [0, 1.75, 0], fov: 38, shake: 0.2 } };
  }
  update() {}
}

// ------------------------------------------------------------------ main renderer
let plan: Plan; let gl: HTMLCanvasElement; let out: HTMLCanvasElement; let renderer: THREE.WebGLRenderer; let camera: THREE.PerspectiveCamera;
let sets: Record<string, SetBase> = {}; let KIT_REF: any = null; let grain: HTMLCanvasElement[] = [];

function segAt(t: number) { return plan.segs.find((s) => t >= s.t0 && t < s.t1) ?? plan.segs[plan.segs.length - 1]; }

function placeCamera(set: SetBase, shot: Shot, u: number, t: number) {
  const p = { ...(set.cams[shot.cam || Object.keys(set.cams)[0]] || { from: [0, 1.6, 5], to: [0, 1.6, 4], look: [0, 1, 0] }), ...(shot.camOverride || {}) } as CamPreset;
  const k = smooth(u * 0.85 + 0.075);
  const pos = new THREE.Vector3().fromArray(p.from).lerp(new THREE.Vector3().fromArray(p.to), k);
  const look = new THREE.Vector3().fromArray(p.look); if (p.look2) look.lerp(new THREE.Vector3().fromArray(p.look2), k);
  const sh = (p.shake ?? 0.5) * (shot.shake ?? 1);
  pos.x += noise1(t * 0.9, 11) * 0.02 * sh; pos.y += noise1(t * 1.1, 12) * 0.015 * sh + (shot.cam === 'run' ? Math.abs(Math.sin(t * 7)) * 0.05 : 0);
  camera.position.copy(pos); camera.fov = p.fov ?? 45; camera.updateProjectionMatrix();
  camera.lookAt(look.x + noise1(t * 0.7, 13) * 0.03 * sh, look.y + noise1(t * 0.8, 14) * 0.03 * sh, look.z);
  camera.rotateZ(noise1(t * 0.5, 15) * 0.008 * sh);
  camera.updateMatrixWorld();
}

function render3D(t: number) {
  const seg = segAt(t); const shot = seg.shot; const u = clamp((t - seg.t0) / (seg.t1 - seg.t0));
  if (shot.set === 'black') { renderer.setClearColor(0x000000); renderer.clear(); return { seg, u }; }
  const key = shot.set === 'phone' ? 'photo' : shot.set;
  const set = sets[key]; (set as any).camRef = camera;
  placeCamera(set, shot, u, t);
  (set as any).update(t, u, shot, (set as any).camRef ? camera : seg);
  const EXP: Record<string, number> = { forest: 1.0, cabin: 1.25, sky: 1.3, tarmac: 1.2, river: 1.0, motel: 1.2, desk: 1.3, room: 1.35, exterior: 1.15, kitchen: 1.25, corridor: 1.6, darkroom: 1.35, photo: 1.25, bedroom: 1.3, wall: 1.0 };
  renderer.toneMappingExposure = shot.exposure ?? EXP[key] ?? 1;
  renderer.render(set.scene, camera);
  return { seg, u };
}

// ------------------------------------------------------------------ 2D overlay: grade, grain, flicker, captions
function makeGrain() {
  const list: HTMLCanvasElement[] = [];
  for (let k = 0; k < 6; k++) {
    const [c, g] = mk(360, 640); const id = g.createImageData(360, 640); const r = rng(900 + k);
    for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - 0.5) * 190; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); list.push(c);
  }
  return list;
}
function chunks(words: Seg['words']) {
  // group words into short caption chunks (≤ 3 words / ≤ 16 chars), keep timing
  const out: { text: string; t0: number; t1: number }[] = []; let cur: typeof words = [];
  const flush = () => { if (cur.length) out.push({ text: cur.map((w) => w.w).join(' '), t0: cur[0].t0, t1: cur[cur.length - 1].t1 }); cur = []; };
  for (const w of words) {
    const len = cur.map((x) => x.w).join(' ').length + w.w.length;
    if (cur.length >= 3 || len > 16) flush();
    cur.push(w);
    if (/[.,!?]$/.test(w.w) && cur.length >= 1) flush();
  }
  flush();
  return out;
}
let chunkCache = new Map<Seg, ReturnType<typeof chunks>>();
function wrapText(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(' '); const lines: string[] = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
  if (line) lines.push(line); return lines;
}
function overlay(g: CanvasRenderingContext2D, t: number, seg: Seg, u: number, noText: boolean) {
  // flicker + exposure breathing
  const fl = noise1(t * 14, 21) * 0.04 + (noise1(t * 2.3, 22) > 0.88 ? 0.12 : 0);
  if (fl > 0) { g.fillStyle = `rgba(0,0,0,${fl})`; g.fillRect(0, 0, W, H); }
  // cold teal-in-shadows grade
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = seg.shot.day ? 'rgba(255,230,200,0.25)' : 'rgba(40,70,90,0.35)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  // vignette
  const v = g.createRadialGradient(W / 2, H * 0.46, W * 0.3, W / 2, H / 2, H * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.78)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  // film grain (changes every frame)
  const gi = Math.floor(t * 24) % grain.length; g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.22;
  g.save(); g.translate(-((t * 977) % 60), -((t * 613) % 60)); g.drawImage(grain[gi], 0, 0, W + 60, H + 60); g.restore();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // dust & scratches
  const r = rng(Math.floor(t * 24) + 5);
  for (let i = 0; i < 3; i++) if (r() > 0.6) { g.fillStyle = `rgba(255,255,255,${r() * 0.25})`; g.beginPath(); g.arc(r() * W, r() * H, 1 + r() * 3, 0, Math.PI * 2); g.fill(); }
  if (r() > 0.85) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(r() * W, 0, 2, H); }
  // camera flashes (white) from the segment's flash marks
  for (const f of seg.flash || []) { const d = t - f; if (d >= 0 && d < 0.6) { g.fillStyle = `rgba(255,255,255,${Math.pow(1 - d / 0.6, 2.2)})`; g.fillRect(0, 0, W, H); } }
  if (seg.shot.whiteout) { const w = smooth((u - 0.3) / 0.55); g.fillStyle = `rgba(255,255,255,${w})`; g.fillRect(0, 0, W, H); }
  // fade from black at segment start when asked
  if (seg.shot.fadeIn) { const k = 1 - clamp((t - seg.t0) / 0.5); if (k > 0) { g.fillStyle = seg.shot.fadeIn === 'white' ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${k})`; g.fillRect(0, 0, W, H); } }
  if (noText) return;

  // series badge (top)
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '500 34px Oswald'; g.fillStyle = 'rgba(230,225,215,0.78)'; g.fillText((plan.series || 'THE ABANDONED FARMHOUSE').split('').join(' ').replace(/   /g, '   '), W / 2, 150);
  g.font = '64px Anton'; g.fillStyle = '#c8102e'; g.fillText((plan as any).badge || `PART ${plan.part}`, W / 2, 230);
  g.fillStyle = 'rgba(200,16,46,0.8)'; g.fillRect(W / 2 - 90, 250, 180, 4);
  if ((plan as any).recon) { g.font = '500 26px Oswald'; g.fillStyle = 'rgba(230,225,215,0.6)'; g.fillText((plan as any).recon, W / 2, 292); }

  // end card
  const ec = plan.endcard;
  if (t >= ec.t0) {
    const k = clamp((t - ec.t0) / 0.5);
    g.fillStyle = `rgba(0,0,0,${0.72 * k})`; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = k; g.translate(W / 2, H * 0.47); g.scale(1 + (1 - easeOut(k)) * 0.3, 1 + (1 - easeOut(k)) * 0.3);
    g.font = '150px Anton'; g.lineWidth = 16; g.strokeStyle = '#000'; g.fillStyle = '#c8102e';
    const lines = ec.text.split('\n');
    lines.forEach((l, i) => { g.strokeText(l, 0, i * 160); g.fillText(l, 0, i * 160); });
    g.font = '500 50px Oswald'; g.fillStyle = '#eee'; g.fillText(ec.sub, 0, lines.length * 160 + 20);
    g.restore();
    return;
  }
  // captions: big, centred, word chunks, hot words in red
  let cs = chunkCache.get(seg); if (!cs) { cs = chunks(seg.words); chunkCache.set(seg, cs); }
  const c = cs.find((x, i) => t >= x.t0 - 0.05 && (t < (cs![i + 1]?.t0 ?? x.t1 + 0.5) - 0.05));
  if (!c) return;
  const pop = easeOut((t - c.t0 + 0.05) / 0.12);
  g.save(); g.translate(W / 2, H * 0.69); g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
  g.font = '118px Anton'; g.lineJoin = 'round';
  const lines = wrapText(g, c.text.toUpperCase(), W - 140);
  const hot = (seg.hot || []).map((h) => h.toUpperCase());
  lines.forEach((l, i) => {
    const y = (i - (lines.length - 1) / 2) * 128;
    // draw word by word so hot words can be red
    const ws = l.split(' '); const total = g.measureText(l).width; let x = -total / 2;
    for (const w of ws) {
      const ww = g.measureText(w).width; const clean = w.replace(/[^A-Z0-9']/g, '');
      g.lineWidth = 18; g.strokeStyle = 'rgba(0,0,0,0.95)'; g.textAlign = 'left'; g.strokeText(w, x, y);
      g.fillStyle = hot.includes(clean) ? '#ff2a3a' : '#ffffff'; g.fillText(w, x, y);
      x += ww + g.measureText(' ').width;
    }
  });
  g.restore();
}

declare global { interface Window { __setup: (p: Plan) => Promise<boolean>; __frame: (t: number, o?: { noText?: boolean; scale?: number; png?: boolean }) => string; } }

window.__setup = async (p: Plan) => {
  plan = p;
  await Promise.all([document.fonts.load('100px Anton'), document.fonts.load('500 60px Oswald'), document.fonts.load('700 60px Oswald')]);
  gl = document.createElement('canvas'); out = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.05, 300);
  sets = { exterior: new Exterior(), kitchen: new Kitchen(), corridor: new Corridor(), darkroom: new Darkroom(), photo: new Closeup(), bedroom: new Bedroom(), wall: new PhotoWall() };
  const KIT = { std, box, person, glowSprite, canvasTex, mk, boardsTex, wallpaperTex, grassTex, gravelTex, fogSprites, dust, Flashlight, noise1, speckle };
  const ms = makeMotelSets(KIT as any); (sets as any).motel = ms.motel; (sets as any).desk = ms.desk; (sets as any).room = ms.room;
  const cs = makeCooperSets(KIT as any); Object.assign(sets as any, cs);
  KIT_REF = KIT;
  grain = makeGrain();
  return true;
};

window.__frame = (t, o = {}) => {
  const scale = o.scale ?? 1;
  const gw = Math.round(720 * scale), gh = Math.round(1280 * scale);
  if (gl.width !== gw || gl.height !== gh) renderer.setSize(gw, gh, false);
  const { seg, u } = render3D(t);
  out.width = W * scale; out.height = H * scale;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  // shake on stingers: small jolt
  let jx = 0, jy = 0;
  for (const s of seg.shake || []) { const d = t - s; if (d >= 0 && d < 0.35) { const a = (1 - d / 0.35) * 26 * scale; jx = noise1(t * 90, 1) * a; jy = noise1(t * 90, 2) * a; } }
  g.fillStyle = '#000'; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(gl, jx - 20 * scale, jy - 36 * scale, out.width + 40 * scale, out.height + 72 * scale);
  g.save(); g.scale(scale, scale); overlay(g, t, seg, u, !!o.noText); g.restore();
  return o.png ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.92);
};

// ------------------------------------------------------------------ GLB export (for the Jolteon renderer test)
// Sets the shot up at time t, then returns the set as a binary glTF (base64) plus the camera, in three.js Y-up coordinates.
(window as any).__export = async (t: number) => {
  render3D(t);
  const seg = segAt(t); const key = seg.shot.set === 'phone' ? 'photo' : seg.shot.set; const src = sets[key].scene;
  src.updateMatrixWorld(true);
  const aims = new Map<string, THREE.Vector3>(); src.traverse((o: any) => { if (o.isSpotLight) aims.set(o.uuid, o.target.getWorldPosition(new THREE.Vector3())); });
  const root = src.clone(true);
  const fixes: [any, THREE.Vector3][] = []; const ids = [...aims.values()]; let si = 0;
  root.traverse((o: any) => { if (o.isSpotLight) fixes.push([o, ids[si++]]); });
  root.updateMatrixWorld(true);
  for (const [o, to] of fixes) { o.lookAt(to); o.add(o.target); o.target.position.set(0, 0, -1); } // glTF spots shine down their own -Z
  root.traverse((o: any) => {
    if (o.isSprite) { o.visible = false; return; }
    const m = o.material; if (!m || Array.isArray(m)) return;
    if (m.isShaderMaterial) { o.visible = false; return; } // flashlight beam cones: Jolteon draws real light instead
    if (m.transparent && m.opacity < 0.05) { o.visible = false; return; }
    if (m.isMeshBasicMaterial) {
      const lum = m.color.r + m.color.g + m.color.b;
      o.material = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: lum > 0.2 ? m.color : new THREE.Color(0), emissiveMap: m.map || null, emissiveIntensity: lum > 0.2 ? 3 : 0, transparent: m.transparent, opacity: m.opacity, side: m.side });
      if (lum <= 0.2) o.material.color = m.color.clone();
    }
  });
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const exp = new GLTFExporter();
  const buf: ArrayBuffer = await exp.parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 1024 }) as ArrayBuffer;
  let bin = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return { glb: btoa(bin), cam: { pos: camera.position.toArray(), dir: dir.toArray(), fov: camera.fov }, exposure: renderer.toneMappingExposure, fog: (src.fog as any)?.density ?? 0, fogColor: (src.fog as any)?.color?.toArray?.() ?? null, bg: (src.background as any)?.toArray?.() ?? null };
};
