import { useMemo, useRef } from 'react';
import { Grid } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LEVEL_PAD, doorOutside, terrain, type Level, type P2, type Stairs } from '../layout';
import type { HQRoom } from '../types';
import { M, glass, neon } from './materials';
import { textSignTexture } from './textures';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const CORRIDOR = '#2f7bff';
const EDGE = '#18c8ff';
const STEP_H = 0.225;

interface Slab { y: number; x0: number; x1: number; z0: number; z1: number }

/** Platforms (one per floor level), staircases between them, corridors, pillars, ground grid. */
export function Building({ rooms }: { rooms: HQRoom[] }) {
  const t = useMemo(() => terrain(rooms), [rooms]);

  // Each level's slab; a lower level starts where the upper level's front edge is.
  const slabs = useMemo<Slab[]>(() => t.levels.map((L, i) => {
    const above = i > 0 ? t.stairs[i - 1] : undefined;
    const below = t.stairs[i];
    const minX = Math.min(L.minX, above?.upper.minX ?? Infinity) - LEVEL_PAD;
    const maxX = Math.max(L.maxX, above?.upper.maxX ?? -Infinity) + LEVEL_PAD;
    return { y: L.y, x0: minX, x1: maxX, z0: above ? above.zTop : L.minZ - LEVEL_PAD, z1: below ? below.zTop : L.maxZ + LEVEL_PAD };
  }), [t]);

  const corridors = useMemo(() => corridorLines(rooms, t.levels, t.stairs), [rooms, t]);
  const lowestY = Math.min(0, ...t.levels.map((l) => l.y));

  return (
    <group>
      {slabs.map((s, i) => (
        <Platform key={i} s={s} />
      ))}
      {t.stairs.map((s, i) => (
        <Staircase key={i} s={s} rooms={rooms} />
      ))}
      {corridors.map((c, i) => (
        <CorridorLine key={i} a={c.a} b={c.b} y={c.y} />
      ))}
      {t.levels.map((L, i) => (
        <Pillars key={i} L={L} back={i === 0} />
      ))}
      <Grid
        position={[0, lowestY - 0.81, 0]}
        args={[200, 200]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#0c2038"
        sectionSize={6}
        sectionThickness={1}
        sectionColor="#123a66"
        fadeDistance={130}
        fadeStrength={1.5}
        infiniteGrid
      />
    </group>
  );
}

function Platform({ s }: { s: Slab }) {
  const W = s.x1 - s.x0, D = s.z1 - s.z0, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
  return (
    <group position={[cx, s.y, cz]}>
      <mesh geometry={box} material={M.base()} position={[0, -0.45, 0]} scale={[W, 0.7, D]} />
      <mesh geometry={box} material={M.floor()} position={[0, -0.1, 0]} scale={[W - 0.4, 0.06, D - 0.4]} />
      <EdgeFrame w={W} d={D} y={-0.07} color={EDGE} />
      <EdgeFrame w={W + 0.3} d={D + 0.3} y={-0.78} color="#3a6bff" />
    </group>
  );
}

/** Grand staircase + retaining wall + glass railings between two levels. */
function Staircase({ s, rooms }: { s: Stairs; rooms: HQRoom[] }) {
  const dy = s.yTop - s.yBottom;
  const n = Math.max(2, Math.round(dy / STEP_H));
  const run = s.zBottom - s.zTop;
  const depth = run / n;
  const w = s.x1 - s.x0, cx = (s.x0 + s.x1) / 2;
  const left = Math.min(s.upper.minX, s.lower.minX) - LEVEL_PAD;
  const right = Math.max(s.upper.maxX, s.lower.maxX) + LEVEL_PAD;
  const slope = Math.atan2(dy, run);
  const railLen = Math.hypot(dy, run);
  const levelName = useMemo(() => {
    const names = rooms.filter((r) => Math.abs((r.y ?? 0) - s.yBottom) < 0.01).map((r) => r.name.split(' ')[0]);
    const word = names.length && names.every((x) => x === names[0]) ? names[0] : 'LOWER';
    return `${word} LEVEL ▼`;
  }, [rooms, s.yBottom]);
  const signMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textSignTexture(levelName, '#25f4ee'), transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }),
    [levelName],
  );
  const wallH = dy + 0.8;
  return (
    <group>
      {/* retaining wall: the upper level's front face, down to the lower floor */}
      <mesh geometry={box} material={M.wall()} position={[(left + right) / 2, s.yBottom - 0.8 + wallH / 2, s.zTop - 0.15]} scale={[right - left, wallH, 0.3]} />
      {[s.yBottom + 0.25, s.yTop - 0.25].map((y, i) => (
        <mesh key={i} geometry={box} material={neon(i ? EDGE : '#fe2c55', 2.2)} position={[(left + right) / 2, y, s.zTop + 0.01]} scale={[right - left, 0.05, 0.03]} />
      ))}
      {[(left + s.x0) / 2, (s.x1 + right) / 2].map((x) => (
        <mesh key={x} geometry={plane} material={signMat} position={[x, s.yBottom + dy / 2 + 0.05, s.zTop + 0.03]} scale={[Math.min(5, (s.x0 - left) * 0.6), Math.min(5, (s.x0 - left) * 0.6) * (160 / 512), 1]} />
      ))}

      {/* steps */}
      {Array.from({ length: n }).map((_, i) => {
        const top = s.yTop - (i + 1) * (dy / n);
        const z = s.zTop + (i + 0.5) * depth;
        const h = top - (s.yBottom - 0.8);
        return (
          <group key={i}>
            <mesh geometry={box} material={M.floor()} position={[cx, s.yBottom - 0.8 + h / 2, z]} scale={[w, h, depth]} />
            <mesh geometry={box} material={neon(i % 2 ? '#fe2c55' : '#25f4ee', 2.2)} position={[cx, top + 0.01, z + depth / 2 - 0.03]} scale={[w, 0.025, 0.05]} />
          </group>
        );
      })}

      {/* glass railings: along the upper edge (except the opening) and down both sides of the flight */}
      {[[left, s.x0], [s.x1, right]].map(([a, b], i) => (
        <group key={i} position={[(a + b) / 2, s.yTop, s.zTop + 0.05]}>
          <mesh geometry={box} material={glass(EDGE)} position={[0, 0.5, 0]} scale={[b - a, 1, 0.04]} />
          <mesh geometry={box} material={neon(EDGE, 2.2)} position={[0, 1.0, 0]} scale={[b - a, 0.04, 0.06]} />
        </group>
      ))}
      {[s.x0, s.x1].map((x) => (
        <group key={x} position={[x, (s.yTop + s.yBottom) / 2, (s.zTop + s.zBottom) / 2]} rotation={[slope, 0, 0]}>
          <mesh geometry={box} material={glass(EDGE)} position={[0, 0.5, 0]} scale={[0.04, 1, railLen]} />
          <mesh geometry={box} material={neon('#fe2c55', 2.2)} position={[0, 1.0, 0]} scale={[0.06, 0.04, railLen]} />
        </group>
      ))}
    </group>
  );
}

