/**
 * Cinematic "Guess the player" quiz Short (1080x1920), rendered deterministically frame by
 * frame: window.__frame(t) draws the moment t seconds into the video and returns a JPEG/PNG.
 * Everything you see is generated here — no photos, footage or third-party artwork.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CARD_IN, COUNT_FROM, COUNT_SECS, ENGAGE, INTRO, REVEAL, ROUND_OUT, buildTimeline, phaseAt } from './timeline.mjs';

export interface Round {
  number: string; // the record value, e.g. "13"
  unit: string; // e.g. "GOALS"
  context: string; // e.g. "at a single World Cup · 1958"
  answer: string; // e.g. "Just Fontaine"
  country: string; // e.g. "France"
  flag: string; // FR | BR | GB-ENG | ...
  options?: string[]; // three choices shown with the countdown; must include `answer`
  say?: string; // how the narrator reads this record
}
export interface Spec {
  sport: string;
  kicker: string; // "GUESS THE"
  title: string; // "FOOTBALL PLAYER"
  subtitle: string; // "FROM EACH WORLD CUP RECORD"
  dare: string; // "I DARE YOU"
  rounds: Round[];
  outro1: string;
  outro2: string;
  outro3: string;
  accent: string; // main accent colour
  challenge?: string; // intro line, default "ONLY 1 IN 10 GET ALL 3"
  engage_text?: string; // like break, default "LEAVE A LIKE"
}

const W = 1080, H = 1920;
const DARE_AT = 2.2; // "I DARE YOU" stamp lands as the narrator says it

// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeInOut = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeBack = (t: number) => { t = clamp(t); const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- textures
function pitchTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1366;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#1d6b2a' : '#237a31'; g.fillRect((i * c.width) / 16, 0, c.width / 16 + 1, c.height); }
  g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 7;
  const m = 60, w = c.width - 2 * m, h = c.height - 2 * m;
  g.strokeRect(m, m, w, h);
  g.beginPath(); g.moveTo(c.width / 2, m); g.lineTo(c.width / 2, c.height - m); g.stroke();
  g.beginPath(); g.arc(c.width / 2, c.height / 2, 170, 0, Math.PI * 2); g.stroke();
  for (const side of [0, 1]) {
    const x = side ? c.width - m : m, dir = side ? -1 : 1;
    g.strokeRect(Math.min(x, x + dir * 300), c.height / 2 - 380, 300, 760);
    g.strokeRect(Math.min(x, x + dir * 110), c.height / 2 - 170, 110, 340);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// tennis: blue hard court with white lines (the camera looks along the court, net across the middle)
function tennisCourtTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1366;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f6a3f'; g.fillRect(0, 0, c.width, c.height); // surround
  const cx = c.width / 2, cy = c.height / 2, L = 1500, Wd = 700, sw = 540; // court length/width, singles width
  g.fillStyle = '#1f5fae'; g.fillRect(cx - L / 2 - 60, cy - Wd / 2 - 60, L + 120, Wd + 120);
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 9;
  g.strokeRect(cx - L / 2, cy - Wd / 2, L, Wd); // doubles
  g.beginPath(); g.moveTo(cx - L / 2, cy - sw / 2); g.lineTo(cx + L / 2, cy - sw / 2); g.moveTo(cx - L / 2, cy + sw / 2); g.lineTo(cx + L / 2, cy + sw / 2); g.stroke();
  g.beginPath(); g.moveTo(cx - L * 0.27, cy - sw / 2); g.lineTo(cx - L * 0.27, cy + sw / 2); g.moveTo(cx + L * 0.27, cy - sw / 2); g.lineTo(cx + L * 0.27, cy + sw / 2); g.stroke();
  g.beginPath(); g.moveTo(cx - L * 0.27, cy); g.lineTo(cx + L * 0.27, cy); g.stroke(); // centre service line
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// golf: fairway stripes with a putting green
function golfTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1366;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#3f8f3a' : '#4aa043'; g.fillRect((i * c.width) / 12, 0, c.width / 12 + 1, c.height); }
  g.fillStyle = '#5fc257'; g.beginPath(); g.ellipse(c.width / 2, c.height / 2, 420, 300, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d9c38a'; g.beginPath(); g.ellipse(c.width / 2 + 560, c.height / 2 - 260, 170, 90, 0.4, 0, Math.PI * 2); g.fill(); // bunker
  g.fillStyle = '#111'; g.beginPath(); g.arc(c.width / 2 + 120, c.height / 2 - 40, 14, 0, Math.PI * 2); g.fill(); // hole
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// athletics: red running track lanes on a green infield
function trackTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1366;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f7a35'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#b8432f'; g.fillRect(0, c.height * 0.28, c.width, c.height * 0.44);
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 6;
  for (let i = 0; i <= 8; i++) { const y = c.height * 0.28 + (i * c.height * 0.44) / 8; g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
  g.lineWidth = 10; g.beginPath(); g.moveTo(c.width * 0.62, c.height * 0.28); g.lineTo(c.width * 0.62, c.height * 0.72); g.stroke(); // finish line
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function tennisBallTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#d7ef3a'; g.fillRect(0, 0, c.width, c.height);
  const r = rng(11); for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,200,0.25)' : 'rgba(120,140,0,0.18)'; g.fillRect(r() * c.width, r() * c.height, 2, 2); } // felt
  g.strokeStyle = '#f7f7ee'; g.lineWidth = 16; g.beginPath();
  for (let x = 0; x <= c.width; x += 8) { const y = c.height / 2 + Math.sin((x / c.width) * Math.PI * 4) * c.height * 0.3; x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function golfBallTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, c.width, c.height);
  for (let y = 12; y < c.height; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < c.width; x += 22) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function surfaceFor(sport: string) {
  const s = (sport || '').toLowerCase();
  if (s.includes('tennis')) return tennisCourtTexture();
  if (s.includes('golf')) return golfTexture();
  if (s.includes('athlet') || s.includes('track')) return trackTexture();
  return pitchTexture();
}
function ballMaterialFor(sport: string) {
  const s = (sport || '').toLowerCase();
  if (s.includes('tennis')) return new THREE.MeshStandardMaterial({ map: tennisBallTexture(), roughness: 0.9 });
  if (s.includes('golf')) return new THREE.MeshStandardMaterial({ map: golfBallTexture(), roughness: 0.35 });
  if (s.includes('athlet') || s.includes('track')) return new THREE.MeshStandardMaterial({ color: '#d4a53a', metalness: 0.9, roughness: 0.25 }); // a gold medal-like shot put
  return new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.32, metalness: 0.05 });
}

function crowdTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#07080f'; g.fillRect(0, 0, c.width, c.height);
  const r = rng(7); const cols = ['#1b2a6b', '#6b1b2a', '#d8d8e8', '#203050', '#5a5a70', '#0d47a1', '#b71c1c', '#f2c94c'];
  for (let i = 0; i < 26000; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.25 + r() * 0.5; g.fillRect(r() * c.width, r() * c.height, 3, 4); }
  for (let y = 0; y < c.height; y += 32) { g.globalAlpha = 0.5; g.fillStyle = '#000'; g.fillRect(0, y, c.width, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, c.width, c.height);
  // 12 pentagon patches at icosahedron vertices (lat/lon), widened toward the poles for equirect
  const phi = Math.atan(0.5);
  const verts: [number, number][] = [[Math.PI / 2, 0], [-Math.PI / 2, 0]];
  for (let i = 0; i < 5; i++) { verts.push([phi, (i * 2 * Math.PI) / 5]); verts.push([-phi, ((i + 0.5) * 2 * Math.PI) / 5]); }
  g.fillStyle = '#111';
  for (const [lat, lon] of verts) {
    const cx = ((lon / (2 * Math.PI)) % 1) * c.width, cy = (0.5 - lat / Math.PI) * c.height;
    const sx = 1 / Math.max(0.25, Math.cos(lat));
    for (const off of [-c.width, 0, c.width]) {
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
        const px = cx + off + Math.cos(a) * 46 * sx, py = cy + Math.sin(a) * 46;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill();
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
  for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo((i * c.width) / 10, 0); g.lineTo((i * c.width) / 10 + 40, c.height); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function glowSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- scene
class Stadium {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 900);
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  ball: THREE.Mesh;
  flashes: THREE.Points;
  confetti: THREE.InstancedMesh;
  confettiSeed: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; s: number }[] = [];
  streaks: THREE.Mesh[] = [];
  dust: THREE.Points;
  cones: THREE.Mesh[] = [];

  constructor(private canvas: HTMLCanvasElement, sport = 'football') {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene.background = new THREE.Color('#010208');
    this.scene.fog = new THREE.FogExp2('#03050f', 0.0042);
    this.scene.add(new THREE.HemisphereLight('#7f9cff', '#081208', 0.55));
    const key = new THREE.DirectionalLight('#fff3dd', 2.2); key.position.set(30, 60, 25); this.scene.add(key);
    const rim = new THREE.DirectionalLight('#5fd0ff', 1.6); rim.position.set(-40, 20, -40); this.scene.add(rim);

    // pitch
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(110, 73), new THREE.MeshStandardMaterial({ map: surfaceFor(sport), roughness: 0.85 }));
    pitch.rotation.x = -Math.PI / 2; this.scene.add(pitch);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 220), new THREE.MeshStandardMaterial({ color: '#0f2a16', roughness: 1 }));
    apron.rotation.x = -Math.PI / 2; apron.position.y = -0.05; this.scene.add(apron);

    // stands: a lathed bowl squashed into an oval
    const prof = [new THREE.Vector2(68, 0), new THREE.Vector2(70, 2), new THREE.Vector2(96, 26), new THREE.Vector2(98, 31), new THREE.Vector2(98.5, 36)];
    const bowlGeo = new THREE.LatheGeometry(prof, 96); bowlGeo.scale(1, 1, 0.74);
    const bowl = new THREE.Mesh(bowlGeo, new THREE.MeshStandardMaterial({ map: crowdTexture(), side: THREE.DoubleSide, roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.14 }));
    this.scene.add(bowl);
    const roofGeo = new THREE.TorusGeometry(99, 1.2, 8, 96); roofGeo.scale(1, 0.74, 1);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe3ff').multiplyScalar(2.2) }));
    roof.rotation.x = Math.PI / 2; roof.position.y = 36.5; this.scene.add(roof);
    const led = new THREE.Mesh(new THREE.CylinderGeometry(69.5, 69.5, 1.3, 96, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2e63').multiplyScalar(1.8), side: THREE.DoubleSide }));
    led.scale.z = 0.74; led.position.y = 1.2; this.scene.add(led);

    // camera flashes in the crowd (twinkle in a shader so it is deterministic per time)
    const r = rng(42); const n = 1400; const pos = new Float32Array(n * 3); const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, k = r(); const rad = 71 + k * 25, y = 2 + k * 24;
      pos.set([Math.cos(a) * rad, y, Math.sin(a) * rad * 0.74], i * 3); ph[i] = r() * 1000;
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    this.flashes = new THREE.Points(fg, new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, tex: { value: glowSprite() } },
      vertexShader: `attribute float phase; uniform float time; varying float vOn;
        void main(){ float f = floor(time*9.0 + phase); vOn = step(0.985, fract(sin(f*12.9898+phase)*43758.5453));
        vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = (vOn>0.5? 900.0 : 0.0)/-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D tex; varying float vOn; void main(){ vec4 c = texture2D(tex, gl_PointCoord); gl_FragColor = vec4(vec3(3.0)*c.a, c.a*vOn); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.scene.add(this.flashes);

    // floodlight towers with volumetric beams
    const coneMat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color('#cfe6ff') } },
      vertexShader: `varying float vY; varying float vF; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.0);
        vec3 n = normalize(normalMatrix*normal); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 color; varying float vY; varying float vF; void main(){ float a = pow(vY, 1.6)*0.19*pow(vF,1.4); gl_FragColor = vec4(color*1.4, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    for (const [x, z] of [[-82, -58], [82, -58], [-82, 58], [82, 58]]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 52, 8), new THREE.MeshStandardMaterial({ color: '#1a1f2e', metalness: 0.7, roughness: 0.4 }));
      tower.position.set(x, 26, z); this.scene.add(tower);
      const head = new THREE.Group(); head.position.set(x * 0.98, 54, z * 0.98); head.lookAt(0, 0, 0); this.scene.add(head);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(6) }));
      head.add(panel);
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: new THREE.Color('#bfe0ff').multiplyScalar(2.5), blending: THREE.AdditiveBlending, depthWrite: false }));
      flare.scale.set(34, 34, 1); head.add(flare);
      const len = Math.hypot(x, 54, z);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(26, len, 32, 1, true), coneMat);
      cone.geometry.translate(0, -len / 2, 0); cone.geometry.rotateX(-Math.PI / 2);
      cone.position.copy(head.position); cone.lookAt(0, 0, 0); this.scene.add(cone); this.cones.push(cone);
    }

    // the match ball
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1.15, 64, 32), ballMaterialFor(sport));
    this.ball.position.set(0, 2.6, 0); this.scene.add(this.ball);
    const ballGlow = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd84d').multiplyScalar(1.6), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    ballGlow.rotation.x = -Math.PI / 2; ballGlow.position.y = 0.05; this.scene.add(ballGlow);

    // drifting dust in the floodlight beams
    const dn = 900; const dp = new Float32Array(dn * 3);
    for (let i = 0; i < dn; i++) dp.set([(r() - 0.5) * 120, r() * 40, (r() - 0.5) * 90], i * 3);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.35, map: glowSprite(), color: new THREE.Color('#dff1ff').multiplyScalar(1.2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);

    // light streaks racing around the stadium
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.18), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 3 ? '#4dd8ff' : '#ffd84d').multiplyScalar(3), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      this.scene.add(s); this.streaks.push(s);
    }

    // reveal confetti
    const cn = 420; const cc = ['#ffd84d', '#ffffff', '#ff2e63', '#4dd8ff', '#3dff8f'];
    this.confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.42), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), cn);
    for (let i = 0; i < cn; i++) {
      const a = r() * Math.PI * 2, up = 0.5 + r();
      this.confettiSeed.push({ p: new THREE.Vector3(0, 2.6, 0), v: new THREE.Vector3(Math.cos(a) * (4 + r() * 10), up * 12, Math.sin(a) * (4 + r() * 10)), r: new THREE.Vector3(r() * 9, r() * 9, r() * 9), s: 0.6 + r() * 0.8 });
      this.confetti.setColorAt(i, new THREE.Color(cc[i % cc.length]).multiplyScalar(1.6));
    }
    this.confetti.visible = false; this.scene.add(this.confetti);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.9, 0.55, 0.78);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  resize(w: number, h: number) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  update(t: number, spec: Spec) {
    const tl = buildTimeline(spec);
    const cam = this.camera;
    let shake = 0;
    let target = new THREE.Vector3(0, 6.5, 0);
    if (t < INTRO) {
      // swoop from above the roof down to pitch level
      const k = easeInOut(t / 2.2);
      const a = lerp(-0.9, -0.15, k);
      const rad = lerp(150, 19, k), y = lerp(70, 4.2, k);
      cam.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      target.set(0, lerp(0, 5.2, k), 0);
      shake = Math.max(0, 1 - Math.abs(t - DARE_AT) * 4) * 0.6;
    } else if (phaseAt(tl, t).kind === 'engage') {
      // like break: slow push-in on the glowing ball
      const lt = phaseAt(tl, t).lt;
      const a = 1.6 + lt * 0.12; const rad = lerp(20, 13, easeInOut(lt / ENGAGE));
      cam.position.set(Math.sin(a) * rad, 4.6, Math.cos(a) * rad);
      target.set(0, 3.6, 0);
      this.ball.rotation.y = t * 2.5; this.ball.position.y = 2.6 + Math.sin(t * 3) * 0.35; this.ball.scale.setScalar(1 + Math.sin(t * 6) * 0.04);
      this.confetti.visible = false;
    } else if (t < tl.outroStart) {
      const ph = phaseAt(tl, t); const i = ph.i ?? 0; const lt = ph.lt;
      const base = -0.15 + i * 1.1;
      const a = base + lt * 0.06;
      const punch = lt > REVEAL ? easeOut((lt - REVEAL) / 0.35) * (1 - easeOut((lt - REVEAL - 1.6) / 1.2)) : 0;
      const into = easeInOut(lt / 0.8);
      const rad = lerp(22, 15.5, into) - punch * 3;
      cam.position.set(Math.sin(a) * rad, 4.0 + Math.sin(lt * 0.5) * 0.3, Math.cos(a) * rad);
      target.set(0, 3.9, 0);
      shake = lt > REVEAL ? Math.max(0, 1 - (lt - REVEAL) * 2.2) * 0.9 : 0;
      this.ball.rotation.y = t * (lt > REVEAL ? 6 : 1.6);
      this.ball.rotation.x = t * 0.7;
      this.ball.position.y = 2.6 + Math.sin(t * 2.2) * 0.2 + (lt > REVEAL ? Math.sin(Math.min(1, (lt - REVEAL) / 0.6) * Math.PI) * 1.6 : 0);
      this.ball.scale.setScalar(1);
      // confetti burst
      const ct = lt - REVEAL;
      this.confetti.visible = ct > 0 && ct < 2.6;
      if (this.confetti.visible) {
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
        this.confettiSeed.forEach((c, k) => {
          const p = c.p.clone().addScaledVector(c.v, ct).add(new THREE.Vector3(0, -9 * ct * ct, 0));
          e.set(c.r.x * ct, c.r.y * ct, c.r.z * ct); q.setFromEuler(e); sc.setScalar(c.s * (1 - clamp((ct - 2.0) / 0.6)));
          m.compose(p, q, sc); this.confetti.setMatrixAt(k, m);
        });
        this.confetti.instanceMatrix.needsUpdate = true;
      }
    } else {
      const ot = t - tl.outroStart;
      const k = easeInOut(ot / OUTRO_PULL);
      const a = 2.2 + ot * 0.08;
      const rad = lerp(17, 70, k), y = lerp(4, 34, k);
      cam.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      target.set(0, lerp(8.5, 4, k), 0);
      this.confetti.visible = false;
      this.ball.scale.setScalar(Math.max(0.001, 1 - easeOut(ot / 0.35)));
      shake = Math.max(0, 1 - Math.abs(ot - 0.3) * 4) * 0.5;
    }
    if (shake > 0) {
      const r = rng(Math.floor(t * 60));
      cam.position.x += (r() - 0.5) * shake; cam.position.y += (r() - 0.5) * shake;
    }
    cam.lookAt(target);

    (this.flashes.material as THREE.ShaderMaterial).uniforms.time.value = t;
    this.dust.rotation.y = t * 0.02;
    this.streaks.forEach((s, i) => {
      const sp = 0.25 + (i % 5) * 0.06;
      const a = (i / this.streaks.length) * Math.PI * 2 + t * sp;
      const y = 6 + (i % 6) * 4.2;
      s.position.set(Math.cos(a) * 88, y, Math.sin(a) * 88 * 0.74);
      s.rotation.y = -a + Math.PI / 2;
    });
    this.cones.forEach((c, i) => { ((c.material as THREE.ShaderMaterial).uniforms.color.value as THREE.Color).setHSL(0.58, 0.4, 0.75 + Math.sin(t * 2 + i) * 0.03); });
  }

  render() {
    this.composer.render();
  }
}
const OUTRO_PULL = 3.0;

// ---------------------------------------------------------------- 2D overlay
const ACCENT_GOLD = ['#fff3b0', '#ffd84d', '#ff9f1c'];

function drawFlag(g: CanvasRenderingContext2D, code: string, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 10); g.clip();
  if (code === 'FR') { ['#0055a4', '#ffffff', '#ef4135'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + (i * w) / 3, y, w / 3 + 1, h); }); }
  else if (code === 'BR') {
    g.fillStyle = '#009c3b'; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(x + w * 0.08, y + h / 2); g.lineTo(x + w / 2, y + h * 0.1); g.lineTo(x + w * 0.92, y + h / 2); g.lineTo(x + w / 2, y + h * 0.9); g.closePath(); g.fill();
    g.fillStyle = '#002776'; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.24, 0, Math.PI * 2); g.fill();
  } else if (code === 'GB-ENG') {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); g.fillStyle = '#ce1124';
    g.fillRect(x + w / 2 - h * 0.1, y, h * 0.2, h); g.fillRect(x, y + h * 0.4, w, h * 0.2);
  } else if (code === 'ES') {
    g.fillStyle = '#aa151b'; g.fillRect(x, y, w, h); g.fillStyle = '#f1bf00'; g.fillRect(x, y + h / 4, w, h / 2);
  } else if (code === 'RS') {
    ['#c6363c', '#0c4076', '#ffffff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + (i * h) / 3, w, h / 3 + 1); });
  } else if (code === 'ZA') {
    g.fillStyle = '#e03c31'; g.fillRect(x, y, w, h / 2); g.fillStyle = '#001489'; g.fillRect(x, y + h / 2, w, h / 2);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y - h * 0.05); g.lineTo(x + w * 0.42, y + h * 0.4); g.lineTo(x + w, y + h * 0.4); g.lineTo(x + w, y + h * 0.6); g.lineTo(x + w * 0.42, y + h * 0.6); g.lineTo(x, y + h * 1.05); g.closePath(); g.fill();
    g.fillStyle = '#007749'; g.beginPath(); g.moveTo(x, y + h * 0.08); g.lineTo(x + w * 0.38, y + h * 0.45); g.lineTo(x + w, y + h * 0.45); g.lineTo(x + w, y + h * 0.55); g.lineTo(x + w * 0.38, y + h * 0.55); g.lineTo(x, y + h * 0.92); g.closePath(); g.fill();
    g.fillStyle = '#ffb81c'; g.beginPath(); g.moveTo(x, y + h * 0.2); g.lineTo(x + w * 0.3, y + h / 2); g.lineTo(x, y + h * 0.8); g.closePath(); g.fill();
    g.fillStyle = '#000000'; g.beginPath(); g.moveTo(x, y + h * 0.28); g.lineTo(x + w * 0.24, y + h / 2); g.lineTo(x, y + h * 0.72); g.closePath(); g.fill();
  } else if (code === 'GB') {
    g.fillStyle = '#012169'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke();
    g.strokeStyle = '#c8102e'; g.lineWidth = h * 0.07; g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(x + w / 2 - h * 0.17, y, h * 0.34, h); g.fillRect(x, y + h / 2 - h * 0.17, w, h * 0.34);
    g.fillStyle = '#c8102e'; g.fillRect(x + w / 2 - h * 0.1, y, h * 0.2, h); g.fillRect(x, y + h / 2 - h * 0.1, w, h * 0.2);
  } else if (code === 'US') {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(x, y + (i * h) / 13, w, h / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(x, y, w * 0.4, h * (7 / 13));
    g.fillStyle = '#ffffff'; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { g.beginPath(); g.arc(x + w * 0.04 + c * w * 0.08, y + h * 0.06 + r * h * 0.13, Math.max(1.5, h * 0.025), 0, Math.PI * 2); g.fill(); }
  } else { const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, '#4dd8ff'); gr.addColorStop(1, '#ffd84d'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.roundRect(x, y, w, h, 10); g.stroke();
}

function goldText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font = 'Anton', glow = '#ffb020') {
  g.font = `${size}px ${font}`;
  const gr = g.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
  gr.addColorStop(0, ACCENT_GOLD[0]); gr.addColorStop(0.5, ACCENT_GOLD[1]); gr.addColorStop(1, ACCENT_GOLD[2]);
  g.shadowColor = glow; g.shadowBlur = size * 0.35; g.fillStyle = gr; g.fillText(text, x, y);
  g.shadowBlur = 0; g.lineWidth = Math.max(2, size * 0.025); g.strokeStyle = 'rgba(80,30,0,0.55)'; g.strokeText(text, x, y);
}

function fitFont(g: CanvasRenderingContext2D, text: string, font: string, maxSize: number, maxWidth: number) {
  let s = maxSize; g.font = `${s}px ${font}`;
  while (g.measureText(text).width > maxWidth && s > 20) { s -= 4; g.font = `${s}px ${font}`; }
  return s;
}

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(' '); const lines: string[] = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

let grain: HTMLCanvasElement | null = null;
function grainCanvas() {
  if (grain) return grain;
  grain = document.createElement('canvas'); grain.width = 540; grain.height = 960;
  const g = grain.getContext('2d')!; const im = g.createImageData(540, 960); const r = rng(3);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return grain;
}

function overlay(g: CanvasRenderingContext2D, t: number, spec: Spec, opts: { noText?: boolean }) {
  const tl = buildTimeline(spec);
  // grade: vignette + top/bottom shade + film grain
  const v = g.createRadialGradient(W / 2, H * 0.48, H * 0.25, W / 2, H * 0.5, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,6,0.72)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'soft-light';
  const grade = g.createLinearGradient(0, 0, 0, H); grade.addColorStop(0, 'rgba(0,140,200,0.55)'); grade.addColorStop(0.55, 'rgba(0,0,0,0)'); grade.addColorStop(1, 'rgba(255,140,40,0.45)');
  g.fillStyle = grade; g.fillRect(0, 0, W, H); g.restore();
  if (!opts.noText) {
    const top = g.createLinearGradient(0, 0, 0, 420); top.addColorStop(0, 'rgba(0,0,8,0.7)'); top.addColorStop(1, 'rgba(0,0,8,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 420);
  }
  g.save(); g.globalAlpha = 0.07; g.globalCompositeOperation = 'overlay';
  const gc = grainCanvas(); const r = rng(Math.floor(t * 30)); g.drawImage(gc, -r() * 200, -r() * 200, W + 400, H + 400); g.restore();
  if (opts.noText) return;

  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (t < INTRO) {
    const a = easeOut((t - 0.25) / 0.5), b = easeBack((t - 0.45) / 0.55), c = easeOut((t - 0.8) / 0.5);
    g.globalAlpha = a; g.font = '700 70px Oswald'; g.fillStyle = '#ffffff'; g.shadowColor = '#4dd8ff'; g.shadowBlur = 24;
    g.fillText(spec.kicker, W / 2, 600 - (1 - a) * 40); g.shadowBlur = 0;
    g.save(); g.translate(W / 2, 770); g.scale(0.6 + b * 0.4, 0.6 + b * 0.4); g.globalAlpha = clamp(b * 1.5);
    goldText(g, spec.title, 0, 0, fitFont(g, spec.title, 'Anton', 168, 980)); g.restore();
    g.globalAlpha = c; g.font = '500 52px Oswald'; g.fillStyle = '#d9ecff'; g.fillText(spec.subtitle, W / 2, 870 + (1 - c) * 30);
    // "I DARE YOU" stamp slam
    if (t > DARE_AT) {
      const s = easeBack((t - DARE_AT) / 0.28); const sc = lerp(2.6, 1, s);
      g.save(); g.translate(W / 2, 1080); g.rotate(-0.07); g.scale(sc, sc); g.globalAlpha = clamp((t - DARE_AT) / 0.12);
      g.fillStyle = '#e8173c'; g.shadowColor = '#ff2e63'; g.shadowBlur = 50; g.beginPath(); g.roundRect(-300, -95, 600, 150, 18); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
      g.font = '112px Anton'; g.fillStyle = '#ffffff'; g.fillText(spec.dare, 0, 20); g.restore();
      const fl = clamp(1 - (t - DARE_AT) / 0.25); if (fl > 0) { g.globalAlpha = fl * 0.6; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
    }
    // challenge line after the stamp
    const ch = easeBack((t - 3.2) / 0.4);
    if (ch > 0) {
      g.save(); g.translate(W / 2, 1290); g.scale(lerp(0.6, 1, ch), lerp(0.6, 1, ch)); g.globalAlpha = clamp(ch * 1.5);
      g.fillStyle = 'rgba(8,14,30,0.75)'; g.strokeStyle = spec.accent; g.lineWidth = 4; g.beginPath(); g.roundRect(-400, -62, 800, 104, 52); g.fill(); g.stroke();
      g.font = '700 54px Oswald'; g.fillStyle = '#ffffff'; g.fillText(spec.challenge || 'ONLY 1 IN 10 GET ALL 3', 0, 10); g.restore();
    }
    g.globalAlpha = 1;
    return;
  }

  const phase = phaseAt(tl, t);
  if (phase.kind === 'engage') { engageOverlay(g, phase.lt, spec); return; }
  if (t < tl.outroStart) {
    const i = phase.i ?? 0;
    const lt = phase.lt;
    const rd = spec.rounds[i];
    const out = easeInOut((lt - ROUND_OUT) / 0.4);
    // header
    g.globalAlpha = 1; g.font = '700 44px Oswald'; g.fillStyle = 'rgba(255,255,255,0.92)';
    g.fillText(`${spec.kicker} ${spec.title}`, W / 2, 150);
    // round badge with streak
    const bIn = easeBack(lt / 0.45);
    g.save(); g.translate(W / 2 + (1 - bIn) * -700, 250); g.globalAlpha = 1 - out;
    g.fillStyle = spec.accent; g.shadowColor = spec.accent; g.shadowBlur = 30;
    g.beginPath(); g.roundRect(-190, -52, 380, 84, 42); g.fill(); g.shadowBlur = 0;
    g.font = '58px Anton'; g.fillStyle = '#06101f'; g.fillText(i === spec.rounds.length - 1 && spec.rounds.length > 1 ? 'FINAL ROUND' : `ROUND ${i + 1}/${spec.rounds.length}`, 0, 12); g.restore();

    // record card (kept in YouTube's safe zone: top ~200px and bottom ~420px are covered by its UI)
    const cIn = easeBack((lt - CARD_IN) / 0.5);
    if (lt > CARD_IN) {
      const cy = 640 - out * 120;
      g.save(); g.translate(W / 2, cy); g.scale(0.75 + cIn * 0.25, 0.75 + cIn * 0.25); g.globalAlpha = clamp(cIn * 1.4) * (1 - out);
      g.fillStyle = 'rgba(8,14,30,0.62)'; g.strokeStyle = 'rgba(160,220,255,0.55)'; g.lineWidth = 3;
      g.shadowColor = 'rgba(77,216,255,0.6)'; g.shadowBlur = 40; g.beginPath(); g.roundRect(-430, -230, 860, 450, 40); g.fill(); g.shadowBlur = 0; g.stroke();
      const shine = g.createLinearGradient(-430, -230, 430, 220); shine.addColorStop(0, 'rgba(255,255,255,0.14)'); shine.addColorStop(0.45, 'rgba(255,255,255,0)'); g.fillStyle = shine; g.fill();
      const num = parseFloat(rd.number); const k = easeOut((lt - CARD_IN - 0.1) / 0.9);
      const dec = (String(rd.number).split('.')[1] || '').length; // keep decimals (10.49, 43.03)
      const shown = isNaN(num) ? rd.number : k >= 1 ? rd.number : (num * k).toFixed(dec);
      goldText(g, shown, 0, 30, 240);
      g.font = '700 64px Oswald'; g.fillStyle = '#ffffff'; g.shadowColor = '#4dd8ff'; g.shadowBlur = 18; g.fillText(rd.unit, 0, 115); g.shadowBlur = 0;
      g.font = '500 42px Oswald'; g.fillStyle = '#bcd6ff';
      wrap(g, rd.context, 760).forEach((ln, j) => g.fillText(ln, 0, 178 + j * 48));
      g.restore();
    }

    // countdown ring around the ball
    const RING_Y = 1075;
    const cs = lt - COUNT_FROM;
    if (cs > 0 && lt < REVEAL) {
      const n = Math.max(1, COUNT_SECS - Math.floor(cs));
      const frac = cs % 1; const pulse = 1 + (1 - easeOut(frac / 0.25)) * 0.18;
      const col = n === 1 ? '#ff2e63' : '#4dd8ff';
      g.save(); g.globalAlpha = clamp(cs / 0.2);
      g.lineWidth = 14; g.strokeStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(W / 2, RING_Y, 112, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 30; g.lineCap = 'round';
      g.beginPath(); g.arc(W / 2, RING_Y, 112, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cs / COUNT_SECS)); g.stroke();
      g.translate(W / 2, RING_Y); g.scale(pulse, pulse); g.font = '130px Anton'; g.fillStyle = '#fff'; g.shadowBlur = 40; g.fillText(String(n), 0, 46);
      g.restore();
    }

    // three answer options: appear with the countdown, correct one lights up at the reveal
    const rv = lt - REVEAL;
    const options = rd.options && rd.options.length ? rd.options : [rd.answer];
    if (cs > 0) {
      options.forEach((opt, j) => {
        const inK = easeBack((cs - j * 0.12) / 0.4);
        if (inK <= 0) return;
        const correct = opt === rd.answer;
        const y = 1250 + j * 102 - out * 120;
        const dir = j % 2 ? 1 : -1;
        const pop = rv > 0 && correct ? 1 + Math.sin(Math.min(1, rv / 0.5) * Math.PI) * 0.08 : 1;
        g.save(); g.translate(W / 2 + (1 - inK) * dir * 800, y); g.scale(pop, pop);
        g.globalAlpha = clamp(inK * 1.5) * (1 - out) * (rv > 0 && !correct ? lerp(1, 0.38, clamp(rv / 0.3)) : 1);
        const win = rv > 0 && correct;
        g.fillStyle = win ? '#16c763' : 'rgba(10,18,36,0.78)';
        g.strokeStyle = win ? '#b6ffd2' : 'rgba(160,220,255,0.6)'; g.lineWidth = 3;
        g.shadowColor = win ? '#3dff8f' : 'rgba(77,216,255,0.45)'; g.shadowBlur = win ? 45 : 18;
        g.beginPath(); g.roundRect(-350, -43, 700, 86, 43); g.fill(); g.shadowBlur = 0; g.stroke();
        // letter badge
        g.fillStyle = win ? '#ffffff' : spec.accent; g.beginPath(); g.arc(-300, 0, 30, 0, Math.PI * 2); g.fill();
        g.font = '40px Anton'; g.fillStyle = win ? '#0b7a3c' : '#06101f'; g.fillText('ABC'[j], -300, 14);
        g.font = '700 46px Oswald'; g.fillStyle = '#ffffff'; g.textAlign = 'left';
        g.fillText(opt.toUpperCase(), -250, 16); g.textAlign = 'center';
        if (rv > 0) {
          g.font = '52px Anton'; g.globalAlpha *= clamp(rv / 0.2);
          g.fillStyle = correct ? '#ffffff' : '#ff4d6d'; g.fillText(correct ? '✓' : '✕', 300, 18);
        }
        g.restore();
      });
    }

    // reveal: the name in gold above the options, country + flag underneath
    if (rv > 0) {
      const s2 = easeBack(rv / 0.42); const fade = 1 - out;
      g.save(); g.translate(W / 2, 1050 - out * 120); g.scale(lerp(1.7, 1, s2), lerp(1.7, 1, s2)); g.globalAlpha = clamp(rv / 0.15) * fade;
      const name = rd.answer.toUpperCase();
      goldText(g, name, 0, 30, fitFont(g, name, 'Anton', 150, 960), 'Anton', '#ffcc33');
      g.restore();
      const fIn = easeOut((rv - 0.25) / 0.4);
      g.save(); g.globalAlpha = fIn * fade; g.translate(0, (1 - fIn) * 20 - out * 120);
      g.font = '700 46px Oswald'; const cw = g.measureText(rd.country.toUpperCase()).width;
      const fw = 84, fh = 56, total = fw + 20 + cw; const x0 = W / 2 - total / 2;
      drawFlag(g, rd.flag, x0, 1106, fw, fh);
      g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.fillText(rd.country.toUpperCase(), x0 + fw + 20, 1150); g.textAlign = 'center';
      g.restore();
      const fl = clamp(1 - rv / 0.3); if (fl > 0) { g.globalAlpha = fl * 0.85; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    }
    return;
  }

  // outro: score ranks, comment your score, follow
  const ot = t - tl.outroStart;
  const a = easeBack(ot / 0.45);
  g.globalAlpha = clamp(a * 1.4); g.font = '700 64px Oswald'; g.fillStyle = '#ffffff'; g.shadowColor = '#4dd8ff'; g.shadowBlur = 20;
  g.fillText(spec.outro1, W / 2, 330); g.shadowBlur = 0;
  const ranks: [string, string, string][] = [['3/3', 'LEGEND', '#ffd84d'], ['2/3', 'REAL FAN', '#4dd8ff'], ['1/3', 'ROOKIE', '#b6c2d9'], ['0/3', 'REMATCH TOMORROW', '#ff6b81']];
  ranks.forEach(([sc, name, col], j) => {
    const k = easeBack((ot - 0.5 - j * 0.35) / 0.4); if (k <= 0) return;
    const y = 470 + j * 112;
    g.save(); g.translate(W / 2 + (1 - k) * (j % 2 ? 700 : -700), y); g.globalAlpha = clamp(k * 1.5);
    g.fillStyle = 'rgba(8,14,30,0.72)'; g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.roundRect(-380, -46, 760, 92, 46); g.fill(); g.stroke();
    g.font = '58px Anton'; g.fillStyle = col; g.textAlign = 'left'; g.fillText(sc, -330, 20);
    g.font = '700 48px Oswald'; g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.fillText(name, 330, 17); g.textAlign = 'center';
    g.restore();
  });
  const b = easeOut((ot - 2.4) / 0.5), c = easeBack((ot - 3.0) / 0.5);
  g.save(); g.translate(W / 2, 1010); g.scale(0.7 + b * 0.3, 0.7 + b * 0.3); g.globalAlpha = clamp(b);
  goldText(g, spec.outro2, 0, 0, fitFont(g, spec.outro2, 'Anton', 140, 980)); g.restore();
  g.save(); g.translate(W / 2, 1200); g.scale(lerp(0.6, 1, c) * (1 + Math.max(0, Math.sin(ot * 5)) * 0.04 * clamp(ot - 3.5)), lerp(0.6, 1, c)); g.globalAlpha = clamp(c * 1.5);
  g.fillStyle = spec.accent; g.shadowColor = spec.accent; g.shadowBlur = 40; g.beginPath(); g.roundRect(-360, -70, 720, 110, 55); g.fill(); g.shadowBlur = 0;
  g.font = '62px Anton'; g.fillStyle = '#06101f'; g.fillText(spec.outro3, 0, 12); g.restore();
  const fl = clamp(1 - Math.abs(ot - 0.3) / 0.15); if (fl > 0) { g.globalAlpha = fl * 0.35; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
  g.globalAlpha = 1;
}

// like break before the final round: "2/2 SO FAR?" + a big pulsing like button
function drawHeart(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath(); g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
  g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); g.closePath();
}
function engageOverlay(g: CanvasRenderingContext2D, lt: number, spec: Spec) {
  const done = spec.rounds.length - 1;
  const a = easeBack(lt / 0.4), b = easeBack((lt - 0.5) / 0.45), c = easeBack((lt - 2.4) / 0.4), out = easeInOut((lt - (ENGAGE - 0.35)) / 0.35);
  g.globalAlpha = 1; g.font = '700 44px Oswald'; g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillText(`${spec.kicker} ${spec.title}`, W / 2, 150);
  g.save(); g.translate(W / 2, 520); g.scale(lerp(1.8, 1, a), lerp(1.8, 1, a)); g.globalAlpha = clamp(a * 1.5) * (1 - out);
  goldText(g, `${done}/${done} SO FAR?`, 0, 0, 150); g.restore();
  // like button
  const pulse = 1 + Math.max(0, Math.sin(lt * 7)) * 0.08;
  g.save(); g.translate(W / 2, 830); g.scale(b * pulse, b * pulse); g.globalAlpha = clamp(b * 1.5) * (1 - out);
  g.fillStyle = '#ff2e63'; g.shadowColor = '#ff2e63'; g.shadowBlur = 60; g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#ffffff'; drawHeart(g, 0, 10, 72); g.fill(); g.restore();
  g.save(); g.globalAlpha = clamp(b * 1.5) * (1 - out); g.font = '700 70px Oswald'; g.fillStyle = '#ffffff'; g.shadowColor = '#ff2e63'; g.shadowBlur = 24;
  g.fillText(spec.engage_text || 'LEAVE A LIKE', W / 2, 1080); g.shadowBlur = 0;
  g.font = '700 52px Oswald'; g.fillStyle = '#ffd84d'; g.fillText('TO UNLOCK THE FINAL ROUND', W / 2, 1150); g.restore();
  // floating hearts
  for (let k = 0; k < 9; k++) {
    const st = 0.6 + k * 0.35; const p = (lt - st) / 2.2; if (p <= 0 || p >= 1) continue;
    const x = W / 2 + Math.sin(k * 2.3) * 260 + Math.sin(p * 6 + k) * 30, y = 900 - p * 600;
    g.save(); g.globalAlpha = (1 - p) * 0.9 * (1 - out); g.fillStyle = k % 2 ? '#ff2e63' : '#ff8fab'; drawHeart(g, x, y, 22 + (k % 3) * 8); g.fill(); g.restore();
  }
  // final round teaser
  g.save(); g.translate(W / 2, 1300); g.scale(lerp(0.5, 1, c), lerp(0.5, 1, c)); g.globalAlpha = clamp(c * 1.5) * (1 - out);
  g.fillStyle = spec.accent; g.shadowColor = spec.accent; g.shadowBlur = 30; g.beginPath(); g.roundRect(-300, -55, 600, 96, 48); g.fill(); g.shadowBlur = 0;
  g.font = '56px Anton'; g.fillStyle = '#06101f'; g.fillText('FINAL ROUND', 0, 12); g.restore();
  g.globalAlpha = 1;

}

// ---------------------------------------------------------------- page API
let stadium: Stadium | null = null;
let spec: Spec | null = null;
let out: HTMLCanvasElement;
let gl: HTMLCanvasElement;

declare global { interface Window { __setup: (s: Spec) => Promise<boolean>; __frame: (t: number, o?: { noText?: boolean; scale?: number; png?: boolean }) => string; __duration: () => number; } }

window.__setup = async (s: Spec) => {
  spec = s;
  await Promise.all([document.fonts.load('100px Anton'), document.fonts.load('700 60px Oswald'), document.fonts.load('500 60px Oswald')]);
  gl = document.createElement('canvas');
  out = document.createElement('canvas');
  stadium = new Stadium(gl, s.sport);
  return true;
};

window.__duration = () => buildTimeline(spec!).total;

/** Render the frame at time t. 3D is drawn at 2/3 resolution and upscaled (bloom hides it);
 *  all text is drawn at full resolution so it stays razor sharp. */
window.__frame = (t, o = {}) => {
  const scale = o.scale ?? 1;
  const gw = Math.round(720 * scale), gh = Math.round(1280 * scale);
  if (gl.width !== gw || gl.height !== gh) stadium!.resize(gw, gh);
  stadium!.update(t, spec!);
  stadium!.render();
  out.width = W * scale; out.height = H * scale;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(gl, 0, 0, out.width, out.height);
  g.save(); g.scale(scale, scale); overlay(g, t, spec!, o); g.restore();
  return o.png ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.93);
};
