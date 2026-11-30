import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { HQAsset } from '../../types';
import { M, glass, holo, holoWire, neon, surface } from '../materials';
import { screenTexture } from '../textures';

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 28);
const sphere = new THREE.SphereGeometry(1, 20, 14);
const plane = new THREE.PlaneGeometry(1, 1);
const torus = new THREE.TorusGeometry(1, 0.025, 8, 64);
const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
const ringFlat = (inner: number) => new THREE.RingGeometry(inner, 1, 64).rotateX(-Math.PI / 2);
const ring90 = ringFlat(0.9);
const ring96 = ringFlat(0.96);
const octa = new THREE.OctahedronGeometry(0.3);
const sandCone = new THREE.ConeGeometry(0.28, 0.32, 20);
const glassCone = new THREE.ConeGeometry(0.38, 0.7, 24, 1, true);
const capsule = new THREE.CapsuleGeometry(0.42, 1.4, 6, 18).rotateZ(Math.PI / 2);
const dome = new THREE.SphereGeometry(2.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);

interface DecorProps {
  asset: HQAsset;
  color: string;
  accent: string;
  /** 0..1 how busy the room is: drives animation speed / brightness */
  activity: number;
}

function Spin({ speed = 0.5, axis = 'y', children, ...rest }: { speed?: number; axis?: 'x' | 'y' | 'z'; children: ReactNode } & JSX.IntrinsicElements['group']) {
  const g = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    g.current.rotation[axis] += speed * dt;
  });
  return <group ref={g} {...rest}>{children}</group>;
}

function Bob({ amp = 0.08, freq = 1.2, children, ...rest }: { amp?: number; freq?: number; children: ReactNode } & JSX.IntrinsicElements['group']) {
  const g = useRef<THREE.Group>(null!);
  const base = useRef<number | null>(null);
  const seed = useMemo(() => Math.random() * 6, []);
  useFrame(({ clock }) => {
    if (base.current === null) base.current = g.current.position.y;
    g.current.position.y = base.current + Math.sin(clock.elapsedTime * freq + seed) * amp;
  });
  return <group ref={g} {...rest}>{children}</group>;
}

/** Glowing projector base used under holograms. */
function Projector({ r, color }: { r: number; color: string }) {
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.08, 0]} scale={[r, 0.16, r]} />
      <mesh geometry={ring90} material={neon(color, 2.2)} position={[0, 0.17, 0]} scale={[r * 0.95, 1, r * 0.95]} />
      <mesh geometry={disc} material={holo(color, 0.35)} position={[0, 0.171, 0]} scale={[r * 0.85, 1, r * 0.85]} />
    </group>
  );
}

// ------------------------------------------------------------------ DNA LAB

