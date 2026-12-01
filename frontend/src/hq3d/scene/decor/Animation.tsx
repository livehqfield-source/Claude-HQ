/** 3D Animation Studio decor: motion-capture stage and character turntable. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, holo, holoWire, neon } from '../materials';

const cyl = new THREE.CylinderGeometry(1, 1, 1, 32);
const ring = new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2);
const grid = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
const limb = new THREE.CapsuleGeometry(0.07, 0.38, 3, 8).translate(0, -0.25, 0);
const torso = new THREE.CapsuleGeometry(0.17, 0.4, 3, 10);
const head = new THREE.IcosahedronGeometry(0.15, 1);
const dot = new THREE.SphereGeometry(0.035, 8, 6);
const box = new THREE.BoxGeometry(1, 1, 1);
const torus = new THREE.TorusGeometry(1, 0.02, 6, 48);

interface Props {
  props: Record<string, unknown>;
  color: string;
  accent: string;
  activity: number;
}

/** Wireframe humanoid; `dance` animates the limbs (0 = gentle idle). */
function HoloFigure({ color, dance }: { color: string; dance: number }) {
  const body = useRef<THREE.Group>(null!);
  const aL = useRef<THREE.Mesh>(null!), aR = useRef<THREE.Mesh>(null!);
  const lL = useRef<THREE.Mesh>(null!), lR = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = 0.15 + dance * 0.85;
    aL.current.rotation.z = 0.3 + Math.sin(t * 3) * 1.2 * k;
    aR.current.rotation.z = -0.3 - Math.sin(t * 3 + 1) * 1.2 * k;
    aL.current.rotation.x = Math.sin(t * 2) * 0.6 * k;
    lL.current.rotation.x = Math.sin(t * 3) * 0.5 * k;
    lR.current.rotation.x = -Math.sin(t * 3) * 0.5 * k;
    body.current.rotation.y = Math.sin(t * 0.8) * 0.8 * k;
    body.current.position.y = Math.abs(Math.sin(t * 3)) * 0.08 * k;
  });
  const m = holoWire(color, 0.85, 2);
  return (
    <group ref={body}>
      <mesh ref={lL} geometry={limb} material={m} position={[-0.1, 0.75, 0]} scale={[1, 1.5, 1]} />
      <mesh ref={lR} geometry={limb} material={m} position={[0.1, 0.75, 0]} scale={[1, 1.5, 1]} />
      <mesh geometry={torso} material={m} position={[0, 1.1, 0]} />
      <mesh ref={aL} geometry={limb} material={m} position={[-0.24, 1.36, 0]} />
      <mesh ref={aR} geometry={limb} material={m} position={[0.24, 1.36, 0]} />
      <mesh geometry={head} material={m} position={[0, 1.62, 0]} />
      {/* tracking markers */}
      {[[0, 1.62, 0.15], [-0.24, 1.36, 0.08], [0.24, 1.36, 0.08], [-0.1, 0.25, 0.08], [0.1, 0.25, 0.08], [0, 1.1, 0.18]].map((p, i) => (
        <mesh key={i} geometry={dot} material={neon('#ffffff', 3)} position={p as [number, number, number]} />
      ))}
    </group>
  );
}

/** Motion-capture volume: tracking floor, camera poles, a captured performer. */
export function MocapStage({ color, accent, activity }: Props) {
  const R = 1.55;
  const blink = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const on = Math.sin(clock.elapsedTime * 5) > 0;
    blink.current.children.forEach((c, i) => (c.visible = on || i % 2 === 0));
  });
  return (
    <group>
      <mesh geometry={cyl} material={M.dark()} position={[0, 0.04, 0]} scale={[R, 0.08, R]} />
      <mesh geometry={grid} material={holo(color, 0.18)} position={[0, 0.085, 0]} scale={R * 0.96} />
      <mesh geometry={ring} material={neon(color, 2.4)} position={[0, 0.09, 0]} scale={R} />
      <mesh geometry={ring} material={neon(accent, 1.8)} position={[0, 0.09, 0]} scale={R * 0.5} />
      <group ref={blink}>
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2;
          const x = Math.cos(a) * (R + 0.25), z = Math.sin(a) * (R + 0.25);
          return (
            <group key={i} position={[x, 0, z]} rotation={[0, -a - Math.PI / 2, 0]}>
              <mesh geometry={cyl} material={M.metal()} position={[0, 1.1, 0]} scale={[0.025, 2.2, 0.025]} />
              <mesh geometry={box} material={M.dark()} position={[0, 2.2, 0.05]} scale={[0.14, 0.1, 0.16]} />
              <mesh geometry={dot} material={neon('#ff3c3c', 3)} position={[0, 2.2, 0.14]} />
            </group>
          );
        })}
      </group>
      <group position={[0, 0.09, 0]}>
        <HoloFigure color={accent} dance={Math.min(1, activity * 2)} />
      </group>
    </group>
  );
}

/** Pedestal with a rotating 3D character hologram and scan rings. */
export function HoloTurntable({ color, accent }: Props) {
  const spin = useRef<THREE.Group>(null!);
  const scan = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }, dt) => {
    spin.current.rotation.y += dt * 0.7;
    scan.current.position.y = 0.4 + ((clock.elapsedTime * 0.5) % 1) * 1.6;
  });
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.15, 0]} scale={[0.7, 0.3, 0.7]} />
      <mesh geometry={ring} material={neon(color, 2.4)} position={[0, 0.31, 0]} scale={0.68} />
      <mesh geometry={cyl} material={holo(color, 0.06)} position={[0, 1.2, 0]} scale={[0.68, 1.8, 0.68]} />
      <group ref={spin} position={[0, 0.3, 0]} scale={0.85}>
        <HoloFigure color={color} dance={0} />
      </group>
      <mesh ref={scan} geometry={torus} material={neon(accent, 2.2)} rotation={[Math.PI / 2, 0, 0]} scale={0.66} />
    </group>
  );
}
