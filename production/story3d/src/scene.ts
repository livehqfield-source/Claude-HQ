/**
 * Story 3D renderer (vertical 1080x1920): deterministic, frame by frame. window.__frame(t) draws the
 * moment t seconds into the episode and returns a JPEG/PNG data URL. All visuals are generated here.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Character, Look, Pose, Expr, radialTexture, toon, setRealistic, setHuman } from './character';
import { ACTIONS, DEFAULT_EXPR, actionPose, blendPose, loopPose } from './poses';
import { buildSets, SKY, SetInfo } from './sets';
import { W, H, drawTag, drawCaption, drawTitle, drawBadge, drawPanel, drawPop, drawFx, vignette, Stats } from './hud';
import { clamp, easeInOut, easeOut, lerp, noise1, rng } from './util';
import { buildMatchSets, goat, bus, tractor, crate } from './matchsets';
import { buildHeroSets, HERO_PROPS } from './herosets';
import { buildLaneSets, LANE_PROPS } from './lanesets';
import { buildAfSets, AF_PROPS } from './afsets';
import { drawBug, drawReplay, drawGoal, drawSpeaker, drawLower, drawCard, drawTactics, drawSeriesTitle, drawSeriesBadge, drawSeriesEnd, GREEN, NAVY } from './hudmatch';

type CastEntry = [string, string, number, number, number | string, { to?: [number, number]; path?: number[][]; y?: number; y2?: number }?];
interface Beat {
  set?: string; time?: string; cam?: string; say: string; cast?: CastEntry[]; acts?: [string, string, number][];
  fx?: any[]; sfx?: any[]; panel?: any; crowd?: number; props?: [string, number, number, number?][]; dur?: number;
  by?: string; cut?: boolean; bug?: any; ball?: any[]; slow?: number; roar?: number; lower?: [string, string]; replay?: boolean;
}
interface TimedBeat extends Beat { start: number; dur: number; voice?: { t: number; dur: number } }
interface Setup { spec: any; cast: Record<string, Look>; beats: TimedBeat[]; total: number; scale?: number }

let S: Setup;
let renderer: THREE.WebGLRenderer, composer: EffectComposer, bloom: UnrealBloomPass;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 400);
const out = document.createElement('canvas'); out.width = W; out.height = H;
const g2 = out.getContext('2d')!;
let sets: Record<string, SetInfo> = {};
const actors: Record<string, Character> = {};
const extras: Character[] = [];
let hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight, fill: THREE.DirectionalLight, skyMat: THREE.ShaderMaterial;
let particles: THREE.Points, pPos: Float32Array, pCol: Float32Array;
const NP = 1200;
const props: Record<string, THREE.Object3D> = {};
const beams: THREE.Mesh[] = [];
let ball: THREE.Mesh, ballShadow: THREE.Mesh; const curBall = new THREE.Vector3(); let ballVisible = false;
const TEAM_RE = /^([a-z]+?)(\d+)$/;
// per-beat resolved state
let resolved: { set: string; time: string; cast: CastEntry[]; crowd: number; props: [string, number, number, number?][]; statsBefore: Record<string, Stats>; statsAfter: Record<string, Stats>; bug: any; roar: number }[] = [];

const EXTRA_LOOKS = (() => {
  const r = rng(77); const skins = ['#8d5a3b', '#efc19f', '#5a3622', '#c68c5d', '#a8693f', '#f0d2b8'];
  const tops = ['#e84a5f', '#2f7de1', '#58c06c', '#ffb400', '#7a5cff', '#ff7a1a', '#3a3f4c', '#e0e0e0', '#2ec4b6', '#b3261e'];
  const hairs = ['short', 'buzz', 'ponytail', 'curly', 'bald', 'slick'];
  const builds = ['slim', 'mid', 'mid', 'big', 'tall'];
  return Array.from({ length: 12 }, (): Look => ({
    build: builds[Math.floor(r() * builds.length)], skin: skins[Math.floor(r() * skins.length)], hair: hairs[Math.floor(r() * hairs.length)],
    hairColor: ['#1b1410', '#4a2c18', '#d0a050', '#2a2a2a', '#8a8a8a'][Math.floor(r() * 5)], top: tops[Math.floor(r() * tops.length)],
    topKind: ['jacket', 'hoodie', 'tank', 'suit'][Math.floor(r() * 4)], legs: ['#24304f', '#3a3f4a', '#2b2b36', '#6b5548'][Math.floor(r() * 4)], shoes: ['#f2f2f2', '#222', '#d23'][Math.floor(r() * 3)],
  }));
})();
const EXTRA_LV = [6, 4, 3, 7, 2, 5, 9, 4, 3, 6, 5, 8];

function setupScene() {
  const glc = document.createElement('canvas');
  const sc = S.scale || 1;
  renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W * sc), Math.round(H * sc), false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(W * sc / 2, H * sc / 2), 0.5, 0.45, 0.93);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.setSize(Math.round(W * sc), Math.round(H * sc));

  hemi = new THREE.HemisphereLight('#bcd4ff', '#4a3a30', 1.2); scene.add(hemi);
  sun = new THREE.DirectionalLight('#fff3dc', 2.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); const sc2 = sun.shadow.camera; sc2.left = -8; sc2.right = 8; sc2.top = 8; sc2.bottom = -8; sc2.near = 0.5; sc2.far = 40;
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  fill = new THREE.DirectionalLight('#fff1e0', 0); scene.add(fill, fill.target);
  skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), skyMat); scene.add(sky);
  scene.fog = new THREE.Fog('#000', 20, 90);

  const builders: Record<string, (time: string) => any> = { ...buildSets(), ...buildMatchSets(), ...buildHeroSets(), ...buildLaneSets(), ...buildAfSets() };
  const timesBySet = new Map<string, Set<string>>();
  for (const b of resolved) { if (!timesBySet.has(b.set)) timesBySet.set(b.set, new Set()); timesBySet.get(b.set)!.add(b.time); }
  for (const [name, times] of timesBySet) for (const time of times) {
    const info = builders[name](time); info.group.visible = false; scene.add(info.group); sets[name + ':' + time] = info;
  }
  for (const [id, look] of Object.entries(S.cast)) { const c = new Character(id, look); c.root.visible = false; scene.add(c.root); actors[id] = c; }
  // generic team players (roo4, kbc9, ...) from the team templates in spec.teams
  const ids = new Set<string>(); for (const b of resolved) for (const e of b.cast) ids.add(e[0]);
  for (const id of ids) {
    const m = id.match(TEAM_RE); if (!m || actors[id] || !S.spec.teams?.[m[1]]) continue;
    const tpl = S.spec.teams[m[1]]; const r = rng(parseInt(m[2]) * 97 + m[1].length * 13);
    const skins = tpl.skins || ['#8d5a3b', '#5a3622', '#a8693f', '#c68c5d', '#efc19f'];
    const hairs = tpl.hairs || ['buzz', 'short', 'twists', 'curly', 'buzz'];
    const look: Look = { ...tpl, skin: skins[Math.floor(r() * skins.length)], hair: hairs[Math.floor(r() * hairs.length)], hairColor: ['#1b1410', '#2a2a2a', '#4a2c18', '#c9a46a'][Math.floor(r() * (tpl.blond ? 4 : 3))], number: parseInt(m[2]),
      build: tpl.builds ? tpl.builds[Math.floor(r() * tpl.builds.length)] : 'ath' };
    const c = new Character(id, look); c.root.visible = false; scene.add(c.root); actors[id] = c; S.cast[id] = look;
  }
  // the ball + its shadow
  const bc = document.createElement('canvas'); bc.width = 256; bc.height = 128; const bg = bc.getContext('2d')!;
  bg.fillStyle = '#f6f6f6'; bg.fillRect(0, 0, 256, 128); bg.fillStyle = '#16181d';
  for (let i = 0; i < 12; i++) { const x = (i % 6) * 44 + (Math.floor(i / 6) % 2) * 22 + 10, y = Math.floor(i / 6) * 64 + 32; bg.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; bg.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); } bg.fill(); }
  const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
  ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshToonMaterial({ map: btex })); ball.castShadow = true; ball.visible = false; scene.add(ball);
  ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
  ballShadow.rotation.x = -Math.PI / 2; ballShadow.visible = false; scene.add(ballShadow);
  EXTRA_LOOKS.forEach((l, i) => { const c = new Character('extra' + i, l); c.root.visible = false; scene.add(c.root); extras.push(c); });
  // props
  const table = new THREE.Group();
  const tm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.7), toon('#6b4a2e')); tm.position.y = 0.95; tm.castShadow = true; table.add(tm);
  const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.95, 8), toon('#3a2a20')); tl.position.y = 0.47; table.add(tl);
  props.table = table;
  const fin = new THREE.Group();
  for (const z of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 6), toon('#ddd')); p.position.set(0, 1.6, z); fin.add(p); }
  const ct = document.createElement('canvas'); ct.width = 512; ct.height = 64; const cg = ct.getContext('2d')!;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { cg.fillStyle = (i + j) % 2 ? '#111' : '#fff'; cg.fillRect(i * 16, j * 16, 16, 16); }
  const bt = new THREE.CanvasTexture(ct); bt.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.6), new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide })); banner.position.y = 3.0; banner.rotation.y = Math.PI / 2; fin.add(banner);
  props.finish = fin;
  const makers: Record<string, () => THREE.Object3D> = { goat: () => goat(0, 0), goatb: () => goat(0, 0, 0, '#6b4a2e'), bus: () => bus(0, 0), tractor: () => tractor(0, 0), tractoronly: () => tractor(0, 0, 0, false), crate: () => crate(0, 0) };
  for (const b of resolved) b.props.forEach((pr, i) => { const k = pr[0] + '#' + i; if (props[k]) return; const base = pr[0].split('@')[0]; const [nm, arg] = base.split(':');
    if (makers[nm]) props[k] = makers[nm](); else if (HERO_PROPS[nm]) props[k] = HERO_PROPS[nm](arg); else if (LANE_PROPS[nm]) props[k] = LANE_PROPS[nm](arg); else if (AF_PROPS[nm]) props[k] = AF_PROPS[nm](arg); });
  for (const p of Object.values(props)) { p.visible = false; scene.add(p); }
  for (let i = 0; i < 4; i++) { const bm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3b2a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    bm.visible = false; bm.frustumCulled = false; scene.add(bm); beams.push(bm); }
  // particles
  const geo = new THREE.BufferGeometry(); pPos = new Float32Array(NP * 3); pCol = new Float32Array(NP * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  particles = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.14, map: radialTexture('#ffffff'), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  particles.frustumCulled = false; scene.add(particles);
}

/** Resolve inheritance (set/time/cast/crowd/props) and stats before/after each beat. */
function resolve() {
  const spec = S.spec;
  let set = 'street', time = 'day', cast: CastEntry[] = [], crowd = 0, prp: [string, number, number, number?][] = [], bug: any = null, roar = 0.25;
  const stats: Record<string, Stats> = JSON.parse(JSON.stringify(spec.stats || {}));
  resolved = S.beats.map((b) => {
    const setChanged = b.set !== undefined && b.set !== set;
    if (b.set) set = b.set; if (b.time) time = b.time;
    if (set === 'end') time = 'night';
    if (b.cast) cast = b.cast;
    else if (set === 'end') cast = [['milo', 'power', 0, 0, 0]];
    else {
      cast = cast.map((c) => {
        const opts = c[5] || {}; const lastP = opts.path?.[opts.path.length - 1]; const pos = lastP ? [lastP[1], lastP[2]] : opts.to || [c[2], c[3]];
        let pose = c[1];
        const acts = (S.beats[S.beats.indexOf(b) - 1]?.acts || []).filter((a) => a[0] === c[0]).sort((a, z) => a[2] - z[2]);
        if (acts.length) { const last = acts[acts.length - 1][1]; pose = ACTIONS[last] ? ACTIONS[last].then : last; }
        return [c[0], pose, pos[0], pos[1], c[4] === 'move' ? (lastP && opts.path!.length > 1 ? Math.atan2(lastP[1] - opts.path![opts.path!.length - 2][1], lastP[2] - opts.path![opts.path!.length - 2][2]) * 180 / Math.PI : 0) : c[4]] as CastEntry;
      });
    }
    if (b.crowd !== undefined) crowd = b.crowd; else if (setChanged) crowd = 0;
    if (setChanged && b.bug === undefined && set !== 'stadium') bug = null;
    if (b.bug !== undefined) bug = b.bug; if (b.roar !== undefined) roar = b.roar;
    if (b.props) prp = b.props; else if (setChanged) prp = [];
    const before = JSON.parse(JSON.stringify(stats));
    if (b.panel && (b.panel.type === 'levelup' || b.panel.type === 'drain')) {
      b.panel._from = { ...(stats[b.panel.who] || {}) };
      stats[b.panel.who] = { ...b.panel.to };
    }
    return { set, time, cast, crowd, props: prp, statsBefore: before, statsAfter: JSON.parse(JSON.stringify(stats)), bug, roar };
  });
}