function Helix({ color, accent, activity }: DecorProps) {
  const pairs = 22;
  const items = useMemo(() => {
    const out: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
    for (let i = 0; i < pairs; i++) {
      const t = i * 0.55;
      const y = 0.5 + i * 0.105;
      out.push({ a: new THREE.Vector3(Math.cos(t) * 0.42, y, Math.sin(t) * 0.42), b: new THREE.Vector3(-Math.cos(t) * 0.42, y, -Math.sin(t) * 0.42) });
    }
    return out;
  }, []);
  return (
    <group>
      <Projector r={0.85} color={color} />
      <mesh geometry={cyl} material={glass(color)} position={[0, 1.65, 0]} scale={[0.72, 2.9, 0.72]} />
      <mesh geometry={torus} material={neon(color, 2)} position={[0, 3.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.72} />
      <Spin speed={0.4 + activity * 1.2}>
        {items.map(({ a, b }, i) => (
          <group key={i}>
            <mesh geometry={sphere} material={neon(color, 2.4)} position={a} scale={0.065} />
            <mesh geometry={sphere} material={neon(accent, 2.4)} position={b} scale={0.065} />
            <mesh geometry={box} material={holo(color, 0.5)} position={[0, a.y, 0]} rotation={[0, -Math.atan2(a.z, a.x), 0]} scale={[0.84, 0.015, 0.015]} />
          </group>
        ))}
      </Spin>
    </group>
  );
}

function LabBench({ asset, color, accent }: DecorProps) {
  const len = Number(asset.props.length ?? 3.5);
  const tubes = Math.floor(len / 0.32);
  return (
    <group>
      <mesh geometry={box} material={M.desk()} position={[0, 0.45, 0]} scale={[len, 0.9, 0.8]} />
      <mesh geometry={box} material={M.deskTop()} position={[0, 0.92, 0]} scale={[len + 0.05, 0.05, 0.85]} />
      <mesh geometry={box} material={neon(color, 1.8)} position={[0, 0.88, 0.43]} scale={[len, 0.03, 0.02]} />
      {Array.from({ length: tubes }).map((_, i) => (
        <mesh key={i} geometry={cyl} material={neon(i % 3 === 0 ? accent : color, 1.6, 0.85)}
          position={[-len / 2 + 0.25 + i * 0.32, 1.1, -0.15]} scale={[0.05, 0.3 + (i % 3) * 0.06, 0.05]} />
      ))}
      <mesh geometry={box} material={M.metal()} position={[len / 2 - 0.5, 1.15, 0.1]} scale={[0.6, 0.4, 0.45]} />
      <mesh geometry={plane} material={neon(color, 1.2, 0.9)} position={[len / 2 - 0.5, 1.18, 0.33]} scale={[0.45, 0.22, 1]} />
    </group>
  );
}

function SpecimenTank({ color, accent }: DecorProps) {
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.12, 0]} scale={[0.5, 0.24, 0.5]} />
      <mesh geometry={cyl} material={holo(color, 0.22, 1.2)} position={[0, 1.2, 0]} scale={[0.42, 1.9, 0.42]} />
      <mesh geometry={cyl} material={M.trim()} position={[0, 2.2, 0]} scale={[0.5, 0.14, 0.5]} />
      <mesh geometry={torus} material={neon(color, 2)} position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.48} />
      <Bob amp={0.12} freq={0.8}>
        <mesh geometry={sphere} material={neon(accent, 1.6, 0.9)} position={[0, 1.2, 0]} scale={0.16} />
      </Bob>
    </group>
  );
}

function Centrifuge({ color }: DecorProps) {
  return (
    <group>
      <mesh geometry={cyl} material={M.desk()} position={[0, 0.45, 0]} scale={[0.55, 0.9, 0.55]} />
      <mesh geometry={torus} material={neon(color, 2)} position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.55} />
      <Spin speed={6}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} geometry={cyl} material={neon(color, 1.5)} position={[Math.cos(i * 1.047) * 0.32, 1.02, Math.sin(i * 1.047) * 0.32]} scale={[0.06, 0.22, 0.06]} />
        ))}
      </Spin>
      <mesh geometry={sphere} material={glass(color)} position={[0, 0.95, 0]} scale={[0.55, 0.3, 0.55]} />
    </group>
  );
}

// ------------------------------------------------------------------ WAR ROOM

function HoloTable({ color, accent, activity }: DecorProps) {
  return (
    <group>
      <mesh geometry={cyl} material={M.desk()} position={[0, 0.42, 0]} scale={[1.9, 0.84, 1.9]} />
      <mesh geometry={cyl} material={M.dark()} position={[0, 0.86, 0]} scale={[2.05, 0.06, 2.05]} />
      <mesh geometry={torus} material={neon(color, 2.6)} position={[0, 0.89, 0]} rotation={[Math.PI / 2, 0, 0]} scale={2.05} />
      <mesh geometry={disc} material={holo(color, 0.3)} position={[0, 0.9, 0]} scale={1.85} />
      <Spin speed={0.3 + activity}>
        <mesh geometry={ring96} material={holo(color, 0.7)} position={[0, 1.15, 0]} scale={1.5} />
        <mesh geometry={ring96} material={holo(accent, 0.6)} position={[0, 1.35, 0]} scale={1.0} />
        <mesh geometry={box} material={holo(color, 0.5)} position={[0.75, 1.15, 0]} scale={[1.5, 0.01, 0.02]} />
      </Spin>
      {/* tactical "terrain" blocks */}
      {[[-0.6, 0.3, 0.35], [0.5, -0.5, 0.55], [0.2, 0.7, 0.25], [-0.4, -0.6, 0.45], [0.9, 0.2, 0.3]].map(([x, z, h], i) => (
        <mesh key={i} geometry={box} material={holo(i % 2 ? accent : color, 0.45)} position={[x, 0.9 + h / 2, z]} scale={[0.25, h, 0.25]} />
      ))}
      <Bob amp={0.1} freq={1.5}>
        <mesh geometry={sphere} material={holoWire(color, 0.7)} position={[0, 2.1, 0]} scale={0.45} />
      </Bob>
    </group>
  );
}

