import { useMemo, useRef } from 'react';
import { Grid } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildingBounds, doorOutside, type P2 } from '../layout';
import type { HQRoom } from '../types';
import { M, neon } from './materials';

const box = new THREE.BoxGeometry(1, 1, 1);
const CORRIDOR = '#2f7bff';
const EDGE = '#18c8ff';

/** Base platform, corridors, perimeter pillars and the ground grid. */
export function Building({ rooms }: { rooms: HQRoom[] }) {
  const b = useMemo(() => buildingBounds(rooms), [rooms]);
  const pad = 1.6;
  const W = b.w + pad * 2, D = b.d + pad * 2;

  // Corridor centre-lines derived from door positions so they follow the floor plan.
  const corridors = useMemo(() => corridorLines(rooms, b), [rooms, b]);

  const pillars = useMemo(() => {
    const out: P2[] = [];
    const xs = [b.minX - 0.6, b.maxX + 0.6], zs = [b.minZ - 0.6, b.maxZ + 0.6];
    for (const x of xs) for (const z of zs) out.push([x, z]);
    // mid pillars along the back edges
    for (let x = b.minX + 5.5; x < b.maxX - 2; x += 11.5) out.push([x, b.minZ - 0.6]);
    for (let z = b.minZ + 9.5; z < b.maxZ - 2; z += 10) out.push([b.minX - 0.6, z]);
    return out;
  }, [b]);

  return (
    <group>
      {/* platform */}
      <mesh geometry={box} material={M.base()} position={[b.cx, -0.45, b.cz]} scale={[W, 0.7, D]} />
      <mesh geometry={box} material={M.floor()} position={[b.cx, -0.1, b.cz]} scale={[W - 0.4, 0.06, D - 0.4]} />
      <EdgeFrame cx={b.cx} cz={b.cz} w={W} d={D} y={-0.07} color={EDGE} />
      <EdgeFrame cx={b.cx} cz={b.cz} w={W + 0.3} d={D + 0.3} y={-0.78} color={'#3a6bff'} />

      {corridors.map((c, i) => (
        <CorridorLine key={i} a={c[0]} b={c[1]} />
      ))}

      {pillars.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh geometry={box} material={M.trim()} position={[0, 2.1, 0]} scale={[0.5, 4.2, 0.5]} />
          <mesh geometry={box} material={neon(EDGE, 2.6)} position={[0, 4.24, 0]} scale={[0.56, 0.08, 0.56]} />
          <mesh geometry={box} material={neon(EDGE, 1.8)} position={[0.26, 2.1, 0.26]} scale={[0.03, 3.6, 0.03]} />
        </group>
      ))}

      <Grid
        position={[0, -0.81, 0]}
        args={[200, 200]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#0c2038"
        sectionSize={6}
        sectionThickness={1}
        sectionColor="#123a66"
        fadeDistance={110}
        fadeStrength={1.5}
        infiniteGrid
      />
    </group>
  );
}

function EdgeFrame({ cx, cz, w, d, y, color }: { cx: number; cz: number; w: number; d: number; y: number; color: string }) {
  const m = neon(color, 2.4);
  const t = 0.07;
  return (
    <group position={[cx, y, cz]}>
      <mesh geometry={box} material={m} position={[0, 0, -d / 2]} scale={[w, t, t]} />
      <mesh geometry={box} material={m} position={[0, 0, d / 2]} scale={[w, t, t]} />
      <mesh geometry={box} material={m} position={[-w / 2, 0, 0]} scale={[t, t, d]} />
      <mesh geometry={box} material={m} position={[w / 2, 0, 0]} scale={[t, t, d]} />
    </group>
  );
}

/** Glowing guide line with travelling light pulses. */
function CorridorLine({ a, b }: { a: P2; b: P2 }) {
  const pulses = useRef<THREE.Group>(null!);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 7));
  useFrame(({ clock }) => {
    pulses.current.children.forEach((c, i) => {
      const f = ((clock.elapsedTime * 0.12 + i / n) % 1) - 0.5;
      c.position.z = f * len;
    });
  });
  return (
    <group position={[(a[0] + b[0]) / 2, -0.055, (a[1] + b[1]) / 2]} rotation={[0, ang, 0]}>
      <mesh geometry={box} material={neon(CORRIDOR, 1.2, 0.6)} scale={[0.05, 0.02, len]} />
      <mesh geometry={box} material={neon(CORRIDOR, 0.9, 0.35)} position={[0.32, 0, 0]} scale={[0.02, 0.02, len]} />
      <mesh geometry={box} material={neon(CORRIDOR, 0.9, 0.35)} position={[-0.32, 0, 0]} scale={[0.02, 0.02, len]} />
      <group ref={pulses}>
        {Array.from({ length: n }).map((_, i) => (
          <mesh key={i} geometry={box} material={neon('#9fd8ff', 3)} position={[0, 0.01, 0]} scale={[0.09, 0.03, 0.5]} />
        ))}
      </group>
    </group>
  );
}

function corridorLines(rooms: HQRoom[], b: ReturnType<typeof buildingBounds>): [P2, P2][] {
  const hz = new Set<number>(), vx = new Set<number>();
  for (const r of rooms) {
    const [x, z] = doorOutside(r);
    if (r.door_side === 'n' || r.door_side === 's') hz.add(Math.round(z * 100) / 100);
    else vx.add(Math.round(x * 100) / 100);
  }
  const lines: [P2, P2][] = [];
  const topZ = Math.min(...hz);
  for (const z of hz) lines.push([[b.minX - 0.5, z], [b.maxX + 0.5, z]]);
  const bottomZ = Math.max(...hz);
  for (const x of vx) {
    const z0 = isFinite(topZ) ? topZ : b.minZ;
    const z1 = isFinite(bottomZ) && bottomZ > z0 ? bottomZ : b.maxZ + 0.5;
    lines.push([[x, z0], [x, z1]]);
  }
  return lines;
}
