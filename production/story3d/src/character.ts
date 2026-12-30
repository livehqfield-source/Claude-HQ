// Low-poly toon characters with a simple rig (body > hips > spine > neck/arms, legs) and
// expressive faces. Everything is generated from a few colours in cast.json.
import * as THREE from 'three';

export interface Look {
  number?: number; socks?: string; kit2?: string; gloves?: string; beard?: boolean;
  name?: string; build: string; skin: string; hair: string; hairColor: string; top: string; topKind: string;
  legs: string; shoes: string; extra?: string; glow?: string; eyes?: string;
  cape?: string; mask?: string; emblem?: string; emblemColor?: string; emblemBg?: string; glasses?: string; belt?: string;
}
export interface Pose {
  lArmF: number; lArmOut: number; lArmTw: number; lElbow: number;
  rArmF: number; rArmOut: number; rArmTw: number; rElbow: number;
  lLegF: number; lLegOut: number; lKnee: number; rLegF: number; rLegOut: number; rKnee: number;
  spine: number; twist: number; roll: number; headX: number; headY: number; headZ: number;
  hipY: number; pitch: number; bodyRoll: number; lift: number; fwd: number; side: number;
}
export const ZERO: Pose = {
  lArmF: 0, lArmOut: 0.1, lArmTw: 0, lElbow: 0.15, rArmF: 0, rArmOut: 0.1, rArmTw: 0, rElbow: 0.15,
  lLegF: 0, lLegOut: 0.03, lKnee: 0, rLegF: 0, rLegOut: 0.03, rKnee: 0,
  spine: 0, twist: 0, roll: 0, headX: 0, headY: 0, headZ: 0, hipY: 0, pitch: 0, bodyRoll: 0, lift: 0, fwd: 0, side: 0,
};
export type Expr = 'neutral' | 'happy' | 'shock' | 'angry' | 'sad' | 'pain' | 'smirk' | 'determined' | 'dizzy' | 'laugh';

const BUILDS: Record<string, { w: number; h: number; d: number; leg: number; arm: number; head: number }> = {
  slim: { w: 0.9, h: 1.0, d: 0.9, leg: 1.0, arm: 0.95, head: 1.0 },
  mid: { w: 1.0, h: 1.0, d: 1.0, leg: 1.0, arm: 1.0, head: 1.0 },
  big: { w: 1.25, h: 1.06, d: 1.25, leg: 1.04, arm: 1.12, head: 1.02 },
  huge: { w: 1.45, h: 1.12, d: 1.35, leg: 1.06, arm: 1.22, head: 1.0 },
  tall: { w: 1.0, h: 1.12, d: 0.95, leg: 1.16, arm: 1.1, head: 0.96 },
  // realistic proportions (The Underdogs): smaller heads, longer limbs
  ath: { w: 1.0, h: 1.12, d: 0.92, leg: 1.24, arm: 1.16, head: 0.72 },
  athsmall: { w: 0.88, h: 1.0, d: 0.86, leg: 1.1, arm: 1.04, head: 0.71 },
  athbig: { w: 1.25, h: 1.16, d: 1.12, leg: 1.24, arm: 1.2, head: 0.72 },
  athtall: { w: 1.05, h: 1.18, d: 0.95, leg: 1.34, arm: 1.26, head: 0.7 },
  man: { w: 1.12, h: 1.1, d: 1.12, leg: 1.16, arm: 1.12, head: 0.74 },
  kid: { w: 0.72, h: 0.7, d: 0.72, leg: 0.74, arm: 0.72, head: 0.66 },
};

const gradient = (() => {
  const c = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(c, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const matCache = new Map<string, THREE.Material>();
let REAL = false;
/** Realistic mode (The Underdogs): smooth physically-based shading, no outlines, natural eyes. */
export function setRealistic(on: boolean) { REAL = on; matCache.clear(); }
export const isRealistic = () => REAL;
let HUMAN = false;
/** Human mode (The World's Worst Superhero): real proportions, sculpted faces, fingers, smooth hair, skin + fabric shading. */
export function setHuman(on: boolean) { HUMAN = on; matCache.clear(); }
const HB: Record<string, string> = { slim: 'athsmall', mid: 'ath', big: 'athbig', huge: 'athbig', tall: 'athtall' };
let fabricTex: THREE.Texture | null = null, strandTex: THREE.Texture | null = null;
function fabric() {
  if (fabricTex) return fabricTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = 228 + (Math.random() * 20 | 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
  fabricTex = new THREE.CanvasTexture(c); fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping; fabricTex.repeat.set(4, 4); fabricTex.colorSpace = THREE.SRGBColorSpace; return fabricTex;
}
function strands() {
  if (strandTex) return strandTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { const x = Math.random() * 256, v = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.8)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, Math.random() * 256); g.lineTo(x + (Math.random() - 0.5) * 6, Math.random() * 256); g.stroke(); }
  strandTex = new THREE.CanvasTexture(c); strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping; strandTex.colorSpace = THREE.SRGBColorSpace; return strandTex;
}
/** One smooth head surface: skull, jaw, chin, cheekbones, brow ridge and eye sockets. */
function sculptHead(HR: number, kid: boolean) {
  const g = new THREE.SphereGeometry(HR, 72, 54); const p = g.attributes.position; const v = new THREE.Vector3();
  const gauss = (dx: number, dy: number, dz: number, r: number) => Math.exp(-(dx * dx + dy * dy + dz * dz) / (r * r));
  const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(HR); let { x, y, z } = v;
    x *= 0.86; y *= 1.12; z *= 0.98;
    if (z < 0 && y > -0.3) { x *= 1.04; z *= 1.08; y += 0.03; }                 // fuller back of the skull
    const jaw = sm(-0.15, -1.0, y); x *= 1 - (kid ? 0.18 : 0.3) * jaw;             // jaw tapers to the chin
    if (z > 0) z += 0.06 * jaw * sm(0.2, 0.9, z / 0.98);                              // chin forward
    if (y < -0.9) y = -0.9 - (y + 0.9) * 0.6;                                          // flatter under-chin
    const ox = Math.abs(x);
    z += 0.05 * gauss(ox - 0.3, y - 0.3, z - 0.9, 0.28);                               // brow ridge
    z -= 0.07 * gauss(ox - 0.34, y - 0.07, z - 0.92, 0.17);                            // eye sockets
    const ck = gauss(ox - 0.5, y + 0.2, z - 0.72, 0.25); z += 0.035 * ck; x += Math.sign(x) * 0.02 * ck; // cheekbones
    if (z > 0.3) x *= 1 - 0.06 * sm(0.3, 0.95, z) * sm(-0.2, 0.4, y);                // narrower forehead front
    p.setXYZ(i, x * HR, y * HR, z * HR);
  }
  g.computeVertexNormals(); return g;
}
export function skinMat(color: string) {
  const k = 'skin' + color; if (!matCache.has(k)) matCache.set(k, new THREE.MeshPhysicalMaterial({ color, roughness: 0.52, sheen: 0.18, sheenColor: new THREE.Color('#ff9a80'), sheenRoughness: 0.6, clearcoat: 0.06, clearcoatRoughness: 0.6 }));
  return matCache.get(k)!;
}
export function clothMat(color: string) {
  const k = 'cloth' + color; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.88, map: fabric() }));
  return matCache.get(k)!;
}
export function hairMat(color: string) {
  const k = 'hair' + color; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05, map: strands() }));
  return matCache.get(k)!;
}
export function toon(color: string, emissive?: string) {
  const k = color + (emissive || '');
  if (!matCache.has(k)) {
    const m: any = REAL ? new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.0 }) : new THREE.MeshToonMaterial({ color, gradientMap: gradient });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1.6; }
    matCache.set(k, m);
  }
  return matCache.get(k)!;
}
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0b0b12, side: THREE.BackSide });

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, outline = 0.035) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = REAL;
  if (outline > 0 && !REAL) {
    geo.computeBoundingSphere();
    const r = geo.boundingSphere!.radius || 0.1;
    const o = new THREE.Mesh(geo, outlineMat);
    const s = 1 + outline / r;
    o.scale.setScalar(Math.min(s, 1.35));
    o.position.copy(geo.boundingSphere!.center).multiplyScalar(1 - o.scale.x);
    m.add(o);
  }
  return m;
}
const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, Math.max(0.001, len), 3, 8);

