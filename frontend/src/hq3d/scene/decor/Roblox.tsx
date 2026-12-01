/** Decor for the Roblox floor: a voxel world being built, an obstacle course and a block shop. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, holoWire, neon } from '../materials';
import type { CreatorDecorProps } from './Creator';

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
const BLOCK_COLORS = ['#ff3b3b', '#00a2ff', '#00e676', '#ffd400', '#b44dff', '#ff8a00'];
const blockMats = new Map<string, THREE.MeshStandardMaterial>();
const blockMat = (c: string) => {
  let m = blockMats.get(c);
  if (!m) blockMats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, emissive: c, emissiveIntensity: 0.25 })));
  return m;
};

/** Holographic build table: a small voxel island assembling itself, block by block. */
export function VoxelBuild({ color, accent, activity }: CreatorDecorProps) {
  const blocks = useMemo(() => {
    const out: { x: number; y: number; z: number; c: string }[] = [];
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) {
      const h = 1 + Math.floor(rnd() * 3 * (1 - Math.abs(x) / 3));
      for (let y = 0; y < h; y++) out.push({ x, y, z, c: y === h - 1 ? (rnd() > 0.5 ? '#00e676' : BLOCK_COLORS[Math.floor(rnd() * 6)]) : '#7a5a3a' });
    }
    return out;
  }, []);
  const group = useRef<THREE.Group>(null!);
  const shown = useRef(0);
  useFrame(({ clock }) => {
    const n = blocks.length;
    const k = Math.floor((clock.elapsedTime * (2 + activity * 6)) % (n + 12));
    if (k === shown.current) return;
    shown.current = k;
    group.current.children.forEach((c, i) => (c.visible = i < k));
    group.current.rotation.y = clock.elapsedTime * 0.2;
  });
  const S = 0.3;
  return (
    <group>
      <mesh geometry={box} material={M.desk()} position={[0, 0.4, 0]} scale={[2.2, 0.8, 1.4]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, 0.81, 0.71]} scale={[2.2, 0.03, 0.03]} />
      <mesh geometry={cyl} material={holoWire(accent, 0.35)} position={[0, 0.86, 0]} scale={[0.95, 0.04, 0.95]} />
      <group ref={group} position={[0, 0.95, 0]}>
        {blocks.map((b, i) => (
          <mesh key={i} geometry={box} material={blockMat(b.c)} position={[b.x * S, b.y * S + S / 2, b.z * S]} scale={S * 0.96} />
        ))}
      </group>
    </group>
  );
}

/** Floating obstacle course: hopping platforms with a bouncing block runner. */
export function ObbyCourse({ color, activity }: CreatorDecorProps) {
  const pads = useMemo(() => [[-1.8, 0.5, 0], [-0.9, 0.9, 0.4], [0, 1.3, -0.2], [0.9, 1.7, 0.3], [1.8, 2.1, 0]] as const, []);
  const runner = useRef<THREE.Mesh>(null!);
  const padRefs = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * (0.8 + activity);
    const seg = t % pads.length;
    const i = Math.floor(seg), f = seg - i;
    const a = pads[i], b = pads[(i + 1) % pads.length];
    const wrap = i === pads.length - 1;
    runner.current.position.set(
      THREE.MathUtils.lerp(a[0], wrap ? a[0] : b[0], f),
      THREE.MathUtils.lerp(a[1], wrap ? a[1] : b[1], f) + 0.25 + Math.sin(f * Math.PI) * (wrap ? 0 : 0.45),
      THREE.MathUtils.lerp(a[2], wrap ? a[2] : b[2], f),
    );
    runner.current.rotation.y = t * 2;
    padRefs.current.children.forEach((p, k) => (p.position.y = pads[k][1] + Math.sin(t * 1.3 + k) * 0.06));
  });
  return (
    <group>
      <group ref={padRefs}>
        {pads.map((p, k) => (
          <group key={k} position={[p[0], p[1], p[2]]}>
            <mesh geometry={box} material={blockMat(BLOCK_COLORS[k % 6])} scale={[0.6, 0.12, 0.6]} />
            <mesh geometry={box} material={neon(color, 1.6)} position={[0, -0.07, 0]} scale={[0.62, 0.02, 0.62]} />
          </group>
        ))}
      </group>
      <mesh ref={runner} geometry={box} material={blockMat('#ffd400')} scale={0.26} />
      <mesh geometry={box} material={neon('#00e676', 2.4)} position={[1.8, 2.5, 0]} scale={[0.08, 0.7, 0.08]} />
      <mesh geometry={box} material={neon('#00e676', 2.4)} position={[2.0, 2.75, 0]} scale={[0.36, 0.22, 0.02]} />
    </group>
  );
}

/** Shop shelf of block items (game passes / UGC), each with a price light. Faces +z. */
export function BlockShop({ color, accent, activity }: CreatorDecorProps) {
  const spin = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => spin.current.children.forEach((c, i) => (c.rotation.y = clock.elapsedTime * (0.6 + activity) + i)));
  return (
    <group>
      <mesh geometry={box} material={M.desk()} position={[0, 1.1, -0.15]} scale={[3.0, 2.2, 0.3]} />
      {[0.55, 1.25, 1.95].map((y) => (
        <mesh key={y} geometry={box} material={neon(color, 1.6)} position={[0, y - 0.18, 0.02]} scale={[2.9, 0.03, 0.3]} />
      ))}
      <group ref={spin}>
        {[0.55, 1.25, 1.95].flatMap((y, r) => [-1, 0, 1].map((c) => (
          <mesh key={`${r}${c}`} geometry={box} material={blockMat(BLOCK_COLORS[(r * 3 + c + 3) % 6])} position={[c * 0.9, y, 0.05]} scale={0.26} />
        )))}
      </group>
      <mesh geometry={cyl} material={holoWire(accent, 0.6)} position={[0, 2.55, 0]} scale={[0.25, 0.04, 0.25]} />
    </group>
  );
}