// ---------------------------------------------------------------- per-frame state
interface ActorFrame { c: Character; pos: THREE.Vector3; rot: number; pose: Pose; expr: Expr; name: string; cur: string }

function actorAt(entry: CastEntry, b: TimedBeat, tb: number, all: CastEntry[], t: number): ActorFrame {
  const [id, pose0, x, z, face, opts] = entry;
  const c = actors[id];
  let px = x, pz = z;
  if (opts?.to) { const u = clamp(tb / Math.max(0.5, b.dur * 0.95)); const e = ['run', 'walk', 'sprint', 'jog', 'dribble', 'walk2', 'carry', 'limp', 'ride', 'drive', 'sit', 'sneak', 'fly', 'hover'].includes(pose0) ? u : easeInOut(u); px = lerp(x, opts.to[0], e); pz = lerp(z, opts.to[1], e); }
  let moveRot: number | null = null;
  let py = opts?.y || 0; if (opts?.y2 !== undefined) py = lerp(py, opts.y2, easeInOut(clamp(tb / Math.max(0.5, b.dur * 0.9))));
  if (opts?.path && opts.path.some((q) => q.length > 3)) py = pathY(opts.y || 0, opts.path, tb);
  if (opts?.path) { const pp = pathPos(x, z, opts.path as any, tb); px = pp[0]; pz = pp[1]; const p2 = pathPos(x, z, opts.path as any, tb + 0.1); if (Math.hypot(p2[0] - px, p2[1] - pz) > 0.004) moveRot = Math.atan2(p2[0] - px, p2[1] - pz); }
  if (face === 'move' && moveRot === null && opts?.to) moveRot = Math.atan2(opts.to[0] - x, opts.to[1] - z);
  // segments
  const acts = (b.acts || []).filter((a) => a[0] === id).sort((a, z2) => a[2] - z2[2]);
  const segs: [string, number][] = [[pose0, -10], ...acts.map((a) => [a[1], a[2]] as [string, number])];
  let k = 0; for (let i = 0; i < segs.length; i++) if (segs[i][1] <= tb) k = i;
  const evalSeg = (i: number, at: number): [Pose, string] => {
    const [name, s0] = segs[i]; const A = ACTIONS[name];
    if (A) { const u = (at - s0) / A.d; return u < 1 ? [actionPose(name, u, t), name] : [loopPose(A.then, at - s0 - A.d, t), A.then]; }
    return [loopPose(name, at - Math.max(0, s0), t), name];
  };
  let [pose, cur] = evalSeg(k, tb);
  if (k > 0) {
    const sw = segs[k][1]; const bw = ACTIONS[segs[k][0]] ? 0.07 : 0.15; const w = clamp((tb - sw) / bw);
    if (w < 1) pose = blendPose(evalSeg(k - 1, sw)[0], pose, easeOut(w));
  }
  let rot = 0;
  if (typeof face === 'string') {
    const tgt = all.find((e) => e[0] === face);
    if (face === 'ball') {} else if (tgt) { const tp = tgt[5]?.to ? [lerp(tgt[2], tgt[5]!.to![0], clamp(tb / Math.max(0.5, b.dur * 0.95))), lerp(tgt[3], tgt[5]!.to![1], clamp(tb / Math.max(0.5, b.dur * 0.95)))] : [tgt[2], tgt[3]]; rot = Math.atan2(tp[0] - px, tp[1] - pz); }
  } else if (face === 'move') rot = moveRot ?? (opts?.path ? Math.atan2(opts.path[opts.path.length - 1][1] - x, opts.path[opts.path.length - 1][2] - z) : 0);
  else rot = (face || 0) * Math.PI / 180;
  if (face === 'ball') rot = Math.atan2(curBall.x - px, curBall.z - pz);
  let expr: Expr = DEFAULT_EXPR[cur] || 'neutral';
  const villain = ['vale', 'cobra', 'warden', 'ox', 'lynx', 'hammer', 'brick', 'tank'].includes(id) || !!(S.cast[id] as any)?.villain;
  if (id === 'vale' && (cur === 'idle' || cur === 'point')) expr = 'smirk';
  else if (villain && cur === 'ready') expr = 'angry';
  else if (villain && cur === 'idle') expr = 'smirk';
  if (id === 'vale' && cur === 'shock') expr = 'shock';
  if ((S.cast[id] as any)?.smug && (cur === 'idle' || cur === 'heropose' || cur === 'hover')) expr = 'smirk';
  return { c, pos: new THREE.Vector3(px, py, pz), rot, pose, expr, name: id, cur };
}