export class Character {
  root = new THREE.Group(); // floor position + facing
  body = new THREE.Group(); // pitch/roll/lift pivot at the feet
  hips = new THREE.Group();
  spine = new THREE.Group();
  neck = new THREE.Group();
  head = new THREE.Group();
  lSh = new THREE.Group(); rSh = new THREE.Group(); lEl = new THREE.Group(); rEl = new THREE.Group();
  lHip = new THREE.Group(); rHip = new THREE.Group(); lKn = new THREE.Group(); rKn = new THREE.Group();
  eyes: THREE.Object3D[] = []; pupils: THREE.Mesh[] = []; brows: THREE.Mesh[] = [];
  mouths: Record<string, THREE.Object3D> = {};
  aura?: THREE.Sprite; eyeGlow: THREE.Mesh[] = []; cape?: THREE.Group;
  legLen: number; headTop: number; scale: number; look: Look;
  constructor(public id: string, look: Look) {
    this.look = look;
    const B0 = BUILDS[(HUMAN && HB[look.build]) || look.build] || BUILDS.mid;
    const B = HUMAN ? { ...B0, head: look.build === 'kid' ? 0.6 : 0.5, w: B0.w * 0.94 } : B0;
    const S = 1.0; this.scale = S;
    const skin = HUMAN ? skinMat(look.skin) : toon(look.skin), top = HUMAN ? clothMat(look.top) : toon(look.top), legs = HUMAN ? clothMat(look.legs) : toon(look.legs), shoes = toon(look.shoes);
    const hairM = HUMAN ? hairMat(look.hairColor) : toon(look.hairColor);
    const sleeves = ['tank', 'vest'].includes(look.topKind) ? skin : top;
    const real = B.head < 0.8; const kit = look.topKind === 'kit';
    const thigh = 0.42 * B.leg, shin = 0.4 * B.leg;
    this.legLen = thigh + shin + 0.08;
    this.root.add(this.body); this.body.add(this.hips);
    this.hips.position.y = this.legLen;
    this.hips.add(this.spine);
    // torso
    const tw = 0.24 * B.w, th = 0.42 * B.h, td = 0.17 * B.d;
    if (HUMAN) { // sculpted torso: waist -> chest -> shoulders -> neck
      const prof = [[0.84, -0.06], [0.86, 0.12], [0.9, 0.35], [0.99, 0.6], [1.04, 0.8], [1.03, 0.9], [0.9, 0.98], [0.45, 1.04], [0.0, 1.05]].map(([r, y]) => new THREE.Vector2(r * tw, y * th));
      const torso = mesh(new THREE.LatheGeometry(prof, 28), top, 0); torso.scale.z = td / tw * 1.05; this.spine.add(torso);
      const pelvis = mesh(new THREE.SphereGeometry(tw * 0.9, 24, 14), legs, 0); pelvis.scale.set(1, 0.55, td / tw); pelvis.position.y = 0.0; this.spine.add(pelvis);
      for (let i = 0; i < 2; i++) { const seam = mesh(new THREE.TorusGeometry(tw * (0.86 - i * 0.02), 0.006, 4, 28), clothMat(shade(look.top, -0.12)), 0); seam.rotation.x = Math.PI / 2; seam.scale.y = td / tw; seam.position.y = i ? th * 0.02 : -th * 0.04; this.spine.add(seam); }
    } else {
    const torso = mesh(cap(tw, th * 0.55), top); torso.scale.set(1, 1, td / tw); torso.position.y = th * 0.55; this.spine.add(torso);
    const pelvis = mesh(cap(tw * 0.92, 0.04), legs); pelvis.scale.set(1, 0.9, td / tw); pelvis.position.y = 0.02; this.spine.add(pelvis);
    }
    if (look.topKind === 'hoodie') {
      if (HUMAN) { const hood = mesh(new THREE.SphereGeometry(tw * 0.62, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), top, 0); hood.rotation.x = -1.9; hood.scale.set(1.05, 0.7, 0.85); hood.position.set(0, th * 0.93, -td * 0.75); this.spine.add(hood);
        const col = mesh(new THREE.TorusGeometry(tw * 0.42, 0.03, 8, 24), top, 0); col.rotation.x = Math.PI / 2; col.scale.y = 0.8; col.position.set(0, th * 1.0, -0.01); this.spine.add(col); }
      else { const hood = mesh(new THREE.TorusGeometry(0.13 * B.w, 0.06, 6, 12), top, 0.02); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, th + 0.12, -0.05); this.spine.add(hood); }
      const pocket = mesh(new THREE.BoxGeometry(tw * 1.1, 0.1, 0.02), toon(shade(look.top, -0.18)), 0); pocket.position.set(0, th * 0.35, td + 0.01); this.spine.add(pocket);
      for (const sx of [-1, 1]) { const st = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 4), toon('#f2f2f2'), 0); st.position.set(sx * 0.05, th * 0.95, td + 0.03); this.spine.add(st); }
    }
    if (look.topKind === 'varsity') {
      const band = mesh(new THREE.CylinderGeometry(tw * 1.02, tw * 1.02, 0.06, 10), toon('#f4f0e6'), 0); band.scale.z = td / tw; band.position.y = 0.12; this.spine.add(band);
      const letter = mesh(new THREE.BoxGeometry(0.1, 0.12, 0.02), toon('#f4f0e6'), 0); letter.position.set(-0.1, th * 0.75, td + 0.01); this.spine.add(letter);
    }
    if (look.topKind === 'vest') {
      const stripe = mesh(new THREE.BoxGeometry(tw * 2.05, 0.05, td * 2.05), toon('#e8e8e8'), 0); stripe.position.y = th * 0.5; this.spine.add(stripe);
    }
    if (look.topKind === 'suit' || look.topKind === 'coat') {
      const shirt = mesh(new THREE.BoxGeometry(0.08, th * 0.5, 0.02), toon(look.glow && look.topKind === 'suit' && look.build === 'slim' ? look.glow : '#e9e9ef', look.build === 'slim' ? look.glow : undefined), 0);
      shirt.position.set(0, th * 0.82, td + 0.005); if (!(HUMAN && look.topKind === 'coat')) this.spine.add(shirt);
      if (look.topKind === 'coat') { const tail = mesh(new THREE.CylinderGeometry(tw * 1.05, tw * 1.2, 0.45, 8, 1, true), top, 0.02); tail.scale.z = td / tw; tail.position.y = -0.12; this.spine.add(tail); }
    }
    if (look.glow) {
      const trim = mesh(new THREE.TorusGeometry(tw * 1.0, 0.012, 4, 16), toon(look.glow, look.glow), 0); trim.rotation.x = Math.PI / 2; trim.scale.y = td / tw; trim.position.y = th * 0.95; this.spine.add(trim);
    }
    if (look.extra === 'backpack') {
      const bp = mesh(new THREE.BoxGeometry(0.32, 0.36, 0.14), toon('#f0a020'), 0.025); bp.position.set(0, th * 0.62, -td - 0.07); this.spine.add(bp);
      for (const sx of [-1, 1]) { const strap = mesh(new THREE.BoxGeometry(0.04, 0.42, 0.03), toon('#2a2a2a'), 0); strap.position.set(sx * 0.12, th * 0.75, td * 0.95); strap.rotation.x = -0.1; this.spine.add(strap); }
    }
    if (kit && look.number !== undefined) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
      g.font = 'bold 96px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = look.kit2 || '#fff'; g.fillStyle = look.kit2 || '#fff'; g.fillText(String(look.number), 64, 70);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const nm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), nm); back.position.set(0, th * 0.62, -td - 0.012); back.rotation.y = Math.PI; this.spine.add(back);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), nm); front.position.set(-0.08, th * 0.82, td + 0.012); this.spine.add(front);
      const collar = mesh(new THREE.TorusGeometry(0.075, 0.018, 4, 12), toon(look.kit2 || '#fff'), 0); collar.rotation.x = Math.PI / 2; collar.position.y = th + 0.05; this.spine.add(collar);
    }
    if (look.emblem) { // chest emblem: a disc with a letter / symbol
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
      g.fillStyle = look.emblemBg || '#ffd23a'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
      g.lineWidth = 6; g.strokeStyle = look.emblemColor || '#111'; g.stroke();
      g.font = 'bold 84px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = look.emblemColor || '#111'; g.fillText(look.emblem, 64, 70);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const em = new THREE.Mesh(new THREE.CircleGeometry(0.085 * B.w, 24), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); em.position.set(0, th * 0.74, HUMAN ? td * 1.12 + 0.006 : td + 0.014); this.spine.add(em);
    }
    if (look.belt) { const bl = mesh(new THREE.CylinderGeometry(tw * 1.03, tw * 1.03, 0.06, 12), toon(look.belt), 0); bl.scale.z = td / tw; bl.position.y = 0.06; this.spine.add(bl);
      const bk = mesh(new THREE.BoxGeometry(0.07, 0.06, 0.02), toon('#ffd23a', '#5a4a00'), 0); bk.position.set(0, 0.06, td + 0.012); this.spine.add(bk); }
    if (look.cape) { // pivot at the shoulder blades; scene.ts swings it per pose
      this.cape = new THREE.Group(); this.cape.position.set(0, th * 0.98, -td * 0.92); this.spine.add(this.cape);
      const len = th + thigh * 1.25; const cg = new THREE.PlaneGeometry(tw * 2.3, len, 1, 4); cg.translate(0, -len / 2, 0);
      const pos = cg.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) * (1 + (-y / len) * 0.35)); }
      cg.computeVertexNormals();
      const cm = REAL ? new THREE.MeshStandardMaterial({ color: look.cape, roughness: 0.6, side: THREE.DoubleSide }) : new THREE.MeshToonMaterial({ color: look.cape, gradientMap: gradient, side: THREE.DoubleSide });
      const cmesh = new THREE.Mesh(cg, cm); cmesh.castShadow = true; this.cape.add(cmesh);
      const clasp = mesh(new THREE.CylinderGeometry(tw * 1.05, tw * 1.08, 0.05, 12, 1, true), toon(look.cape), 0); clasp.scale.z = td / tw; clasp.position.y = th * 0.98; this.spine.add(clasp);
    }
    // neck + head
    this.neck.position.y = th + (HUMAN ? 0.03 : 0.08); this.spine.add(this.neck);
    let HR: number, F: number;
    if (HUMAN) { HR = 0.24 * B.head; F = HR / 0.24; this.buildHumanHead(look, B, HR, skin); }
    else {
    const neckM = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6), skin, 0.02); neckM.position.y = 0.02; this.neck.add(neckM);
    this.head.position.y = 0.24 * B.head; this.neck.add(this.head);
    HR = 0.24 * B.head;
    const headM = mesh(new THREE.SphereGeometry(HR, REAL ? 24 : 14, REAL ? 18 : 11), skin, 0.03); headM.scale.set(1, REAL && B.head < 0.8 ? 1.16 : 1.08, REAL && B.head < 0.8 ? 1.04 : 1); this.head.add(headM);
    if (REAL && B.head < 0.8) { const jaw = mesh(new THREE.SphereGeometry(HR * 0.72, 16, 12), skin, 0); jaw.position.set(0, -HR * 0.42, HR * 0.18); jaw.scale.set(1.05, 0.75, 1.0); this.head.add(jaw); }
    F = HR / 0.24;
    for (const sx of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(0.05 * F, 6, 5), skin, 0.015); ear.position.set(sx * HR * 0.98, 0, 0); ear.scale.set(0.6, 1, 1); this.head.add(ear); }
    const nose = mesh(new THREE.SphereGeometry(0.035 * F, 6, 5), toon(shade(look.skin, -0.08)), 0); nose.position.set(0, -0.03 * F, HR * 0.98); if (real) nose.scale.set(0.9, 1.1, 1.3); this.head.add(nose);
    // eyes
    const eyeWhite = new THREE.MeshBasicMaterial({ color: '#d9d6cf' }); const pupilM = new THREE.MeshBasicMaterial({ color: look.eyes ? look.eyes : '#15100c' });
    for (const sx of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sx * 0.085 * F, 0.04 * F, HR * 0.9); e.scale.setScalar(F * (real ? (REAL ? 0.6 : 0.8) : 1)); this.head.add(e);
      const w = mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeWhite, 0.012); w.scale.set(0.85, REAL && real ? 0.78 : 1.15, 0.5); e.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), pupilM); p.position.set(0, -0.005, 0.03); p.scale.set(1, 1.2, 0.5); if (REAL && real) p.scale.set(1.25, 1.25, 0.5); e.add(p);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 4), new THREE.MeshBasicMaterial({ color: '#cfcfcf' })); hl.position.set(0.012, 0.018, 0.045); e.add(hl);
      this.eyes.push(e); this.pupils.push(p);
      if (look.eyes) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: look.eyes, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.z = 0.04; e.add(g); this.eyeGlow.push(g); }
      const brow = mesh(new THREE.BoxGeometry(0.1, 0.022, 0.03), toon(look.hair === 'bald' ? shade(look.skin, -0.35) : look.hairColor), 0);
      brow.position.set(sx * 0.085 * F, 0.13 * F, HR * 0.93); brow.scale.setScalar(F); this.head.add(brow); this.brows.push(brow);
    }
    // mouths
    const mouthM = new THREE.MeshBasicMaterial({ color: '#3a1010' });
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.016, 0.02), mouthM);
    const open = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mouthM); open.scale.set(1, 1.2, 0.4);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 4, 10, Math.PI), mouthM); smile.rotation.z = Math.PI;
    const frown = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10, Math.PI), mouthM);
    const grin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mouthM); grin.scale.set(1.1, 1, 0.4);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#fff' })); teeth.position.y = -0.008; grin.add(teeth);
    const smirk = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 8, Math.PI * 0.6), mouthM); smirk.rotation.z = Math.PI * 1.2;
    Object.entries({ line, open, smile, frown, grin, smirk }).forEach(([k, m]) => { m.position.add(new THREE.Vector3(0, -0.11 * F, HR * 0.93)); m.scale.multiplyScalar(F * (real ? 0.85 : 1)); this.head.add(m); this.mouths[k] = m; });
    frown.position.y = -0.135 * F; smirk.position.x = 0.02 * F;
    }
    if (look.beard && !HUMAN) { const bd = mesh(new THREE.SphereGeometry(HR * 0.8, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), toon(look.hairColor === '#000' ? '#888' : '#9a9a9a'), 0.01); bd.position.set(0, -0.02, HR * 0.22); bd.scale.set(1.12, 1.05, 0.95); this.head.add(bd); }
    // hair
    if (HUMAN) buildHairHuman(this.head, look, HR, hairM); else buildHair(this.head, look, HR, hairM);
    if (look.mask && HUMAN) { // domino mask hugging the eyes + strap
      const mm = toon(look.mask);
      for (const ey of this.eyes) { const ring = mesh(new THREE.TorusGeometry(HR * 0.17, HR * 0.075, 10, 24), mm, 0); ring.position.copy(ey.position).add(new THREE.Vector3(0, HR * 0.01, HR * 0.01)); ring.scale.set(1.35, 0.95, 0.55); this.head.add(ring); }
      const br = mesh(new THREE.BoxGeometry(HR * 0.3, HR * 0.14, HR * 0.08), mm, 0); br.position.set(0, HR * 0.1, HR * 0.86); this.head.add(br);
      const strap = mesh(new THREE.TorusGeometry(HR * 0.93, HR * 0.05, 8, 40), mm, 0); strap.rotation.x = Math.PI / 2; strap.position.set(0, HR * 0.08, -HR * 0.02); strap.scale.set(0.95, 1.02, 1); this.head.add(strap);
    } else if (look.mask) { // domino eye mask
      const mk2 = mesh(new THREE.SphereGeometry(HR * 1.025, 20, 8, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.36, Math.PI * 0.16), toon(look.mask), 0); mk2.rotation.y = 0; mk2.scale.set(1, REAL && B.head < 0.8 ? 1.16 : 1.08, 1.02); this.head.add(mk2);
      // keep the eyes visible in front of the mask
      this.eyes.forEach((ey) => (ey.position.z += HR * 0.08));
    }
    if (look.glasses && HUMAN) {
      const gm = toon(look.glasses);
      for (const ey of this.eyes) { const rim = mesh(new THREE.TorusGeometry(HR * 0.22, HR * 0.025, 6, 24), gm, 0); rim.position.copy(ey.position).add(new THREE.Vector3(0, 0, HR * 0.16)); rim.scale.set(1.15, 0.9, 1); this.head.add(rim); }
      const br = mesh(new THREE.BoxGeometry(HR * 0.22, HR * 0.03, HR * 0.03), gm, 0); br.position.set(0, HR * 0.1, HR * 0.93); this.head.add(br);
    } else if (look.glasses) {
      const gm = toon(look.glasses);
      for (const sx of [-1, 1]) { const rim = mesh(new THREE.TorusGeometry(0.045 * F, 0.008 * F, 5, 16), gm, 0); rim.position.set(sx * 0.085 * F, 0.04 * F, HR * 0.99); this.head.add(rim); }
      const br = mesh(new THREE.BoxGeometry(0.05 * F, 0.008 * F, 0.008 * F), gm, 0); br.position.set(0, 0.05 * F, HR * 1.0); this.head.add(br);
    }
    // arms
    const armR = 0.065 * Math.sqrt(B.w), ua = 0.3 * B.arm, fa = 0.28 * B.arm;
    for (const [sh, el, sx] of [[this.lSh, this.lEl, 1], [this.rSh, this.rEl, -1]] as [THREE.Group, THREE.Group, number][]) {
      sh.position.set(sx * (tw + armR * 0.6), th * 0.96, 0); sh.rotation.order = 'ZYX'; this.spine.add(sh);
      if (HUMAN) {
        const sl = sleeves; const long = ['hoodie', 'jacket', 'suit', 'coat', 'varsity', 'track'].includes(look.topKind); const fm = long ? top : skin;
        sh.position.set(sx * (tw * 0.9 + armR * 0.55), th * 0.9, 0); sh.add(mesh(new THREE.SphereGeometry(armR * 1.08, 18, 12), sl, 0));
        const u = mesh(new THREE.CylinderGeometry(armR * 1.12, armR * 0.86, ua, 18), sl, 0); u.position.y = -ua / 2; sh.add(u);
        el.position.y = -ua; sh.add(el);
        el.add(mesh(new THREE.SphereGeometry(armR * 0.87, 16, 10), long ? top : skin, 0));
        const f = mesh(new THREE.CylinderGeometry(armR * 0.86, armR * 0.6, fa, 18), fm, 0); f.position.y = -fa / 2; el.add(f);
        if (long) { const cuff = mesh(new THREE.CylinderGeometry(armR * 0.66, armR * 0.66, 0.04, 16), clothMat(shade(look.top, -0.1)), 0); cuff.position.y = -fa + 0.03; el.add(cuff); }
        el.add(this.makeHand(look.gloves ? toon(look.gloves) : skin, armR, fa, sx));
        continue;
      }
      const shoulder = mesh(new THREE.SphereGeometry(armR * 1.3, 8, 6), sleeves === skin ? skin : top, 0.02); sh.add(shoulder);
      const u = mesh(cap(armR, ua - armR), sleeves); u.position.y = -ua / 2; sh.add(u);
      el.position.y = -ua; sh.add(el);
      const f = mesh(cap(armR * 0.9, fa - armR), ['hoodie', 'jacket', 'suit', 'coat', 'varsity', 'track'].includes(look.topKind) ? top : skin);
      if (kit) { const cuff = mesh(new THREE.CylinderGeometry(armR * 1.12, armR * 1.12, 0.05, 8), toon(look.kit2 || '#ffffff'), 0); cuff.position.y = -ua * 0.55; sh.add(cuff); } f.position.y = -fa / 2; el.add(f);
      if (look.topKind === 'varsity') { const cuff = mesh(new THREE.CylinderGeometry(armR * 0.95, armR * 0.95, 0.04, 8), toon('#f4f0e6'), 0); cuff.position.y = -fa + 0.04; el.add(cuff); }
      const hand = mesh(new THREE.SphereGeometry(armR * (look.gloves ? 1.5 : 1.25), 8, 6), look.gloves ? toon(look.gloves) : skin, 0.02); hand.position.y = -fa - 0.02; el.add(hand);
    }
    // legs
    const legR = 0.085 * Math.sqrt(B.w);
    for (const [hp, kn, sx] of [[this.lHip, this.lKn, 1], [this.rHip, this.rKn, -1]] as [THREE.Group, THREE.Group, number][]) {
      hp.position.set(sx * tw * 0.5, 0, 0); hp.rotation.order = 'ZYX'; this.hips.add(hp);
      if (HUMAN) {
        const tm = mesh(new THREE.CylinderGeometry(legR * 1.18, legR * 0.84, thigh, 18), legs, 0); tm.position.y = -thigh / 2; hp.add(tm);
        hp.add(mesh(new THREE.SphereGeometry(legR * 1.16, 18, 12), legs, 0));
        kn.position.y = -thigh; hp.add(kn);
        const lowM = look.socks ? clothMat(look.socks) : legs;
        kn.add(mesh(new THREE.SphereGeometry(legR * 0.86, 16, 10), lowM, 0));
        const sm = mesh(new THREE.CylinderGeometry(legR * 0.86, legR * 0.62, shin, 18), lowM, 0); sm.position.y = -shin / 2; kn.add(sm);
        const hem = mesh(new THREE.CylinderGeometry(legR * 0.7, legR * 0.72, 0.05, 16), look.socks ? lowM : clothMat(shade(look.legs, -0.08)), 0); hem.position.y = -shin + 0.03; kn.add(hem);
        const shoe = mesh(new THREE.CapsuleGeometry(legR * 0.72, 0.17, 6, 14), shoes, 0); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.05, 1, 0.62); shoe.position.set(0, -shin - 0.035, 0.06); kn.add(shoe);
        const sole = mesh(new THREE.CapsuleGeometry(legR * 0.76, 0.17, 6, 14), toon(look.shoes === '#f2f2f2' ? '#d8d8d8' : '#f2f2f2'), 0); sole.rotation.x = Math.PI / 2; sole.scale.set(1.08, 1.02, 0.22); sole.position.set(0, -shin - 0.07, 0.06); kn.add(sole);
        continue;
      }
      const tm = mesh(cap(legR, thigh - legR), legs); tm.position.y = -thigh / 2; hp.add(tm);
      kn.position.y = -thigh; hp.add(kn);
      const sm = mesh(cap(legR * 0.9, shin - legR), look.socks ? toon(look.socks) : legs);
      if (kit) { const knee = mesh(new THREE.SphereGeometry(legR * 0.95, 8, 6), skin, 0.0); knee.position.y = 0.0; kn.add(knee); const thighSkin = mesh(cap(legR * 0.92, thigh * 0.3), skin, 0.0); thighSkin.position.y = -thigh * 0.78; hp.add(thighSkin); } sm.position.y = -shin / 2; kn.add(sm);
      const foot = mesh(new THREE.BoxGeometry(legR * 2.1, 0.09, 0.26), shoes, 0.02); foot.position.set(0, -shin - 0.03, 0.05); kn.add(foot);
      const sole = mesh(new THREE.BoxGeometry(legR * 2.15, 0.03, 0.27), toon('#f5f5f5'), 0); sole.position.set(0, -shin - 0.075, 0.05); kn.add(sole);
    }
    this.headTop = this.legLen + th + 0.08 + 0.24 * B.head + HR * 1.4;
    // aura (shown during power moments)
    const auraTex = radialTexture(look.glow || '#ffd23a');
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.aura.scale.set(2.6, 3.4, 1); this.aura.position.y = 1.1; this.root.add(this.aura);
  }

  makeHand(m: THREE.Material, armR: number, fa: number, sx: number) {
    const h = new THREE.Group(); h.position.y = -fa - 0.012;
    const palm = mesh(new THREE.SphereGeometry(armR * 0.95, 16, 12), m, 0); palm.scale.set(0.48, 1.2, 0.95); palm.position.y = -armR * 0.75; h.add(palm);
    for (let i = 0; i < 4; i++) { const len = armR * (i === 1 || i === 2 ? 1.15 : 0.95); const fg = mesh(new THREE.CapsuleGeometry(armR * 0.18, len, 4, 8), m, 0);
      fg.position.set(sx * armR * 0.08, -armR * 1.6 - len * 0.42, (i - 1.5) * armR * 0.4); fg.rotation.z = sx * 0.3; h.add(fg); }
    const th = mesh(new THREE.CapsuleGeometry(armR * 0.2, armR * 0.7, 4, 8), m, 0); th.position.set(sx * armR * 0.25, -armR * 1.0, armR * 0.72); th.rotation.set(-0.55, 0, sx * 0.25); h.add(th);
    return h;
  }
  lids: THREE.Mesh[] = [];
  buildHumanHead(look: Look, B: any, HR: number, skin: THREE.Material) {
    const neckM = mesh(new THREE.CylinderGeometry(HR * 0.5, HR * 0.58, 0.15, 18), skin, 0); neckM.position.y = 0.0; this.neck.add(neckM);
    this.head.position.y = HR * 0.85; this.neck.add(this.head);
    const head = mesh(sculptHead(HR, look.build === 'kid'), skin, 0); this.head.add(head);
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(HR * 0.24, 16, 12), skin, 0); ear.position.set(sx * HR * 0.86, -HR * 0.04, -HR * 0.04); ear.scale.set(0.32, 1.05, 0.68); ear.rotation.y = sx * 0.3; this.head.add(ear);
      const inner = mesh(new THREE.SphereGeometry(HR * 0.13, 12, 8), toon(shade(look.skin, -0.12)), 0); inner.position.set(sx * HR * 0.93, -HR * 0.04, -HR * 0.02); inner.scale.set(0.22, 0.9, 0.6); this.head.add(inner);
    }
    // nose: bridge + tip + wings
    const noseM = skinMat(shade(look.skin, -0.02));
    const bridge = mesh(new THREE.CapsuleGeometry(HR * 0.09, HR * 0.32, 4, 12), noseM, 0); bridge.position.set(0, -HR * 0.05, HR * 0.92); bridge.rotation.x = -0.35; this.head.add(bridge);
    const tip = mesh(new THREE.SphereGeometry(HR * 0.13, 16, 12), noseM, 0); tip.position.set(0, -HR * 0.27, HR * 1.02); tip.scale.set(1.05, 0.9, 0.9); this.head.add(tip);
    for (const sx of [-1, 1]) { const w = mesh(new THREE.SphereGeometry(HR * 0.09, 12, 8), noseM, 0); w.position.set(sx * HR * 0.12, -HR * 0.3, HR * 0.93); this.head.add(w);
      const nos = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#2a1410' })); nos.position.set(sx * HR * 0.07, -HR * 0.36, HR * 0.97); this.head.add(nos); }
    // eyes: sclera, coloured iris, pupil, catch-light, upper lid + lash line
    const white = new THREE.MeshStandardMaterial({ color: '#ece8e2', roughness: 0.25 });
    const irisC = look.eyes || (['#5a3a22', '#3a2414', '#4a6a8a', '#6a5a2a'][Math.floor((look.skin.charCodeAt(2) + look.hairColor.charCodeAt(3)) % 4)]);
    const lidM = skinMat(shade(look.skin, -0.04));
    for (const sx of [-1, 1]) {
      
      const e = new THREE.Group(); e.position.set(sx * HR * 0.34, HR * 0.07, HR * 0.8); this.head.add(e);
      const w = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.16, 20, 14), white); w.scale.set(1.25, 0.8, 0.62); e.add(w);
      const iris = new THREE.Mesh(new THREE.CircleGeometry(HR * 0.088, 24), new THREE.MeshStandardMaterial({ color: irisC, roughness: 0.3 })); iris.position.z = HR * 0.1; e.add(iris);
      const p = new THREE.Mesh(new THREE.CircleGeometry(HR * 0.042, 18), new THREE.MeshBasicMaterial({ color: '#08060a' })); p.position.z = HR * 0.102; e.add(p);
      const hl = new THREE.Mesh(new THREE.CircleGeometry(HR * 0.016, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hl.position.set(HR * 0.03, HR * 0.03, HR * 0.104); e.add(hl);
      if (look.eyes) { const g = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.09, 8, 6), new THREE.MeshBasicMaterial({ color: look.eyes, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.z = HR * 0.09; e.add(g); this.eyeGlow.push(g); }
      this.eyes.push(e); this.pupils.push(p as any);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.175, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), lidM); lid.scale.set(1.25, 0.85, 0.7); lid.position.copy(e.position); lid.rotation.x = -0.5; this.head.add(lid); this.lids.push(lid);
      const lash = new THREE.Mesh(new THREE.TorusGeometry(HR * 0.19, HR * 0.014, 4, 16, Math.PI), new THREE.MeshBasicMaterial({ color: '#1a120c' })); lash.position.copy(e.position).add(new THREE.Vector3(0, -HR * 0.005, HR * 0.03)); lash.scale.set(1.0, 0.55, 1); this.head.add(lash);
      const brow = mesh(new THREE.CapsuleGeometry(HR * 0.04, HR * 0.3, 4, 8), hairMat(look.hair === 'bald' ? shade(look.skin, -0.35) : shade(look.hairColor, -0.05)), 0);
      brow.rotation.z = Math.PI / 2; brow.position.set(sx * HR * 0.33, HR * 0.32, HR * 0.95); brow.scale.set(1, 1, 0.6); this.head.add(brow); this.brows.push(brow);
    }
    // mouth shapes in lip colour, dark interior for open ones
    const lip = new THREE.MeshStandardMaterial({ color: new THREE.Color(shade(look.skin, -0.14)).lerp(new THREE.Color('#a04840'), 0.25), roughness: 0.45 });
    const dark = new THREE.MeshBasicMaterial({ color: '#2a0e0c' });
    const Y = -HR * 0.56, Z = HR * 0.9;
    const lipPair = (curve: number) => { const g = new THREE.Group();
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(HR * 0.035, HR * 0.3, 4, 10), lip); up.rotation.z = Math.PI / 2; up.position.y = HR * 0.03; up.scale.set(1, 1, 0.5); g.add(up);
      const lo = new THREE.Mesh(new THREE.CapsuleGeometry(HR * 0.045, HR * 0.24, 4, 10), lip); lo.rotation.z = Math.PI / 2; lo.position.y = -HR * 0.035; lo.scale.set(1, 1, 0.5); g.add(lo);
      const ln = new THREE.Mesh(new THREE.TorusGeometry(HR * 1.2, HR * 0.012, 4, 24, 0.34), dark); ln.rotation.z = curve > 0 ? Math.PI * 1.5 - 0.17 : Math.PI * 0.5 - 0.17; ln.position.y = curve > 0 ? HR * 1.2 - HR * Math.abs(curve) * 0.0 : -HR * 1.2; if (curve === 0) { ln.rotation.z = 0; ln.scale.set(0.001, 1, 1); }
      const flat = new THREE.Mesh(new THREE.BoxGeometry(HR * 0.4, HR * 0.022, HR * 0.02), dark); flat.position.z = HR * 0.03; g.add(flat);
      g.rotation.z = 0; return g; };
    const line = lipPair(0);
    const smile = lipPair(0); smile.children.forEach((c) => {}); smile.scale.set(1.12, 1, 1); (smile.children[2] as THREE.Mesh).scale.set(1, 1.6, 1);
    const smileCurve = new THREE.Mesh(new THREE.TorusGeometry(HR * 0.22, HR * 0.022, 6, 18, Math.PI * 0.75), dark); smileCurve.rotation.z = Math.PI + Math.PI * 0.125; smileCurve.position.set(0, HR * 0.17, HR * 0.035); smile.add(smileCurve); (smile.children[2] as THREE.Mesh).visible = false;
    const frown = lipPair(0); const fc = new THREE.Mesh(new THREE.TorusGeometry(HR * 0.22, HR * 0.02, 6, 18, Math.PI * 0.6), dark); fc.rotation.z = Math.PI * 0.2; fc.position.set(0, -HR * 0.19, HR * 0.035); frown.add(fc); (frown.children[2] as THREE.Mesh).visible = false;
    const smirk = lipPair(0); smirk.rotation.z = 0.12; smirk.position.x = HR * 0.02;
    const open = new THREE.Group(); const hole = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.15, 16, 12), dark); hole.scale.set(1.1, 1.0, 0.35); open.add(hole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(HR * 0.16, HR * 0.04, 8, 20), lip); ring.scale.set(1.1, 1.0, 0.6); open.add(ring);
    const grin = new THREE.Group(); const gh = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.2, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dark); gh.scale.set(1.15, 0.8, 0.35); grin.add(gh);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(HR * 0.38, HR * 0.07, HR * 0.03), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.3 })); teeth.position.set(0, -HR * 0.03, HR * 0.04); grin.add(teeth);
    const gl = new THREE.Mesh(new THREE.TorusGeometry(HR * 0.21, HR * 0.035, 6, 20, Math.PI), lip); gl.rotation.z = Math.PI; gl.scale.set(1.12, 0.85, 0.5); grin.add(gl);
    const gu = new THREE.Mesh(new THREE.CapsuleGeometry(HR * 0.035, HR * 0.36, 4, 10), lip); gu.rotation.z = Math.PI / 2; gu.scale.set(1, 1, 0.5); gu.position.y = HR * 0.01; grin.add(gu);
    Object.entries({ line, open, smile, frown, grin, smirk }).forEach(([k, m]) => { m.position.add(new THREE.Vector3(0, Y, Z)); this.head.add(m); this.mouths[k] = m; });
    if (look.beard) { // walrus moustache (human mode)
      const mm = hairMat(look.hairColor);
      for (const sx of [-1, 1]) { const mu = mesh(new THREE.CapsuleGeometry(HR * 0.075, HR * 0.22, 6, 12), mm, 0); mu.rotation.z = Math.PI / 2 + sx * 0.35; mu.position.set(sx * HR * 0.14, -HR * 0.44, HR * 0.97); mu.scale.set(1, 1, 0.7); this.head.add(mu); }
    }
  }
  apply(p: Pose, expr: Expr, blink: number, look: [number, number] = [0, 0]) {
    this.body.rotation.set(p.pitch, 0, p.bodyRoll);
    this.body.position.set(p.side, p.lift, p.fwd);
    this.hips.position.y = this.legLen + p.hipY;
    this.spine.rotation.set(p.spine, p.twist, p.roll);
    this.neck.rotation.set(p.headX, p.headY, p.headZ);
    this.lSh.rotation.set(-p.lArmF, p.lArmTw, p.lArmOut); this.rSh.rotation.set(-p.rArmF, -p.rArmTw, -p.rArmOut);
    this.lEl.rotation.set(-p.lElbow, 0, 0); this.rEl.rotation.set(-p.rElbow, 0, 0);
    this.lHip.rotation.set(-p.lLegF, 0, p.lLegOut); this.rHip.rotation.set(-p.rLegF, 0, -p.rLegOut);
    this.lKn.rotation.set(p.lKnee, 0, 0); this.rKn.rotation.set(p.rKnee, 0, 0);
    // face
    const E: Record<Expr, { brow: number; browY: number; mouth: string; eye: number; pupil: number }> = {
      neutral: { brow: 0, browY: 0, mouth: 'line', eye: 1, pupil: 1 },
      happy: { brow: -0.1, browY: 0.01, mouth: 'smile', eye: 0.9, pupil: 1 },
      laugh: { brow: -0.15, browY: 0.02, mouth: 'grin', eye: 0.35, pupil: 1 },
      shock: { brow: -0.25, browY: 0.035, mouth: 'open', eye: 1.25, pupil: 0.7 },
      angry: { brow: 0.45, browY: -0.015, mouth: 'frown', eye: 0.85, pupil: 1 },
      sad: { brow: -0.4, browY: 0.0, mouth: 'frown', eye: 0.8, pupil: 1.05 },
      pain: { brow: -0.35, browY: -0.01, mouth: 'open', eye: 0.25, pupil: 1 },
      smirk: { brow: 0.2, browY: 0, mouth: 'smirk', eye: 0.75, pupil: 1 },
      determined: { brow: 0.3, browY: -0.01, mouth: 'line', eye: 0.9, pupil: 1 },
      dizzy: { brow: -0.2, browY: 0, mouth: 'open', eye: 0.12, pupil: 1 },
    };
    const e = E[expr] || E.neutral;
    if (this.lids.length) {
      const HRh = (this.lids[0].geometry as any).parameters.radius / 0.175;
      this.brows.forEach((b, i) => { const sx = i === 0 ? -1 : 1; b.rotation.z = Math.PI / 2 - sx * e.brow * 0.6; b.position.y = HRh * (0.32 + e.browY * 3); });
      const open = Math.min(1.1, e.eye) * (1 - blink);
      this.lids.forEach((l) => { l.rotation.x = 1.35 - open * 1.85; });
      this.eyes.forEach((ey) => { ey.scale.y = Math.max(0.15, Math.min(1, 0.35 + open * 0.7)); });
      for (const [k, m] of Object.entries(this.mouths)) m.visible = k === e.mouth;
      return;
    }
    this.brows.forEach((b, i) => { const sx = i === 0 ? -1 : 1; b.rotation.z = -sx * e.brow; b.position.y = 0.13 + e.browY; });
    this.eyes.forEach((ey) => { ey.scale.y = ey.scale.x * Math.max(0.08, e.eye * (1 - blink)); });
    this.pupils.forEach((pu) => { const k = REAL && this.legLen > 0.95 ? 1.25 : 1; pu.scale.set(e.pupil * k, (REAL && this.legLen > 0.95 ? 1.25 : 1.2) * e.pupil, 0.5); pu.position.x = look[0] * 0.012; pu.position.y = -0.005 + look[1] * 0.01; });
    for (const [k, m] of Object.entries(this.mouths)) m.visible = k === e.mouth;
  }
}