const wallScreenMats = new Map<string, THREE.MeshBasicMaterial>();
function WallScreen({ asset, color }: DecorProps) {
  const w = Number(asset.props.width ?? 3);
  const pattern = String(asset.props.pattern ?? 'code');
  const key = `${pattern}|${color}`;
  let mat = wallScreenMats.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: screenTexture(pattern, color), toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) });
    wallScreenMats.set(key, mat);
  }
  const h = Math.min(1.5, w * 0.48);
  return (
    <group position={[0, 1.75, 0]}>
      <mesh geometry={box} material={M.dark()} scale={[w + 0.12, h + 0.12, 0.06]} />
      <mesh geometry={plane} material={mat} position={[0, 0, 0.035]} scale={[w, h, 1]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, -h / 2 - 0.08, 0.03]} scale={[w + 0.12, 0.03, 0.03]} />
    </group>
  );
}

// ------------------------------------------------------------------ BRAIN ROOM

function HoloBrain({ color, accent, activity }: DecorProps) {
  const pts = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = 420;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // two hemispheres
      const side = i % 2 ? 1 : -1;
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1);
      const r = 0.55 + Math.random() * 0.1;
      arr[i * 3] = side * 0.08 + Math.sin(v) * Math.cos(u) * r * 0.62 + side * 0.25;
      arr[i * 3 + 1] = Math.cos(v) * r * 0.72;
      arr[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r;
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  const ptsMat = useMemo(() => new THREE.PointsMaterial({ color: new THREE.Color(accent).multiplyScalar(2.2), size: 0.045, toneMapped: false, transparent: true, opacity: 0.95 }), [accent]);
  const core = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const s = 1 + Math.sin(clock.elapsedTime * (2 + activity * 4)) * 0.06;
    core.current.scale.setScalar(0.32 * s);
  });
  return (
    <group>
      <Projector r={1.1} color={color} />
      <mesh geometry={cyl} material={holo(color, 0.08)} position={[0, 1.2, 0]} scale={[1.0, 2.0, 1.0]} />
      <Bob amp={0.08} freq={0.9} position={[0, 1.9, 0]}>
        <Spin speed={0.25 + activity * 0.8}>
          <mesh geometry={sphere} material={holoWire(color, 0.45)} scale={[0.82, 0.62, 0.72]} />
          <points geometry={pts} material={ptsMat} />
          <mesh ref={core} geometry={sphere} material={neon(color, 2.5, 0.9)} scale={0.32} />
        </Spin>
      </Bob>
    </group>
  );
}

function ServerRack({ color }: DecorProps) {
  const lights = useRef<THREE.Group>(null!);
  const seed = useMemo(() => Math.random() * 100, []);
  useFrame(({ clock }) => {
    const t = Math.floor(clock.elapsedTime * 6 + seed);
    lights.current.children.forEach((c, i) => {
      c.visible = ((t * 7 + i * 13) % 11) > 3;
    });
  });
  return (
    <group>
      <mesh geometry={box} material={M.dark()} position={[0, 1.15, 0]} scale={[0.95, 2.3, 0.9]} />
      <mesh geometry={box} material={M.trim()} position={[0, 1.15, 0.455]} scale={[0.85, 2.15, 0.02]} />
      <group ref={lights}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i} geometry={box} material={neon(i % 4 === 0 ? '#ffffff' : color, 2)} position={[-0.25 + (i % 2) * 0.5, 0.35 + Math.floor(i / 2) * 0.32, 0.47]} scale={[0.28, 0.035, 0.01]} />
        ))}
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ TEMPORAL ROOM