/** Height along a timed path whose points may carry a 4th value (y). */
function pathY(y0: number, path: number[][], t: number): number {
  let pt = [0, 0, 0, y0];
  for (const q of path) { const qy = q.length > 3 ? q[3] : pt[3]; if (t <= q[0]) { const u = (t - pt[0]) / Math.max(0.001, q[0] - pt[0]); return lerp(pt[3], qy, easeInOut(clamp(u))); } pt = [q[0], q[1], q[2], qy]; }
  return pt[3];
}
/** Position along a timed path [[t,x,z],...] starting from (x0,z0) at t=0. */
function pathPos(x0: number, z0: number, path: [number, number, number][], t: number): [number, number] {
  let pt: [number, number, number] = [0, x0, z0];
  for (const q of path) { if (t <= q[0]) { const u = (t - pt[0]) / Math.max(0.001, q[0] - pt[0]); return [lerp(pt[1], q[1], u), lerp(pt[2], q[2], u)]; } pt = q; }
  return [pt[1], pt[2]];
}
/** Foot position of an actor (for the ball) at beat time t. */
function footAt(id: string, b: TimedBeat, t: number, all: CastEntry[]): THREE.Vector3 | null {
  const e = all.find((q) => q[0] === id); if (!e) return null;
  const opts = e[5]; let x = e[2], z = e[3];
  if (opts?.path) [x, z] = pathPos(e[2], e[3], opts.path, t);
  else if (opts?.to) { const u = clamp(t / Math.max(0.5, b.dur * 0.95)); x = lerp(e[2], opts.to[0], u); z = lerp(e[3], opts.to[1], u); }
  let rot = typeof e[4] === 'number' ? e[4] * Math.PI / 180 : 0;
  if (opts?.path) { const p2 = pathPos(e[2], e[3], opts.path, t + 0.1); if (Math.hypot(p2[0] - x, p2[1] - z) > 0.004) rot = Math.atan2(p2[0] - x, p2[1] - z); }
  else if (opts?.to) rot = Math.atan2(opts.to[0] - e[2], opts.to[1] - e[3]);
  else if (typeof e[4] === 'string' && e[4] !== 'move' && e[4] !== 'ball') { const tg = all.find((q) => q[0] === e[4]); if (tg) rot = Math.atan2(tg[2] - x, tg[3] - z); }
  return new THREE.Vector3(x + Math.sin(rot) * 0.42, 0.11, z + Math.cos(rot) * 0.42);
}
/** Ball keyframes: [t, x, y, z, arcHeight?] or [t, actorId] (at that player's feet). */
function ballAt(b: TimedBeat, t: number, all: CastEntry[]): THREE.Vector3 | null {
  const keys = b.ball; if (!keys || !keys.length) return null;
  const P = (k: any, tt: number) => (typeof k[1] === 'string' ? footAt(k[1], b, tt, all) : new THREE.Vector3(k[1], k[2], k[3]));
  if (t <= keys[0][0]) return P(keys[0], t);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], c = keys[i];
    if (t <= c[0]) {
      if (typeof a[1] === 'string' && typeof c[1] === 'string' && a[1] === c[1]) return P(c, t); // dribble
      const u = (t - a[0]) / Math.max(0.001, c[0] - a[0]); const pa = P(a, a[0])!, pc = P(c, c[0])!;
      const v = pa.clone().lerp(pc, u); const arc = typeof c[1] === 'string' ? (c[2] || 0) : (c[4] || 0);
      v.y += Math.sin(u * Math.PI) * arc; return v;
    }
  }
  const last = keys[keys.length - 1]; return P(last, t);
}

