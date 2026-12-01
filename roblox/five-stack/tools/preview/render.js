import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MAT = { // Roblox material -> rough PBR look
  Concrete: [0.9, 0], Brick: [0.95, 0], Asphalt: [0.95, 0], Slate: [0.85, 0], CorrodedMetal: [0.7, 0.5], Metal: [0.45, 0.8],
  DiamondPlate: [0.5, 0.7], WoodPlanks: [0.85, 0], Fabric: [0.95, 0], SmoothPlastic: [0.5, 0], Plastic: [0.6, 0], Glass: [0.1, 0.2],
  Leather: [0.7, 0], Rubber: [0.9, 0], Ice: [0.15, 0], ForceField: [0.5, 0],
};
window.__render = async (data, W, H, views) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d9a27a');
  scene.fog = new THREE.Fog('#c89a80', 120, 420);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const geoBox = new THREE.BoxGeometry(1, 1, 1), geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 20).rotateZ(Math.PI / 2), geoBall = new THREE.SphereGeometry(0.5, 20, 12);
  const mats = new Map();
  const mat = (p) => {
    const key = p.m + p.c.join(',') + p.t;
    if (mats.has(key)) return mats.get(key);
    const col = new THREE.Color(p.c[0], p.c[1], p.c[2]);
    let m;
    if (p.m === 'Neon') m = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), toneMapped: false, transparent: p.t > 0, opacity: 1 - p.t });
    else { const [r, me] = MAT[p.m] || [0.7, 0]; m = new THREE.MeshStandardMaterial({ color: col, roughness: r, metalness: me, transparent: p.t > 0, opacity: 1 - p.t }); }
    mats.set(key, m); return m;
  };
  for (const p of data.parts) {
    if (p.t >= 0.99) continue;
    const g = p.sh === 'Cylinder' ? geoCyl : p.sh === 'Ball' ? geoBall : geoBox;
    const mesh = new THREE.Mesh(g, mat(p));
    const m4 = new THREE.Matrix4().set(p.r[0], p.r[1], p.r[2], p.p[0], p.r[3], p.r[4], p.r[5], p.p[1], p.r[6], p.r[7], p.r[8], p.p[2], 0, 0, 0, 1);
    mesh.applyMatrix4(m4);
    mesh.scale.set(p.s[0], p.s[1], p.s[2]);
    mesh.castShadow = p.m !== 'Neon' && p.s[1] > 0.3; mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // sun low in the west, warm; sky fill
  const sun = new THREE.DirectionalLight('#ffc08a', 2.6); sun.position.set(-200, 70, -60); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -180, right: 180, top: 140, bottom: -140, far: 600 }); sun.shadow.bias = -0.0004;
  scene.add(sun, new THREE.HemisphereLight('#ffd9b8', '#3a3a44', 0.55));
  let n = 0;
  for (const l of data.lights) { if (n++ > 24) break; const pl = new THREE.PointLight(new THREE.Color(...l.c), l.b * 25, l.range, 1.8); pl.position.set(l.p[0], l.p[1] - 0.5, l.p[2]); scene.add(pl); }
  const out = [];
  for (const v of views) {
    const cam = new THREE.PerspectiveCamera(v.fov || 60, W / H, 0.5, 1200);
    cam.position.set(...v.pos); cam.lookAt(new THREE.Vector3(...v.look));
    const comp = new EffectComposer(renderer); comp.addPass(new RenderPass(scene, cam));
    comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.5, 0.5, 0.85)); comp.addPass(new OutputPass());
    comp.render();
    out.push(renderer.domElement.toDataURL('image/jpeg', 0.9));
  }
  return out;
};