function ClockRings({ color, accent, activity }: DecorProps) {
  const sp = 0.4 + activity;
  return (
    <group>
      <Projector r={1.2} color={color} />
      <group position={[0, 1.75, 0]}>
        <Spin speed={sp} axis="y"><mesh geometry={torus} material={neon(color, 2.4)} scale={1.15} /></Spin>
        <Spin speed={-sp * 1.3} axis="x"><mesh geometry={torus} material={neon(accent, 2.2)} scale={0.9} /></Spin>
        <Spin speed={sp * 0.7} axis="z"><mesh geometry={torus} material={neon(color, 2)} rotation={[Math.PI / 2, 0, 0]} scale={0.68} /></Spin>
        <mesh geometry={sphere} material={neon(accent, 2.2)} scale={0.16} />
        <Spin speed={sp * 2}>
          <mesh geometry={box} material={neon('#ffffff', 1.6)} position={[0.3, 0, 0]} scale={[0.6, 0.03, 0.03]} />
        </Spin>
        <Spin speed={sp * 0.3}>
          <mesh geometry={box} material={neon(accent, 1.6)} position={[0, 0, 0.2]} scale={[0.03, 0.03, 0.4]} />
        </Spin>
      </group>
    </group>
  );
}

function Hourglass({ color, accent }: DecorProps) {
  return (
    <Spin speed={0.15}>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.06, 0]} scale={[0.5, 0.12, 0.5]} />
      <mesh geometry={cyl} material={M.trim()} position={[0, 1.62, 0]} scale={[0.5, 0.1, 0.5]} />
      <mesh geometry={glassCone} material={glass(color)} position={[0, 1.22, 0]} rotation={[Math.PI, 0, 0]} />
      <mesh geometry={glassCone} material={glass(color)} position={[0, 0.48, 0]} />
      <mesh geometry={sandCone} material={neon(accent, 1.6)} position={[0, 0.3, 0]} />
      <mesh geometry={cyl} material={neon(accent, 2)} position={[0, 0.85, 0]} scale={[0.02, 0.7, 0.02]} />
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={cyl} material={M.metal()} position={[Math.cos(i * 2.09) * 0.45, 0.84, Math.sin(i * 2.09) * 0.45]} scale={[0.03, 1.6, 0.03]} />
      ))}
    </Spin>
  );
}

// ------------------------------------------------------------------ DREAM CHAMBER

function SleepPod({ color, accent }: DecorProps) {
  return (
    <group>
      <mesh geometry={box} material={M.trim()} position={[0, 0.2, 0]} scale={[2.3, 0.4, 1.0]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, 0.03, 0.51]} scale={[2.3, 0.04, 0.02]} />
      <mesh geometry={capsule} material={M.desk()} position={[0, 0.62, 0]} scale={[1, 0.6, 1]} />
      <mesh geometry={capsule} material={holo(accent, 0.3)} position={[0, 0.72, 0]} scale={[1.02, 0.75, 1.02]} />
      <Bob amp={0.05} freq={0.6}>
        <mesh geometry={sphere} material={neon(color, 1.8, 0.85)} position={[-0.6, 0.95, 0]} scale={0.12} />
      </Bob>
    </group>
  );
}

function DreamOrbs({ color, accent, activity }: DecorProps) {
  const orbs = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    p: [Math.cos(i * 0.7) * (0.5 + (i % 3) * 0.45), 1.0 + (i % 4) * 0.45, Math.sin(i * 0.7) * (0.5 + (i % 3) * 0.45)] as [number, number, number],
    s: 0.1 + (i % 3) * 0.07,
    c: i % 2 ? accent : color,
  })), [accent, color]);
  return (
    <group>
      <mesh geometry={ring90} material={neon(color, 1.8)} position={[0, 0.03, 0]} scale={1.5} />
      <mesh geometry={disc} material={holo(color, 0.18)} position={[0, 0.02, 0]} scale={1.4} />
      <Spin speed={0.2 + activity * 0.6}>
        {orbs.map((o, i) => (
          <Bob key={i} amp={0.15} freq={0.5 + i * 0.07}>
            <mesh geometry={sphere} material={neon(o.c, 2, 0.9)} position={o.p} scale={o.s} />
          </Bob>
        ))}
        <mesh geometry={sphere} material={holoWire(accent, 0.25)} position={[0, 1.6, 0]} scale={1.2} />
      </Spin>
    </group>
  );
}

// ------------------------------------------------------------------ BREEDING ARENA