function camFor(dir: string, b: TimedBeat, tb: number, frames: Record<string, ActorFrame>, center: THREE.Vector3, spread: number) {
  const u = clamp(tb / b.dur);
  const [mode, arg] = (dir || 'wide').split(':');
  const A = (id: string) => frames[id] || Object.values(frames)[0];
  const head = (f: ActorFrame) => { const v = new THREE.Vector3(); f.c.head.getWorldPosition(v); return v; };
  const fwd = (f: ActorFrame, off = 0) => new THREE.Vector3(Math.sin(f.rot + off), 0, Math.cos(f.rot + off));
  let pos = new THREE.Vector3(), look = new THREE.Vector3(), fov = 50;
  switch (mode) {
    case 'push': { const f = A(arg); const h = head(f); const d = lerp(4.6, 2.9, easeOut(u));
      look.set(f.pos.x, h.y - 0.45, f.pos.z); const dir2 = clearDir(f, look, d, 0.38, frames); pos.copy(look).addScaledVector(dir2, d); pos.y = h.y - 0.1; break; }
    case 'close': { const f = A(arg); const h = head(f); const d = S.spec.human ? lerp(1.15, 0.95, u) : lerp(1.55, 1.3, u);
      look.copy(h).add(new THREE.Vector3(0, S.spec.human ? -0.1 : -0.12, 0)); const dir2 = clearDir(f, look, d, 0.28, frames); pos.copy(look).addScaledVector(dir2, d); pos.y = h.y - (S.spec.human ? 0.09 : 0); fov = 45; break; }
    case 'low': { const f = A(arg); const h = head(f); const d = lerp(3.3, 2.7, u); const dir2 = clearDir(f, new THREE.Vector3(f.pos.x, h.y - 0.05, f.pos.z), d + 0.4, -0.35, frames);
      look.set(f.pos.x, h.y - 0.05, f.pos.z); pos.copy(f.pos).addScaledVector(dir2, d + 0.4); pos.y = f.pos.y + 0.45; fov = 55; break; }
    case 'orbit': { const f = A(arg); const h = head(f); const r = 3.4;
      look.set(f.pos.x, h.y - 0.55, f.pos.z);
      const c0 = clearDir(f, look, r, 0, frames); const base = Math.atan2(c0.x, c0.z) - f.rot;
      let sweep = 0.7; for (const sw of [0.7, 0.45, 0.25]) { const ok = [-sw, sw].every((o) => { const d = clearDir(f, look, r, base + o, frames); return Math.abs(Math.atan2(d.x, d.z) - f.rot - base - o) < 0.01 || Math.abs(Math.abs(Math.atan2(d.x, d.z) - f.rot - base - o) - Math.PI * 2) < 0.01; }); if (ok) { sweep = sw; break; } sweep = sw; }
      const a = f.rot + base + lerp(-sweep, sweep, easeInOut(u));
      pos.set(f.pos.x + Math.sin(a) * r, h.y + 0.1, f.pos.z + Math.cos(a) * r); break; }
    case 'over': { const [a, bb] = arg.split('>'); const fa = A(a), fb = A(bb); const hb = head(fb);
      const d = new THREE.Vector3().subVectors(fa.pos, fb.pos).setY(0).normalize(); const side = new THREE.Vector3(-d.z, 0, d.x);
      pos.copy(fa.pos).addScaledVector(d, 1.9).addScaledVector(side, 0.85); pos.y = head(fa).y + 0.2;
      look.copy(hb).add(new THREE.Vector3(0, -0.25, 0)); pos.addScaledVector(d, -0.25 * u); break; }
    case 'track': { const f = A(arg); const h = head(f);
      look.set(f.pos.x + 0.7, h.y - 0.6, f.pos.z); pos.set(f.pos.x - 0.4, h.y - 0.1, f.pos.z + 4.6); break; }
    case 'side': { const d = Math.max(4.8, spread * 1.7 + 2.6) - 0.4 * u;
      look.set(center.x, 1.05, center.z); pos.set(center.x + 0.3, 1.45, center.z + d); break; }
    case 'pan': { look.set(lerp(-1.5, 1.5, u), 1.1, center.z - 0.5); pos.set(lerp(-3.2, 2.2, u), 1.9, center.z + 6.5); break; }
    case 'tv': { const tgt = ballVisible ? curBall.clone() : center.clone(); const sx = arg === 'far' ? 1.6 : 1;
      look.set(tgt.x + 1.5, 0.6, tgt.z); pos.set(tgt.x - 1.5 * sx, 8.5 * sx, tgt.z + 15 * sx); fov = 42; break; }
    case 'ballcam': { const tgt = ballVisible ? curBall.clone() : center.clone(); const dirx = arg === 'left' ? -1 : 1;
      look.set(tgt.x + dirx * 4, 1.0, tgt.z); pos.set(tgt.x - dirx * 3.2, 1.3, tgt.z + 2.2); fov = 55; break; }
    case 'goalcam': { const sx = arg === 'left' ? -1 : 1; const gx = sx * (R_SET() === 'stadium' ? 52.5 : 30); const tgt = ballVisible ? curBall.clone() : center.clone();
      pos.set(gx + sx * 1.1, 1.45, lerp(-0.8, 0.8, u)); look.set(tgt.x, 1.0, tgt.z); fov = 52; break; }
    case 'stand': { const tgt = ballVisible ? curBall.clone() : center.clone(); look.set(tgt.x, 0.5, tgt.z); pos.set(tgt.x - 6 + 4 * u, 16, tgt.z + 44); fov = 30; break; }
    case 'drone': { const a = lerp(-0.5, 0.5, easeInOut(u)); const rr2 = arg ? parseFloat(arg) : 28; look.set(center.x, 0, center.z); pos.set(center.x + Math.sin(a) * rr2, rr2 * 0.65, center.z + Math.cos(a) * rr2); fov = 50; break; }
    case 'crane': { const f = A(arg); const h = head(f); look.set(f.pos.x, h.y - 0.4, f.pos.z); const y = lerp(7, 1.6, easeInOut(u)); const d = lerp(9, 4.2, easeInOut(u)); pos.set(f.pos.x + 0.8, y, f.pos.z + d); fov = 46; break; }
    case 'chase': { const f = A(arg); const h = head(f); const dir2 = new THREE.Vector3(Math.sin(f.rot), 0, Math.cos(f.rot)); look.copy(f.pos).addScaledVector(dir2, 3).setY(h.y - 0.4); pos.copy(f.pos).addScaledVector(dir2, -3.6).add(new THREE.Vector3(0.8, 0, 0)); pos.y = h.y + 0.25; fov = 55; break; }
    case 'front': { const f = A(arg); const h = head(f); const dir2 = new THREE.Vector3(Math.sin(f.rot), 0, Math.cos(f.rot)); look.copy(f.pos).setY(h.y - 0.5); pos.copy(f.pos).addScaledVector(dir2, 4.2).add(new THREE.Vector3(0.6, 0, 0)); pos.y = h.y - 0.2; fov = 48; break; }
    case 'end': { const a = Math.sin(tb * 0.3) * 0.25; look.set(0, 1.15, 0); pos.set(Math.sin(a) * 4.2, 1.2, Math.cos(a) * 4.2); break; }
    case 'wide':
    default: { const want = Math.max(6.2, spread * 1.9 + 3.6); const d = Math.min(7.4, want) - u * 0.6;
      fov = want > 7.4 ? Math.min(66, 50 * want / 7.4) : 50;
      look.set(center.x, 1.0, center.z); pos.set(center.x + lerp(-0.8, 0.8, u), 2.4, center.z + d); break; }
  }
  return { pos, look, fov };
}

/** Direction from the subject to the camera that no other actor blocks (tries wider angles). */
function clearDir(f: ActorFrame, look: THREE.Vector3, d: number, off: number, frames: Record<string, ActorFrame>) {
  const others = Object.values(frames).filter((o) => o !== f);
  for (const o2 of [off, off + 0.6, off - 0.9, off + 1.1, off - 1.4, off + 1.6]) {
    const dir = new THREE.Vector3(Math.sin(f.rot + o2), 0, Math.cos(f.rot + o2));
    const cam = look.clone().addScaledVector(dir, d);
    const blocked = others.some((o) => {
      const p = o.pos.clone().setY(look.y); const seg = cam.clone().sub(look); const len = seg.length(); seg.normalize();
      const k = p.clone().sub(look).dot(seg); if (k < 0.2 || k > len + 0.3) return false;
      return look.clone().addScaledVector(seg, k).distanceTo(p) < 0.55;
    });
    if (!blocked) return dir;
  }
  return new THREE.Vector3(Math.sin(f.rot + off), 0, Math.cos(f.rot + off));
}

let _rset = ''; const R_SET = () => _rset;
function beatAt(t: number) { let i = 0; while (i < S.beats.length - 1 && t >= S.beats[i + 1].start) i++; return i; }
function fxList(b: TimedBeat) { return (b.fx || []).map((f: any) => ({ kind: f[0], at: f[1], arg: f[2], col: f[3], dur: f[4] })); }