function buildHair(head: THREE.Group, look: Look, HR: number, m: THREE.Material) {
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], o = 0.02, mat = m) => {
    const h = mesh(g, mat, o); h.position.set(x, y, z); h.scale.set(...s); head.add(h); return h;
  };
  const r = rngLocal(look.hairColor.length * 7 + HR * 1000);
  switch (look.hair) {
    case 'curly':
      add(new THREE.SphereGeometry(HR * 1.02, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), 0, 0.04, -0.01, [1.04, 1.1, 1.04]);
      for (let i = 0; i < 22; i++) {
        const a = r() * Math.PI * 2, el = 0.15 + r() * 0.75;
        const v = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
        if (v.z > 0.55 && v.y < 0.55) continue;
        add(new THREE.IcosahedronGeometry(HR * (0.26 + r() * 0.08), 0), v.x * HR * 1.0, v.y * HR * 1.05 + 0.04, v.z * HR * 1.0, [1, 1, 1], 0.012);
      }
      break;
    case 'ponytail':
      add(new THREE.SphereGeometry(HR * 1.04, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.03, -0.01, [1.03, 1.08, 1.05]);
      add(new THREE.SphereGeometry(HR * 0.3, 8, 6), 0, 0.12, -HR * 1.0);
      add(new THREE.CapsuleGeometry(HR * 0.2, HR * 1.2, 3, 8), 0, -0.12, -HR * 1.15, [1, 1, 0.9]).rotation.x = 0.35;
      add(new THREE.BoxGeometry(HR * 1.5, HR * 0.3, HR * 0.4), 0, HR * 0.72, HR * 0.55).rotation.x = -0.5;
      break;
    case 'buzz':
      add(new THREE.SphereGeometry(HR * 1.025, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), 0, 0.03, -0.005, [1.02, 1.05, 1.02], 0.01);
      break;
    case 'mohawk':
      for (let i = 0; i < 6; i++) add(new THREE.ConeGeometry(0.05, 0.22, 4), 0, HR * 1.0 + 0.04 - Math.abs(i - 2.5) * 0.01, HR * (0.55 - i * 0.26), [1, 1, 1], 0.012).rotation.x = -0.5 + i * 0.22;
      add(new THREE.SphereGeometry(HR * 1.015, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.38), 0, 0.02, 0, [1.01, 1.02, 1.01], 0.0, toon('#3a3f3a'));
      break;
    case 'beard':
      add(new THREE.SphereGeometry(HR * 1.03, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), 0, 0.03, -0.01, [1.03, 1.05, 1.03]);
      add(new THREE.SphereGeometry(HR * 0.78, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), 0, -0.04, HR * 0.28, [1.15, 1.1, 0.9]);
      break;
    case 'short':
      add(new THREE.SphereGeometry(HR * 1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), 0, 0.03, -0.01, [1.05, 1.1, 1.06]);
      for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22; add(new THREE.ConeGeometry(0.06, 0.18, 4), Math.sin(a) * HR * 0.8, HR * 0.95, Math.cos(a) * HR * 0.35, [1, 1, 1], 0.01).rotation.set(0.6, 0, -a * 0.8); }
      break;
    case 'slick':
      add(new THREE.SphereGeometry(HR * 1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), 0, 0.03, -0.03, [1.03, 1.12, 1.1]);
      add(new THREE.BoxGeometry(HR * 1.5, HR * 0.28, HR * 0.6), 0, HR * 0.9, HR * 0.35).rotation.x = -0.35;
      break;
    case 'helmet': {
      const hm = toon(look.hairColor);
      add(new THREE.SphereGeometry(HR * 1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 0.03, -0.02, [1.05, 1.05, 1.1], 0.02, hm);
      add(new THREE.BoxGeometry(HR * 1.6, 0.04, 0.12), 0, HR * 0.5, HR * 0.95, [1, 1, 1], 0.01, toon('#18181f')).rotation.x = 0.2;
      for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(0.03, 0.03, HR * 1.6), i * 0.08, HR * 1.12, -0.02, [1, 1, 1], 0, toon('#ffffff', '#ffffff'));
      break;
    }
    case 'mask': {
      add(new THREE.SphereGeometry(HR * 1.08, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), 0, 0.02, -0.02, [1.04, 1.06, 1.06]);
      add(new THREE.SphereGeometry(HR * 1.06, 12, 8, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.3), 0, 0.0, 0.0, [1.03, 1.05, 1.06], 0.01, toon('#0d1020'));
      break;
    }
    case 'visor': {
      add(new THREE.SphereGeometry(HR * 1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), 0, 0.02, -0.02, [1.04, 1.06, 1.08], 0.02, toon('#3b3f47'));
      add(new THREE.BoxGeometry(HR * 1.7, 0.07, 0.08), 0, 0.05, HR * 0.96, [1, 1, 1], 0.01, toon(look.hairColor, look.hairColor));
      break;
    }
    case 'cap': {
      add(new THREE.SphereGeometry(HR * 1.02, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), 0, 0.03, -0.01, [1.02, 1.04, 1.02], 0.01);
      const cm = toon('#5b5346');
      add(new THREE.CylinderGeometry(HR * 1.0, HR * 1.08, HR * 0.38, 14), 0, HR * 0.72, -HR * 0.02, [1, 1, 1.05], 0.015, cm).rotation.x = -0.12;
      add(new THREE.BoxGeometry(HR * 1.5, HR * 0.07, HR * 0.6), 0, HR * 0.58, HR * 0.88, [1, 1, 1], 0.01, cm).rotation.x = 0.15;
      break;
    }
    case 'beanie': {
      const bm = toon(look.hairColor);
      add(new THREE.SphereGeometry(HR * 1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0.04, -0.01, [1.02, 1.12, 1.04], 0.02, bm);
      add(new THREE.TorusGeometry(HR * 1.0, HR * 0.12, 6, 16), 0, HR * 0.12, 0, [1.02, 1.02, 1.04], 0.01, bm).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(HR * 0.22, 8, 6), 0, HR * 1.22, 0, [1, 1, 1], 0.01, toon('#ffffff'));
      break;
    }
    case 'twists':
      add(new THREE.SphereGeometry(HR * 1.03, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), 0, 0.03, -0.01, [1.03, 1.08, 1.03]);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, el = 0.25 + r() * 0.65;
        const v = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
        if (v.z > 0.6 && v.y < 0.6) continue;
        const tw = add(new THREE.CylinderGeometry(HR * 0.07, HR * 0.09, HR * 0.42, 5), v.x * HR * 1.02, v.y * HR * 1.02 + 0.05, v.z * HR * 1.02, [1, 1, 1], 0.008);
        tw.lookAt(tw.position.clone().multiplyScalar(3)); tw.rotateX(Math.PI / 2);
      }
      break;
    case 'undercut':
      add(new THREE.SphereGeometry(HR * 1.02, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), 0, 0.02, 0, [1.01, 1.02, 1.01], 0.0, toon('#8a7b5a'));
      add(new THREE.SphereGeometry(HR * 0.82, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, HR * 0.5, -HR * 0.05, [0.95, 0.75, 1.12], 0.015);
      add(new THREE.SphereGeometry(HR * 0.42, 12, 8), HR * 0.08, HR * 0.95, HR * 0.6, [1.4, 0.6, 1.0], 0.01).rotation.set(-0.4, 0, -0.15);
      break;
    case 'bald':
    default:
      break;
  }
}