function Arena({ color, accent, activity }: DecorProps) {
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.1, 0]} scale={[2.5, 0.2, 2.5]} />
      <mesh geometry={torus} material={neon(color, 2.6)} position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]} scale={2.5} />
      <mesh geometry={disc} material={surface('arenafloor', '#1a0f1c', 0.4, 0.5, color, 0.25)} position={[0, 0.205, 0]} scale={2.3} />
      <mesh geometry={ring90} material={neon(accent, 1.6)} position={[0, 0.21, 0]} scale={1.2} />
      <mesh geometry={dome} material={holoWire(color, 0.35)} position={[0, 0.2, 0]} />
      <mesh geometry={dome} material={holo(color, 0.06)} position={[0, 0.2, 0]} />
      {/* two sparring "variants" */}
      <Spin speed={0.6 + activity * 1.5} position={[0, 0.2, 0]}>
        <Bob amp={0.12} freq={2.2}>
          <mesh geometry={octa} material={neon(color, 2.2)} position={[0.8, 0.6, 0]} />
        </Bob>
        <Bob amp={0.12} freq={1.8}>
          <mesh geometry={octa} material={neon(accent, 2.2)} position={[-0.8, 0.6, 0]} />
        </Bob>
      </Spin>
    </group>
  );
}

function Incubator({ color, accent }: DecorProps) {
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.15, 0]} scale={[0.45, 0.3, 0.45]} />
      <mesh geometry={sphere} material={glass(color)} position={[0, 0.75, 0]} scale={[0.42, 0.55, 0.42]} />
      <Bob amp={0.06} freq={1}>
        <mesh geometry={sphere} material={neon(accent, 1.8)} position={[0, 0.72, 0]} scale={[0.14, 0.2, 0.14]} />
      </Bob>
      <mesh geometry={torus} material={neon(color, 2)} position={[0, 0.31, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.44} />
    </group>
  );
}

// ------------------------------------------------------------------ OPEN OFFICE

function HoloGlobe({ color, accent, activity }: DecorProps) {
  return (
    <group>
      <Projector r={1.0} color={color} />
      <Bob amp={0.06} freq={0.8} position={[0, 1.65, 0]}>
        <Spin speed={0.3 + activity * 0.6}>
          <mesh geometry={sphere} material={holoWire(color, 0.55)} scale={0.8} />
          <mesh geometry={sphere} material={holo(accent, 0.12)} scale={0.78} />
        </Spin>
        <Spin speed={-0.6}>
          <mesh geometry={torus} material={neon(accent, 2)} rotation={[Math.PI / 2.4, 0, 0]} scale={1.05} />
        </Spin>
      </Bob>
    </group>
  );
}

function Plant() {
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.25, 0]} scale={[0.28, 0.5, 0.28]} />
      <mesh geometry={sphere} material={M.plant()} position={[0, 0.85, 0]} scale={[0.4, 0.5, 0.4]} />
      <mesh geometry={sphere} material={M.plant()} position={[0.15, 1.15, 0.05]} scale={[0.25, 0.3, 0.25]} />
    </group>
  );
}

function Lounge({ color }: DecorProps) {
  return (
    <group>
      <mesh geometry={box} material={M.chair()} position={[0, 0.25, 0]} scale={[2.6, 0.5, 0.8]} />
      <mesh geometry={box} material={M.chair()} position={[0, 0.6, 0.32]} scale={[2.6, 0.6, 0.18]} />
      <mesh geometry={box} material={neon(color, 1.6)} position={[0, 0.03, -0.41]} scale={[2.6, 0.04, 0.02]} />
      <mesh geometry={cyl} material={M.deskTop()} position={[0, 0.4, -0.95]} scale={[0.45, 0.05, 0.45]} />
      <mesh geometry={cyl} material={M.metal()} position={[0, 0.2, -0.95]} scale={[0.05, 0.4, 0.05]} />
    </group>
  );
}