// flow: camera glides between shots in the same place; dissolves when the place changes
const lastCam: Record<number, { pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = {};
let lastBi = -1, fadeFrom = -1; const fadeCv = document.createElement('canvas'); fadeCv.width = W; fadeCv.height = H;
const GLIDE = 0.75, DISSOLVE = 0.5, CARRY = 0.5; let glided = false;
const lastActor: Record<string, { pose: Pose; pos: THREE.Vector3; rot: number; bi: number; set: string }> = {};
function render(t: number, opts: { noText?: boolean } = {}) {
  { const bi0 = beatAt(t); if (S.spec.flow && bi0 !== lastBi && lastBi === bi0 - 1) { fadeCv.getContext('2d')!.drawImage(out, 0, 0); fadeFrom = lastBi; } lastBi = bi0; }
  const bi = beatAt(t); const b0 = S.beats[bi]; const R = resolved[bi]; const tb = t - b0.start; _rset = R.set;
  const slow = b0.slow || 1; const ta = tb * slow; const ga = b0.start + ta;
  const b: TimedBeat = slow === 1 ? b0 : { ...b0, dur: b0.dur * slow };
  const series = !!S.spec.series;
  // sets + lighting
  for (const [k, s] of Object.entries(sets)) s.group.visible = k === R.set + ':' + R.time;
  const sk = SKY[R.time] || SKY.day; const indoor = ['school', 'gym', 'bedroom', 'locker', 'tunnel', 'kitchen', 'supermarket', 'laundromat', 'lair', 'newsroom'].includes(R.set);
  skyMat.uniforms.top.value.set(R.set === 'end' ? '#05040c' : sk.top); skyMat.uniforms.bottom.value.set(R.set === 'end' ? '#1a1030' : sk.bottom);
  hemi.color.set(sk.amb); hemi.intensity = indoor ? 0.85 : sk.hemiI; if (R.set === 'end') hemi.intensity = 0.5;
  sun.color.set(sk.sun); sun.intensity = indoor ? (R.time === 'night' ? 0.5 : 1.1) : sk.sunI;
  renderer.toneMappingExposure = indoor ? 0.92 : 1.0; if (R.set === 'arena') { sun.intensity = 0.4; hemi.intensity = 0.45; }
  if (R.set === 'lair') { sun.intensity = 0.55; hemi.intensity = 0.5; sun.color.set('#9fdcff'); }
  (scene.fog as THREE.Fog).color.set(R.set === 'end' ? '#05040c' : sk.fog); (scene.fog as THREE.Fog).near = indoor ? 200 : sk.fogD[0]; (scene.fog as THREE.Fog).far = indoor ? 400 : sk.fogD[1];
  // actors
  for (const c of Object.values(actors)) c.root.visible = false;
  for (const c of extras) c.root.visible = false;
  const frames: Record<string, ActorFrame> = {};
  const bp = ballAt(b, ta, R.cast); ballVisible = !!bp; if (bp) curBall.copy(bp);
  const vipY = sets[R.set + ':' + R.time]?.vipY;
  for (const e of R.cast) {
    if (!actors[e[0]]) continue;
    const f = actorAt(e, b, ta, R.cast, ga); frames[e[0]] = f;
    if (S.spec.flow) { // carry each actor's pose + place across the shot change so nobody snaps
      const la = lastActor[e[0]];
      if (la && la.bi === bi - 1 && la.set === R.set + ':' + R.time && tb < CARRY && !b0.cut) {
        const w = easeInOut(clamp(tb / CARRY));
        f.pose = blendPose(la.pose, f.pose, w);
        if (la.pos.distanceTo(f.pos) < 2.5) { f.pos.lerpVectors(la.pos, f.pos.clone(), w); let dr = f.rot - la.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); f.rot = la.rot + dr * w; }
      }
    }
    // tremble fx shakes everyone a little
    const tr = fxList(b).find((x) => x.kind === 'tremble' && ta >= x.at);
    if (tr) { f.pose.roll += Math.sin(t * 60) * 0.03; f.pose.side += Math.sin(t * 47) * 0.01; }
    const c = f.c; c.root.visible = true; c.root.position.copy(f.pos); if (vipY && f.pos.z < -4.4) c.root.position.y = vipY; 
    c.root.rotation.y = f.rot;
    const blinkPh = (t + e[0].length * 0.77) % 3.7; const blink = blinkPh < 0.12 ? Math.sin(blinkPh / 0.12 * Math.PI) : 0;
    c.apply(f.pose, f.expr, blink);
    if (S.spec.flow) lastActor[e[0]] = { pose: { ...f.pose }, pos: f.pos.clone(), rot: f.rot, bi, set: R.set + ':' + R.time };
    if (c.cape) { const cu = f.cur; const w = Math.sin(t * 7 + e[0].length) ;
      const base = cu === 'fly' ? 0.12 + w * 0.06 : ['run', 'sprint', 'jog'].includes(cu) ? 0.75 + w * 0.08 : ['hover', 'takeoff'].includes(cu) ? 0.3 + w * 0.06 : ['walk', 'walk2', 'sneak'].includes(cu) ? 0.3 + w * 0.03 : ['sit', 'sitsad', 'kneel', 'cower', 'down', 'hurtground'].includes(cu) ? 0.9 : 0.1 + Math.sin(t * 1.7 + e[0].length) * 0.03;
      c.cape.rotation.x = base + (f.pose.spine > 0.2 ? f.pose.spine * 0.8 : 0); c.cape.scale.y = cu === 'fly' ? 1 + w * 0.03 : 1; }
  }
  // crowd extras
  const r = rng(bi * 31 + 7);
  const anyDown = R.cast.some((e) => e[1] === 'down' || (b.acts || []).some((a) => a[1] === 'fall'));
  const anyLaugh = R.cast.some((e) => e[1] === 'laugh');
  const extraFrames: { c: Character; lv: number }[] = [];
  for (let i = 0; i < Math.min(R.crowd, extras.length); i++) {
    const c = extras[i]; c.root.visible = true;
    let x = -6 + r() * 12, z = -2.6 + r() * 1.2, rot = r() * 0.8 - 0.4, pose = 'idle';
    if (R.set === 'street') { const dir = r() < 0.5 ? -1 : 1; pose = r() < 0.75 ? 'walk' : 'idle'; z = -2.9 + r() * 1.5; if (pose === 'walk') { x += dir * 1.1 * tb; rot = dir * Math.PI / 2; } }
    else if (R.set === 'school') { pose = anyDown ? 'shock' : r() < 0.3 ? 'laugh' : 'idle'; z = -2.2 + r() * 0.6; const side = i % 2 ? 1 : -1; x = side * (2.4 + r() * 3.5); rot = -side * 0.6; }
    else if (R.set === 'gym') { pose = anyLaugh ? 'laugh' : r() < 0.4 ? 'flex' : 'idle'; const side = i % 2 ? 1 : -1; x = side * (2.8 + r() * 2.5); z = -2.2 + r() * 1.4; rot = -side * 0.7; }
    else if (R.set === 'supermarket') { const lane = i % 4; const k = Math.floor(i / 4); x = -4.5 + lane * 3 + 0.9; z = -3.2 + k * 0.85; rot = Math.PI; pose = anyDown || R.cast.some((e) => e[1] === 'cower') ? 'cower' : R.cast.some((e) => e[1] === 'cheer') ? 'clap' : 'idle'; if (anyLaugh && r() < 0.6) pose = 'laugh'; }
    else if (R.set === 'plaza') { const pc = R.cast.reduce((acc, e) => [acc[0] + e[2] / R.cast.length, acc[1] + e[3] / R.cast.length], [0, 0]); const a = Math.PI * 1.12 + (i / Math.max(1, Math.min(R.crowd, extras.length) - 1)) * Math.PI * 0.76; x = pc[0] + Math.cos(a) * 6.4 + (r() - 0.5) * 0.6; z = pc[1] + Math.sin(a) * 4.0 - 0.8 + (r() - 0.5) * 0.6; rot = Math.atan2(-x, -z); pose = anyLaugh ? (r() < 0.75 ? 'laugh' : 'point') : R.cast.some((e) => e[1] === 'cheer' || e[1] === 'celebrate') ? (r() < 0.6 ? 'cheer' : 'clap') : R.cast.some((e) => ['cower', 'scared', 'shock'].includes(e[1])) ? (r() < 0.5 ? 'scared' : 'shock') : r() < 0.3 ? 'phone' : 'idle'; }
    else if (R.set === 'arena') { pose = 'cheer'; const a = Math.PI * 1.1 + (i / 10) * Math.PI * 0.8; x = Math.cos(a) * 5.6; z = Math.sin(a) * 5.6; rot = Math.atan2(-x, -z); }
    const g = t + i * 0.37;
    c.root.position.set(x, 0, z); c.root.rotation.y = rot;
    const p = loopPose(pose, tb, g); c.apply(p, DEFAULT_EXPR[pose] || 'neutral', ((g * 1.3) % 4) < 0.1 ? 1 : 0);
    extraFrames.push({ c, lv: EXTRA_LV[i] });
  }
  // props
  for (const p of Object.values(props)) p.visible = false;
  R.props.forEach((pr, i) => { const k = props[pr[0]] ? pr[0] : pr[0] + '#' + i; const o = props[k]; if (!o) return; o.visible = true; const mu = clamp(ta / Math.max(0.5, b.dur)); const py = parseFloat(pr[0].split('@')[1] || '0');
    if (typeof pr[1] === 'string' && pr[1].startsWith('@')) { const df = frames[pr[1].slice(1)]; if (!df) { o.visible = false; return; } // vehicle carried by its driver (right-hand seat)
      const r = df.rot; o.position.set(df.pos.x - Math.cos(r) * 0.38, py, df.pos.z + Math.sin(r) * 0.38); o.rotation.y = r + ((pr[3] as number) || 0) * Math.PI / 180; return; }
    if (typeof pr[1] === 'string') { const hf = frames[pr[1] as any as string]; if (!hf) { o.visible = false; return; } hf.c.rEl.updateWorldMatrix(true, false); hf.c.rEl.localToWorld(o.position.set(0, -0.34, 0.04)); o.position.y += py; o.rotation.y = hf.rot + ((pr[3] as number) || 0) * Math.PI / 180; return; }
    o.position.set(pr.length >= 6 ? lerp(pr[1], (pr as any)[4], mu) : pr[1], py, pr.length >= 6 ? lerp(pr[2], (pr as any)[5], mu) : pr[2]); o.rotation.y = ((pr[3] as number) || 0) * Math.PI / 180;
    if (pr[0] === 'bus' && fxList(b).some((f) => f.kind === 'smoke')) o.position.y = Math.sin(t * 40) * 0.01; });
  ball.visible = ballVisible; ballShadow.visible = ballVisible;
  if (ballVisible) { ball.position.copy(curBall); ballShadow.position.set(curBall.x, 0.012, curBall.z); const sp = ballAt(b, ta + 0.03, R.cast); if (sp) { const d = sp.clone().sub(curBall); ball.rotation.x += d.z * 9; ball.rotation.z -= d.x * 9; } (ballShadow.material as THREE.MeshBasicMaterial).opacity = 0.35 / (1 + curBall.y * 0.8); }
  const setInfo: any = sets[R.set + ':' + R.time];
  if (setInfo?.crowd) { setInfo.crowd.uTime.value = t; const goalP = b.panel?.type === 'goal' ? clamp(1 - (tb - (b.panel.at || 0)) / 4) : 0; setInfo.crowd.uExcite.value = Math.max(R.roar, goalP * (b.panel?.home === false ? 0.6 : 1)); }
  if (setInfo?.windmill) setInfo.windmill.rotation.z = -t * 1.4;
  // camera
  const fr = Object.values(frames);
  const center = new THREE.Vector3(); fr.forEach((f) => center.add(f.pos)); if (fr.length) center.divideScalar(fr.length);
  let spread = 0; fr.forEach((f) => (spread = Math.max(spread, f.pos.distanceTo(center) * 2)));
  for (const f of fr) f.c.root.updateMatrixWorld(true);
  const cam = camFor(R.set === 'end' ? 'end' : b.cam || 'wide', b, ta, frames, center, spread);
  glided = false;
  if (S.spec.flow && bi > 0 && !b0.cut) {
    const pr = lastCam[bi - 1]; const same = resolved[bi - 1].set === R.set && resolved[bi - 1].time === R.time;
    if (pr && same && pr.pos.distanceTo(cam.pos) < 9) glided = true;
    if (glided && tb < GLIDE) { const e = easeInOut(clamp(tb / GLIDE)); cam.pos.lerpVectors(pr.pos, cam.pos, e); cam.look.lerpVectors(pr.look, cam.look, e); cam.fov = lerp(pr.fov, cam.fov, e); }
  }
  lastCam[bi] = { pos: cam.pos.clone(), look: cam.look.clone(), fov: cam.fov };
  // handheld drift + shake
  const hand = 0.02; cam.pos.x += noise1(t * 0.7, 1) * hand * 2; cam.pos.y += noise1(t * 0.6, 2) * hand; cam.look.x += noise1(t * 0.5, 3) * hand;
  let shake = 0; for (const f of fxList(b)) if (f.kind === 'shake') { const u = ta - f.at; if (u >= 0 && u < 0.45) shake = Math.max(shake, (1 - u / 0.45) * 0.12); }
  for (const s of b.sfx || []) if (s[0] === 'impact' && tb - s[1] >= 0 && tb - s[1] < 0.35) shake = Math.max(shake, 0.06 * (1 - (tb - s[1]) / 0.35));
  cam.pos.x += noise1(t * 40, 4) * shake; cam.pos.y += noise1(t * 43, 5) * shake; cam.look.x += noise1(t * 37, 6) * shake * 0.6;
  camera.position.copy(cam.pos); camera.fov = cam.fov; camera.updateProjectionMatrix(); camera.lookAt(cam.look);
  sun.position.set(cam.look.x + 6, 12, cam.look.z + 7); sun.target.position.copy(cam.look).setY(0); sun.target.updateMatrixWorld();
  if (S.spec.realistic) { fill.intensity = indoor ? 1.1 : 1.4; fill.position.copy(cam.pos).add(new THREE.Vector3(0.6, 1.2, 0)); fill.target.position.copy(cam.look); fill.target.updateMatrixWorld(); }
  // glow / aura / eyes / particles
  for (const bm of beams) bm.visible = false;
  for (const c of [...Object.values(actors)]) { c.aura!.material.opacity = 0; c.eyeGlow.forEach((m) => ((m.material as THREE.MeshBasicMaterial).opacity = 0)); }
  const P = b.panel; const pu = P ? tb - (P.at || 0) : -1;
  const heroId = S.spec.hero || 'milo'; const hero = frames[heroId] || frames[heroId + 'hero'];
  for (const f of fxList(b)) {
    const u = tb - f.at; if (u < 0) continue;
    if ((f.kind === 'glow' || f.kind === 'sense') && hero) { const a = clamp(u / 0.2) * (1 - clamp((u - (f.dur || 1.4)) / 0.4)); const m = hero.c.aura!.material; m.opacity = Math.max(m.opacity, a * 0.9); m.color.set(f.col || S.spec.heroGlow || '#3ae8ff'); }
    if (f.kind === 'eyes') { for (const fr2 of fr) fr2.c.eyeGlow.forEach((m) => ((m.material as THREE.MeshBasicMaterial).opacity = clamp(u / 0.3) * 0.7)); }
  }
  for (const f of fr) if (f.name !== 'milo' && f.c.look.glow && f.c.eyeGlow.length === 0) {} // reserved
  if (frames.vale && R.set !== 'end') frames.vale.c.eyeGlow.forEach((m) => ((m.material as THREE.MeshBasicMaterial).opacity = Math.max((m.material as THREE.MeshBasicMaterial).opacity, 0.35)));
  // aura for power poses / level up
  for (const f of fr) {
    const powered = R.cast.find((e) => e[0] === f.name)?.[1] === 'power' || (P && (P.type === 'levelup') && P.who === f.name && pu >= 0);
    if (powered) { const m = f.c.aura!.material; m.color.set(P && P.type === 'levelup' && P.who === f.name ? '#ffcf3a' : (f.c.look.glow || '#ffcf3a')); m.opacity = Math.max(m.opacity, 0.55 + 0.2 * Math.sin(t * 8)); }
  }
  // particles
  let n = 0;
  const put = (x: number, y: number, z: number, cr: number, cg: number, cb: number) => { if (n >= NP) return; pPos[n * 3] = x; pPos[n * 3 + 1] = y; pPos[n * 3 + 2] = z; pCol[n * 3] = cr; pCol[n * 3 + 1] = cg; pCol[n * 3 + 2] = cb; n++; };
  const rising = (f: ActorFrame, count: number, col: [number, number, number], speed = 1.2, rad = 0.9) => {
    const rr = rng(9);
    for (let i = 0; i < count; i++) { const a = rr() * Math.PI * 2, rd = 0.25 + rr() * rad, ph = rr(); const y = ((ph + t * speed * (0.5 + rr())) % 1) * 2.6;
      put(f.c.root.position.x + Math.cos(a + t * 0.8) * rd, f.c.root.position.y + y, f.c.root.position.z + Math.sin(a + t * 0.8) * rd, ...col); }
  };
  for (const f of fr) {
    const st = R.cast.find((e) => e[0] === f.name)?.[1];
    if (P && P.type === 'levelup' && P.who === f.name && pu >= 0) rising(f, 220, [1.0, 0.8, 0.25], 0.9, 1.2);
    else if (st === 'power') rising(f, 120, f.name === 'milo' || !f.c.look.glow ? [1, 0.8, 0.3] : [0.7, 0.5, 1], 0.6);
  }
  if (R.set === 'end' && frames.milo) rising(frames.milo, 160, [1, 0.8, 0.3], 0.35, 1.8);
  for (const f of fxList(b)) {
    const u = tb - f.at; if (u < 0) continue;
    if (f.kind === 'drain') {
      const src = fr.find((x) => x.name !== 'vale' && x.name !== 'milo') || fr.find((x) => x.name === 'milo'); const dst = frames.vale;
      if (src && dst && src !== dst) {
        const a0 = new THREE.Vector3(); src.c.spine.getWorldPosition(a0); a0.y += 0.4; const a1 = new THREE.Vector3(); dst.c.rEl.getWorldPosition(a1);
        const rr = rng(3); for (let i = 0; i < 200; i++) { const s = (rr() + u * 0.9) % 1; const w = Math.sin(s * Math.PI) * 0.35; const ang = rr() * 6.28 + t * 3;
          put(lerp(a0.x, a1.x, s) + Math.cos(ang) * w, lerp(a0.y, a1.y, s) + Math.sin(s * Math.PI) * 0.4 + Math.sin(ang) * w, lerp(a0.z, a1.z, s), 1, lerp(0.85, 0.3, s), lerp(0.3, 0.1, s)); }
        const m = src.c.aura!.material; m.color.set('#ff3b4a'); m.opacity = 0.6;
      }
    }
    if (f.kind === 'beam' || f.kind === 'zap') {
      const [sa, sb] = String(f.arg).split('>'); const src = frames[sa]; const dur = f.dur || 1.0; if (u > dur) continue;
      const a0 = new THREE.Vector3(); const eyes = !!src && f.kind === 'beam' && src.c.eyeGlow.length > 0;
      if (!src) { const q = sa.split(',').map(Number); if (q.length < 3 || q.some(isNaN)) continue; a0.set(q[0], q[1], q[2]); }
      else if (eyes) { src.c.head.getWorldPosition(a0); a0.y += 0.02; a0.addScaledVector(new THREE.Vector3(Math.sin(src.rot), 0, Math.cos(src.rot)), 0.16); src.c.eyeGlow.forEach((m) => ((m.material as THREE.MeshBasicMaterial).opacity = 1)); }
      else { src.c.rEl.localToWorld(a0.set(0, -0.32, 0)); }
      const a1 = new THREE.Vector3(); const tg = frames[sb];
      if (tg) tg.c.spine.localToWorld(a1.set(0, 0.3, 0)); else { const q = sb.split(',').map(Number); a1.set(q[0], q[1], q[2]); }
      const grow = clamp(u / 0.12); const end = a0.clone().lerp(a1, grow); const fade = 1 - clamp((u - dur + 0.15) / 0.15);
      const col = f.col || (f.kind === 'zap' ? '#6ae8ff' : '#ff3b2a');
      const used = beams.filter((x) => x.visible).length; const bm = beams[Math.min(used, beams.length - 2)], core = beams[Math.min(used + 1, beams.length - 1)];
      for (const [m, w, c2] of [[bm, f.kind === 'zap' ? 0.05 + Math.abs(Math.sin(t * 50)) * 0.05 : 0.07, col], [core, 0.022, '#ffffff']] as [THREE.Mesh, number, string][]) {
        m.visible = true; const len = a0.distanceTo(end); m.position.copy(a0).lerp(end, 0.5); m.scale.set(w, len, w);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(a0).normalize()); (m.material as THREE.MeshBasicMaterial).color.set(c2); (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade; }
      const cc = new THREE.Color(col); const rr = rng(11);
      for (let i = 0; i < 90; i++) { const s2 = rr(); const p = a0.clone().lerp(end, s2); const j = f.kind === 'zap' ? 0.18 : 0.05; put(p.x + (rr() - 0.5) * j + Math.sin(t * 40 + i) * j * 0.5, p.y + (rr() - 0.5) * j, p.z + (rr() - 0.5) * j, cc.r, cc.g, cc.b); }
      if (grow >= 1) for (let i = 0; i < 70; i++) { const a = rr() * 6.28, el = rr() * 3, d = ((u * 2 + rr()) % 1) * 0.6; put(a1.x + Math.cos(a) * d, a1.y + Math.sin(el) * d, a1.z + Math.sin(a) * d, 1, lerp(cc.g, 1, 0.5), lerp(cc.b, 1, 0.3)); }
      if (tg) { const m = tg.c.aura!.material; m.color.set(col); m.opacity = Math.max(m.opacity, 0.5 * fade * grow); }
    }
    if (f.kind === 'sense' && hero) {
      const rr = rng(21); const o = hero.c.root.position; const hp = new THREE.Vector3(); hero.c.head.getWorldPosition(hp);
      const k = clamp(u / 0.3) * (1 - clamp((u - (f.dur || 1.4)) / 0.4));
      for (let i = 0; i < 160 * k; i++) { const a = rr() * 6.28 + t * 1.5, rd = 0.3 + rr() * 0.9, y = ((rr() + t * 0.5) % 1) * 2.4; put(o.x + Math.cos(a) * rd, o.y + y, o.z + Math.sin(a) * rd, 1, 0.85, 0.35); }
    }
    if (f.kind === 'glowat') { // sparkles swirling round a point (glowing casserole, gadgets, snow globe)
      const q = String(f.arg).split(',').map(Number); const cc = new THREE.Color(f.col || '#7af07a'); const rr = rng(41);
      const k = clamp(u / 0.3) * (1 - clamp((u - (f.dur || 1.6)) / 0.4));
      for (let i = 0; i < 90 * k; i++) { const a = rr() * 6.28 + t * 2.2, rd = 0.08 + rr() * 0.35, y = ((rr() + t * 0.6) % 1) * 0.7; put(q[0] + Math.cos(a) * rd, q[1] + y, q[2] + Math.sin(a) * rd, cc.r, cc.g, cc.b); }
    }
    if (f.kind === 'trail' && hero) {
      const q = String(f.arg).split(',').map(Number); const a1 = new THREE.Vector3(q[0], q.length > 2 ? q[2] : 0.3, q[1]); const a0 = hero.c.root.position.clone().setY(0.25);
      const rr = rng(31); const k = 1 - clamp((u - (f.dur || 2)) / 0.4);
      for (let i = 0; i < 160 * k; i++) { const s2 = (rr() + u * 0.6) % 1; const p = a0.clone().lerp(a1, s2); put(p.x + (rr() - 0.5) * 0.15, p.y + Math.sin(s2 * Math.PI) * 0.5 + (rr() - 0.5) * 0.1, p.z + (rr() - 0.5) * 0.15, 1, 0.85, 0.3); }
      for (let i = 0; i < 60 * k; i++) { const a = rr() * 6.28, d = rr() * 0.35, y = ((rr() + t) % 1) * 0.8; put(a1.x + Math.cos(a) * d, a1.y + y - 0.2, a1.z + Math.sin(a) * d, 1, 0.95, 0.6); }
    }
    if (f.kind === 'confetti') {
      const rr = rng(41); const cols = [[1, 0.3, 0.3], [0.3, 0.7, 1], [1, 0.85, 0.2], [0.4, 1, 0.5], [1, 0.4, 0.9]];
      for (let i = 0; i < 400; i++) { const x = (rr() - 0.5) * 12, z = (rr() - 0.5) * 6, sp = 0.6 + rr() * 0.8; const y = 6 - ((u * sp + rr() * 6) % 6); const c3 = cols[i % 5]; put(x + Math.sin(t * 2 + i) * 0.2, y, z, c3[0] as number, c3[1] as number, c3[2] as number); }
    }
    if (f.kind === 'burst' && frames.vale) {
      const o = frames.vale.c.root.position; const rr = rng(5);
      for (let i = 0; i < 300; i++) { const a = rr() * 6.28, el = rr() * 1.4, sp = 2 + rr() * 6; const d = (u * sp) % 14;
        put(o.x + Math.cos(a) * Math.cos(el) * d, 0.6 + Math.sin(el) * d + d * 0.3, o.z + Math.sin(a) * Math.cos(el) * d, 1, 0.82, 0.3); }
    }
  }
  for (let i = n; i < NP; i++) { pPos[i * 3 + 1] = -999; }
  particles.geometry.attributes.position.needsUpdate = true; (particles.geometry.attributes as any).color.needsUpdate = true;
  // bloom stronger at power moments
  bloom.strength = 0.5 + (P && ['levelup', 'ability'].includes(P.type) && pu >= 0 ? 0.35 : 0) + (R.time === 'night' ? 0.15 : 0);
  composer.render();

  // ---------------- 2D composite
  g2.save(); g2.clearRect(0, 0, W, H);
  g2.drawImage(renderer.domElement, 0, 0, W, H);
  const bigPanel = P && pu >= 0 && P.type !== 'title' && !(series && ['goal', 'end'].includes(P.type));
  if (bigPanel && P.type !== 'end') { g2.fillStyle = `rgba(4,3,10,${0.45 * clamp(pu / 0.2)})`; g2.fillRect(0, 0, W, H); }
  if (R.set === 'end') { g2.fillStyle = 'rgba(4,3,10,0.35)'; g2.fillRect(0, 0, W, H); }
  vignette(g2, R.time === 'night' || R.time === 'blackout' ? 0.6 : 0.42);
  if (!opts.noText) {
    // stat tags
    const tagA = R.set === 'end' ? 0 : bigPanel && P.type !== 'end' ? 0 : 1;
    const proj = (v: THREE.Vector3) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, ok: p.z < 1 && p.z > -1 }; };
    const statsNow = P && (P.type === 'levelup' || P.type === 'drain') && pu > 1.0 ? R.statsAfter : R.statsBefore;
    const tagFor = (c: Character) => { const hp = new THREE.Vector3(); c.head.getWorldPosition(hp); hp.y += 0.42; return proj(hp); };
    if (tagA > 0 && S.spec.stats) {
      for (const { c, lv } of extraFrames) { const p = tagFor(c); if (p.ok && p.x > 40 && p.x < W - 40 && p.y > 140) drawTag(g2, p.x, p.y, '', lv, 'extra', 0.85 * tagA, t); }
      for (const f of fr) {
        const st = statsNow[f.name]; if (!st) continue;
        const p = tagFor(f.c); if (!p.ok || p.x < 60 || p.x > W - 60) continue;
        const mode = f.name === 'milo' ? 'hero' : st.LV === '???' || (f.name === 'vale') ? 'red' : 'gold';
        drawTag(g2, p.x, Math.max(260, p.y), S.cast[f.name]?.name?.split(' ')[0] || f.name, st.LV, mode as any, tagA, t);
      }
    }
    // title + badge
    const first = S.beats[0];
    const isEnd = P?.type === 'end' && pu >= 0;
    if (series) {
      if (bi === 0 && P?.type === 'title') drawSeriesTitle(g2, P.text, P.sub, tb, Math.min(first.dur, 3.0));
      if (R.bug && !isEnd) { const gp = b0.panel?.type === 'goal' ? clamp(1 - Math.abs(tb - (b0.panel.at || 0) - 0.4) / 0.5) : 0; drawBug(g2, R.bug, b0.bug !== undefined ? tb : 0, 1, gp); }
      else drawSeriesBadge(g2, S.spec.series, S.spec.ep, isEnd ? 0 : clamp((t - Math.min(first.dur, 3.0)) / 0.3));
      if (b0.replay || (b0.slow && b0.slow < 0.6 && b0.replay !== false)) drawReplay(g2, t);
      if (b0.lower) drawLower(g2, b0.lower[0], b0.lower[1], tb, b0.dur);
    } else {
      if (bi === 0 && P?.type === 'title') drawTitle(g2, P.text, P.sub, tb, Math.min(first.dur, 2.6));
      const badgeA = R.set === 'end' ? 0 : clamp((t - Math.min(first.dur, 2.6)) / 0.3);
      drawBadge(g2, S.spec.ep, badgeA);
    }
    // pops
    for (const f of fxList(b)) if (f.kind === 'pop') { const who = frames[S.spec.hero || 'milo'] || frames[(S.spec.hero || 'milo') + 'hero'] || fr[0]; let x = W / 2, y = 700; if (who) { const p = tagFor(who.c); x = clamp(p.x, 200, W - 200); y = clamp(p.y, 400, 1200); } drawPop(g2, f.arg, x, y, tb - f.at); }
    // panel
    const left = b0.dur - tb + (bi < S.beats.length - 1 ? 0 : 99);
    if (series && P && pu >= 0) {
      if (P.type === 'end') drawSeriesEnd(g2, P, S.spec.series, pu);
      else if (P.type === 'goal') drawGoal(g2, pu, P.scorer, P.team, P.color || (P.home === false ? NAVY : GREEN));
      else if (P.type === 'card') drawCard(g2, P, pu, left);
      else if (P.type === 'tactics') drawTactics(g2, P, pu, left);
    } else if (P && P.type !== 'title') drawPanel(g2, P, pu, { stats: P.type === 'scan' || P.type === 'stats' ? R.statsAfter : R.statsBefore, names: Object.fromEntries(Object.entries(S.cast).map(([k, v]) => [k, v.name || k])), ep: S.spec.ep }, b.dur - tb + (bi < S.beats.length - 1 ? 0 : 99));
    // captions
    if (R.set !== 'end' && b0.voice && !(series && isEnd)) {
      const ch = captionAt(b0, t);
      const cy = series ? (P && pu >= 0 && ['card', 'tactics'].includes(P.type) ? 1560 : b0.lower && tb < b0.dur - 0.3 ? 1420 : 1460) : bigPanel && ['levelup', 'drain', 'stats'].includes(P.type) ? 1560 : bigPanel ? 1480 : 1400;
      if (ch) {
        if (series && b0.by && S.spec.voices?.[b0.by]) { const v = S.spec.voices[b0.by]; drawSpeaker(g2, v.name, v.color || '#333', cy, clamp((t - b0.voice.t + 0.1) / 0.2)); }
        drawCaption(g2, ch.words, t - ch.start, cy);
      }
    }
  }
  // screen fx
  for (const f of fxList(b)) { const u = ta - f.at; if (u >= 0) drawFx(g2, f.kind, u, t); }
  for (const s of b.sfx || []) if (s[0] === 'impact') { const u = tb - s[1]; if (u >= 0 && !(b.fx || []).some((f: any) => f[0] === 'flash' && Math.abs(f[1] - s[1]) < 0.1)) drawFx(g2, 'flash', u * 1.6, t); }
  // cut flash: a quick white-to-clear on the first frames of each beat (except first)
  if (!S.spec.flow && bi > 0 && tb < 0.06) { g2.fillStyle = 'rgba(255,255,255,0.12)'; g2.fillRect(0, 0, W, H); }
  if (S.spec.flow && bi > 0 && fadeFrom === bi - 1 && tb < DISSOLVE) {
    if (!glided) { g2.globalAlpha = 1 - easeInOut(clamp(tb / DISSOLVE)); g2.drawImage(fadeCv, 0, 0); g2.globalAlpha = 1; }
  }
  g2.restore();
}

