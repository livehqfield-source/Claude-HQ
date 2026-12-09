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
    const B = BUILDS[look.build] || BUILDS.mid;
    const S = 1.0; this.scale = S;
    const skin = toon(look.skin), top = toon(look.top), legs = toon(look.legs), shoes = toon(look.shoes);
    const hairM = toon(look.hairColor);
    const sleeves = ['tank', 'vest'].includes(look.topKind) ? skin : top;
    const real = B.head < 0.8; const kit = look.topKind === 'kit';
    const thigh = 0.42 * B.leg, shin = 0.4 * B.leg;
    this.legLen = thigh + shin + 0.08;
    this.root.add(this.body); this.body.add(this.hips);
    this.hips.position.y = this.legLen;
    this.hips.add(this.spine);
    // torso
    const tw = 0.24 * B.w, th = 0.42 * B.h, td = 0.17 * B.d;
    const torso = mesh(cap(tw, th * 0.55), top); torso.scale.set(1, 1, td / tw); torso.position.y = th * 0.55; this.spine.add(torso);
    const pelvis = mesh(cap(tw * 0.92, 0.04), legs); pelvis.scale.set(1, 0.9, td / tw); pelvis.position.y = 0.02; this.spine.add(pelvis);
    if (look.topKind === 'hoodie') {
      const hood = mesh(new THREE.TorusGeometry(0.13 * B.w, 0.06, 6, 12), top, 0.02); hood.rotation.x = Math.PI / 2 - 0.3; hood.position.set(0, th + 0.12, -0.05); this.spine.add(hood);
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
      shirt.position.set(0, th * 0.82, td + 0.005); this.spine.add(shirt);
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
      const em = new THREE.Mesh(new THREE.CircleGeometry(0.085 * B.w, 24), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); em.position.set(0, th * 0.74, td + 0.014); this.spine.add(em);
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
    this.neck.position.y = th + 0.08; this.spine.add(this.neck);
    const neckM = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6), skin, 0.02); neckM.position.y = 0.02; this.neck.add(neckM);
    this.head.position.y = 0.24 * B.head; this.neck.add(this.head);
    const HR = 0.24 * B.head;
    const headM = mesh(new THREE.SphereGeometry(HR, REAL ? 24 : 14, REAL ? 18 : 11), skin, 0.03); headM.scale.set(1, REAL && B.head < 0.8 ? 1.16 : 1.08, REAL && B.head < 0.8 ? 1.04 : 1); this.head.add(headM);
    if (REAL && B.head < 0.8) { const jaw = mesh(new THREE.SphereGeometry(HR * 0.72, 16, 12), skin, 0); jaw.position.set(0, -HR * 0.42, HR * 0.18); jaw.scale.set(1.05, 0.75, 1.0); this.head.add(jaw); }
    const F = HR / 0.24;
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
    if (look.beard) { const bd = mesh(new THREE.SphereGeometry(HR * 0.8, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), toon(look.hairColor === '#000' ? '#888' : '#9a9a9a'), 0.01); bd.position.set(0, -0.02, HR * 0.22); bd.scale.set(1.12, 1.05, 0.95); this.head.add(bd); }
    // hair
    buildHair(this.head, look, HR, hairM);
    if (look.mask) { // domino eye mask
      const mk2 = mesh(new THREE.SphereGeometry(HR * 1.025, 20, 8, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.36, Math.PI * 0.16), toon(look.mask), 0); mk2.rotation.y = 0; mk2.scale.set(1, REAL && B.head < 0.8 ? 1.16 : 1.08, 1.02); this.head.add(mk2);
      // keep the eyes visible in front of the mask
      this.eyes.forEach((ey) => (ey.position.z += HR * 0.08));
    }
    if (look.glasses) {
      const gm = toon(look.glasses);
      for (const sx of [-1, 1]) { const rim = mesh(new THREE.TorusGeometry(0.045 * F, 0.008 * F, 5, 16), gm, 0); rim.position.set(sx * 0.085 * F, 0.04 * F, HR * 0.99); this.head.add(rim); }
      const br = mesh(new THREE.BoxGeometry(0.05 * F, 0.008 * F, 0.008 * F), gm, 0); br.position.set(0, 0.05 * F, HR * 1.0); this.head.add(br);
    }
    // arms
    const armR = 0.065 * Math.sqrt(B.w), ua = 0.3 * B.arm, fa = 0.28 * B.arm;
    for (const [sh, el, sx] of [[this.lSh, this.lEl, 1], [this.rSh, this.rEl, -1]] as [THREE.Group, THREE.Group, number][]) {
      sh.position.set(sx * (tw + armR * 0.6), th * 0.96, 0); sh.rotation.order = 'ZYX'; this.spine.add(sh);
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