function Entrance({ color, accent }: DecorProps) {
  // Main HQ entrance arch on the south side of the open office
  return (
    <group position={[0, 0, 0.9]}>
      <mesh geometry={box} material={M.trim()} position={[-1.6, 1.4, 0]} scale={[0.3, 2.8, 0.3]} />
      <mesh geometry={box} material={M.trim()} position={[1.6, 1.4, 0]} scale={[0.3, 2.8, 0.3]} />
      <mesh geometry={box} material={M.trim()} position={[0, 2.9, 0]} scale={[3.5, 0.3, 0.35]} />
      <mesh geometry={box} material={neon(color, 2.6)} position={[0, 2.72, 0.18]} scale={[3.1, 0.05, 0.02]} />
      <mesh geometry={box} material={neon(accent, 2.2)} position={[-1.44, 1.35, 0.16]} scale={[0.03, 2.7, 0.02]} />
      <mesh geometry={box} material={neon(accent, 2.2)} position={[1.44, 1.35, 0.16]} scale={[0.03, 2.7, 0.02]} />
      <mesh geometry={plane} material={holo(color, 0.12)} position={[0, 1.4, 0]} scale={[2.9, 2.6, 1]} />
      {[0.8, 1.8, 2.8].map((z) => (
        <mesh key={z} geometry={box} material={neon(color, 1.6)} position={[0, 0.02, z - 0.6]} scale={[2.4, 0.02, 0.06]} />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ VAULT

function VaultDoor({ color, accent, activity }: DecorProps) {
  return (
    <group position={[0, 1.5, 0.1]}>
      <mesh geometry={cyl} material={M.trim()} rotation={[Math.PI / 2, 0, 0]} scale={[1.35, 0.3, 1.35]} />
      <mesh geometry={cyl} material={M.metal()} position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} scale={[1.12, 0.2, 1.12]} />
      <mesh geometry={torus} material={neon(color, 2.6)} position={[0, 0, 0.16]} scale={1.3} />
      <mesh geometry={torus} material={neon(accent, 2)} position={[0, 0, 0.22]} scale={0.6} />
      <Spin speed={0.2 + activity} axis="z" position={[0, 0, 0.24]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} geometry={box} material={M.trim()} rotation={[0, 0, (i * Math.PI) / 3]} position={[Math.cos((i * Math.PI) / 3) * 0.42, Math.sin((i * Math.PI) / 3) * 0.42, 0]} scale={[0.7, 0.09, 0.08]} />
        ))}
        <mesh geometry={cyl} material={neon(color, 2)} rotation={[Math.PI / 2, 0, 0]} scale={[0.16, 0.1, 0.16]} />
      </Spin>
    </group>
  );
}

function DataCubes({ color, accent }: DecorProps) {
  const cubes: [number, number, number, string][] = [
    [0, 0.3, 0, color], [0.62, 0.3, 0, accent], [0.31, 0.9, 0, color], [0, 0.3, 0.62, accent], [0.62, 0.3, 0.62, color],
  ];
  return (
    <group position={[-0.3, 0, -0.3]}>
      {cubes.map(([x, y, z, c], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh geometry={box} material={M.dark()} scale={0.56} />
          <mesh geometry={box} material={holoWire(c, 0.9, 2.2)} scale={0.58} />
        </group>
      ))}
    </group>
  );
}

function LaserGrid({ color }: DecorProps) {
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    g.current.position.y = 0.3 + (Math.sin(clock.elapsedTime * 0.9) * 0.5 + 0.5) * 1.2;
  });
  return (
    <group>
      {[-1.6, 1.6].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh geometry={box} material={M.trim()} position={[0, 0.9, 0]} scale={[0.14, 1.8, 0.14]} />
          <mesh geometry={box} material={neon(color, 2)} position={[0, 1.82, 0]} scale={[0.16, 0.04, 0.16]} />
        </group>
      ))}
      <group ref={g}>
        {[0, 0.22, 0.44].map((y) => (
          <mesh key={y} geometry={box} material={neon('#ff3c6e', 2.6)} position={[0, y, 0]} scale={[3.1, 0.015, 0.015]} />
        ))}
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ registry

const REGISTRY: Record<string, (p: DecorProps) => JSX.Element> = {
  helix: Helix,
  lab_bench: LabBench,
  specimen_tank: SpecimenTank,
  centrifuge: Centrifuge,
  holo_table: HoloTable,
  wall_screen: WallScreen,
  holo_brain: HoloBrain,
  server_rack: ServerRack,
  clock_rings: ClockRings,
  hourglass: Hourglass,
  sleep_pod: SleepPod,
  dream_orbs: DreamOrbs,
  arena: Arena,
  incubator: Incubator,
  holo_globe: HoloGlobe,
  plant: Plant,
  lounge: Lounge,
  entrance: Entrance,
  vault_door: VaultDoor,
  data_cubes: DataCubes,
  laser_grid: LaserGrid,
};

export function Decor(props: DecorProps) {
  const C = REGISTRY[props.asset.kind];
  if (!C) return null;
  const { asset } = props;
  return (
    <group position={[asset.x, 0, asset.z]} rotation={[0, asset.rotation, 0]} scale={asset.scale}>
      <C {...props} />
    </group>
  );
}