// ---------------------------------------------------------------- captions
const chunkCache = new Map<number, { start: number; words: { w: string; hi: boolean }[] }[]>();
function captionAt(b: TimedBeat, t: number) {
  const idx = S.beats.indexOf(b);
  if (!chunkCache.has(idx)) {
    const words: { w: string; hi: boolean; brk: boolean }[] = [];
    let hi = false;
    for (const raw of b.say.split(/\s+/).filter(Boolean)) {
      const starts = raw.startsWith('*'); const ends = /\*[^\w]*$/.test(raw);
      if (starts) hi = true;
      const clean = raw.replace(/\*/g, '');
      words.push({ w: clean.replace(/[,.;:]+$/, ''), hi: hi || (starts && ends), brk: /[,.?!;:]$/.test(clean) });
      if (ends) hi = false;
    }
    const chunks: { words: { w: string; hi: boolean }[]; weight: number }[] = [];
    let cur: typeof words = [];
    for (const w of words) { cur.push(w); if (cur.length >= 3 || w.brk) { chunks.push({ words: cur.map(({ w: ww, hi: h }) => ({ w: ww, hi: h })), weight: cur.reduce((a, x) => a + x.w.length + 2, 0) + (w.brk ? 3 : 0) }); cur = []; } }
    if (cur.length) chunks.push({ words: cur.map(({ w: ww, hi: h }) => ({ w: ww, hi: h })), weight: cur.reduce((a, x) => a + x.w.length + 2, 0) });
    const total = chunks.reduce((a, c) => a + c.weight, 0);
    let acc = 0; const v = b.voice!;
    chunkCache.set(idx, chunks.map((c) => { const s = v.t + (acc / total) * v.dur; acc += c.weight; return { start: s, words: c.words }; }));
  }
  const list = chunkCache.get(idx)!; const v = b.voice!;
  if (t < list[0].start - 0.05 || t > v.t + v.dur + 0.5) return null;
  let cur = list[0]; for (const c of list) if (t >= c.start - 0.05) cur = c;
  return cur;
}

declare global { interface Window { __setup: (s: Setup) => Promise<boolean>; __frame: (t: number, o?: { noText?: boolean; png?: boolean; scale?: number }) => string } }
window.__setup = async (s: Setup) => {
  S = s; setRealistic(!!s.spec.realistic); setHuman(!!s.spec.human);
  await (document as any).fonts.ready;
  for (const f of ['104px Anton', '600 40px Oswald']) await (document as any).fonts.load(f);
  resolve(); setupScene();
  return true;
};
window.__frame = (t, o = {}) => {
  render(t, o);
  if (o.scale && o.scale !== 1) {
    const c = document.createElement('canvas'); c.width = Math.round(W * o.scale); c.height = Math.round(H * o.scale);
    c.getContext('2d')!.drawImage(out, 0, 0, c.width, c.height);
    return o.png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
  }
  return o.png ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.92);
};