function Pillars({ L, back }: { L: Level; back: boolean }) {
  const pts = useMemo(() => {
    const out: P2[] = [];
    for (const x of [L.minX - 0.6, L.maxX + 0.6]) for (const z of [L.minZ - 0.6, L.maxZ + 0.6]) out.push([x, z]);
    if (back) {
      for (let x = L.minX + 5.5; x < L.maxX - 2; x += 11.5) out.push([x, L.minZ - 0.6]);
      for (let z = L.minZ + 9.5; z < L.maxZ - 2; z += 10) out.push([L.minX - 0.6, z]);
    }
    return out;
  }, [L, back]);
  return (
    <>
      {pts.map(([x, z], i) => (
        <group key={i} position={[x, L.y, z]}>
          <mesh geometry={box} material={M.trim()} position={[0, 2.1, 0]} scale={[0.5, 4.2, 0.5]} />
          <mesh geometry={box} material={neon(EDGE, 2.6)} position={[0, 4.24, 0]} scale={[0.56, 0.08, 0.56]} />
          <mesh geometry={box} material={neon(EDGE, 1.8)} position={[0.26, 2.1, 0.26]} scale={[0.03, 3.6, 0.03]} />
        </group>
      ))}
    </>
  );
}

function EdgeFrame({ w, d, y, color }: { w: number; d: number; y: number; color: string }) {
  const m = neon(color, 2.4);
  const t = 0.07;
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={box} material={m} position={[0, 0, -d / 2]} scale={[w, t, t]} />
      <mesh geometry={box} material={m} position={[0, 0, d / 2]} scale={[w, t, t]} />
      <mesh geometry={box} material={m} position={[-w / 2, 0, 0]} scale={[t, t, d]} />
      <mesh geometry={box} material={m} position={[w / 2, 0, 0]} scale={[t, t, d]} />
    </group>
  );
}

/** Glowing guide line with travelling light pulses. */
function CorridorLine({ a, b, y }: { a: P2; b: P2; y: number }) {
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
    <group position={[(a[0] + b[0]) / 2, y - 0.055, (a[1] + b[1]) / 2]} rotation={[0, ang, 0]}>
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

/** Corridor centre-lines per level, derived from door positions (+ the landing above each flight). */
function corridorLines(rooms: HQRoom[], levels: Level[], stairs: Stairs[]) {
  const out: { a: P2; b: P2; y: number }[] = [];
  levels.forEach((L, i) => {
    const here = rooms.filter((r) => Math.abs((r.y ?? 0) - L.y) < 0.01);
    const hz = new Set<number>(), vx = new Set<number>();
    for (const r of here) {
      const [x, z] = doorOutside(r);
      if (r.door_side === 'n' || r.door_side === 's') hz.add(Math.round(z * 100) / 100);
      else vx.add(Math.round(x * 100) / 100);
    }
    const below = stairs[i];
    if (below) hz.add(below.landingZ);
    const x0 = L.minX - 0.5, x1 = L.maxX + 0.5;
    for (const z of hz) out.push({ a: [x0, z], b: [x1, z], y: L.y });
    const zs = [...hz];
    if (zs.length && vx.size) {
      const z0 = Math.min(...zs), z1 = Math.max(...zs);
      for (const x of vx) out.push({ a: [x, z0], b: [x, z1], y: L.y });
    }
    if (below) {
      // the walkway down the middle of the staircase
      const cx = (below.x0 + below.x1) / 2;
      out.push({ a: [cx, below.landingZ], b: [cx, below.zTop], y: L.y });
    }
  });
  return out;
}