function buildHairHuman(head: THREE.Group, look: Look, HR: number, m: THREE.Material) {
  const g = new THREE.Group(); g.position.set(0, HR * 0.12, -HR * 0.04); g.scale.set(0.9, 1.06, 1.0); head.add(g);
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sc: [number, number, number] = [1, 1, 1], mat = m) => { const h = mesh(geo, mat, 0); h.position.set(x, y, z); h.scale.set(...sc); g.add(h); return h; };
  const capG = (r: number, theta: number, tilt: number) => { const c = add(new THREE.SphereGeometry(HR * r, 40, 24, 0, Math.PI * 2, 0, Math.PI * theta), 0, 0, 0); c.rotation.x = tilt; return c; };
  const r = rngLocal(look.hairColor.length * 7 + 31);
  switch (look.hair) {
    case 'curly': {
      capG(1.05, 0.56, -0.32);
      const n = 320; const cm = hairMat(look.hairColor); (cm as THREE.MeshStandardMaterial).roughness = 0.85;
      for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 1.1; const rad = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * 2.39996;
        const v = new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.32);
        if (v.y < -0.05 || (v.z > 0.45 && v.y < 0.42)) continue;
        const k = 1.06 + r() * 0.08; const c = add(new THREE.IcosahedronGeometry(HR * (0.09 + r() * 0.04), 1), v.x * HR * k, v.y * HR * k * 1.02, v.z * HR * k, [1, 1, 1], cm); c.rotation.set(r() * 3, r() * 3, r() * 3); }
      break; }
    case 'ponytail': {
      capG(1.04, 0.58, -0.3);
      add(new THREE.TorusGeometry(HR * 0.14, HR * 0.05, 8, 16), 0, HR * 0.25, -HR * 1.02, [1, 1, 1], toon('#222')).rotation.x = 0.4;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, HR * 0.25, -HR * 1.05), new THREE.Vector3(0, -HR * 0.2, -HR * 1.35), new THREE.Vector3(0, -HR * 0.9, -HR * 1.3), new THREE.Vector3(0, -HR * 1.5, -HR * 1.12)]);
      const tube = new THREE.TubeGeometry(curve, 24, HR * 0.17, 14); const pos = tube.attributes.position;
      add(tube, 0, 0, 0);
      break; }
    case 'slick': {
      capG(1.05, 0.55, -0.38);
      add(new THREE.SphereGeometry(HR * 0.9, 32, 18), 0, HR * 0.38, -HR * 0.08, [1.1, 0.5, 1.18]);
      add(new THREE.SphereGeometry(HR * 0.45, 24, 14), HR * 0.1, HR * 0.62, HR * 0.55, [1.7, 0.42, 1.0]).rotation.set(-0.35, 0, -0.1);
      break; }
    case 'short': {
      capG(1.05, 0.57, -0.34);
      add(new THREE.SphereGeometry(HR * 0.85, 32, 18), 0, HR * 0.45, HR * 0.05, [1.08, 0.6, 1.12]);
      add(new THREE.SphereGeometry(HR * 0.4, 24, 14), HR * 0.12, HR * 0.6, HR * 0.68, [1.7, 0.5, 0.9]).rotation.set(-0.3, 0, -0.15);
      break; }
    case 'buzz': capG(1.02, 0.55, -0.34); break;
    case 'bob': {
      capG(1.06, 0.56, -0.3);
      const sh2 = add(new THREE.SphereGeometry(HR * 1.12, 40, 24, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.12, Math.PI * 0.62), 0, -HR * 0.08, -HR * 0.02, [1.02, 1.05, 1.02]);
      add(new THREE.SphereGeometry(HR * 0.5, 24, 14), HR * 0.18, HR * 0.62, HR * 0.6, [1.6, 0.45, 0.9]).rotation.set(-0.35, 0, -0.2);
      break; }
    case 'beanie': {
      const bm = clothMat(look.hairColor);
      const b = add(new THREE.SphereGeometry(HR * 1.1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, HR * 0.02, 0, [1.02, 1.14, 1.04], bm); b.rotation.x = -0.12;
      add(new THREE.TorusGeometry(HR * 1.02, HR * 0.13, 10, 32), 0, HR * 0.12, -HR * 0.02, [1.04, 1.04, 1.06], bm).rotation.x = Math.PI / 2 - 0.12;
      break; }
    case 'visor': {
      add(new THREE.SphereGeometry(HR * 1.1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), 0, 0, 0, [1.04, 1.06, 1.08], toon('#3b3f47'));
      const band = add(new THREE.BoxGeometry(HR * 1.75, HR * 0.3, HR * 0.3), 0, -HR * 0.05, HR * 0.95, [1, 1, 1], toon(look.hairColor, look.hairColor)); band.rotation.x = 0.1;
      break; }
    case 'horseshoe': { // grandpa: bald crown, a fluffy ring round the back and sides
      add(new THREE.SphereGeometry(HR * 1.08, 40, 20, Math.PI / 2 + 1.05, Math.PI * 2 - 2.1, Math.PI * 0.3, Math.PI * 0.3), 0, -HR * 0.04, -HR * 0.02, [1.04, 1.0, 1.04]);
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(HR * 0.3, 16, 10), sx * HR * 0.92, HR * 0.02, -HR * 0.1, [0.6, 1.0, 1.1]);
      break; }
    case 'bald': break;
    default: buildHair(head, look, HR, m);
  }
}

function rngLocal(seed: number) { let s = Math.floor(seed) || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
export function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt))); return '#' + c.getHexString();
}
const texCache = new Map<string, THREE.Texture>();
export function radialTexture(color: string) {
  if (texCache.has(color)) return texCache.get(color)!;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  const col = new THREE.Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  gr.addColorStop(0, `rgba(${rgb},0.9)`); gr.addColorStop(0.35, `rgba(${rgb},0.35)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(color, t); return t;
}
