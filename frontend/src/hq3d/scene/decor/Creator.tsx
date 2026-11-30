/** Decor for the creator rooms: YouTube Creation / Publisher and the TikTok level. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, holo, neon, surface } from '../materials';
import { screenTexture, textSignTexture } from '../textures';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
const cone = new THREE.ConeGeometry(1, 1, 4);
const torus = new THREE.TorusGeometry(1, 0.03, 8, 48);
const sphere = new THREE.SphereGeometry(1, 12, 8);

export interface CreatorDecorProps {
  props: Record<string, unknown>;
  color: string;
  accent: string;
  activity: number;
}

const texMats = new Map<string, THREE.MeshBasicMaterial>();
function screenMat(pattern: string, color: string, brightness = 1.4) {
  const key = `${pattern}|${color}|${brightness}`;
  let m = texMats.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: screenTexture(pattern, color), toneMapped: false, color: new THREE.Color(1, 1, 1).multiplyScalar(brightness) });
    texMats.set(key, m);
  }
  return m;
}

/** Whiteboard covered in sticky notes and scribbles (YouTube Creation). Faces +z. */
export function IdeaBoard({ props, color, accent }: CreatorDecorProps) {
  const w = Number(props.width ?? 3.6);
  const h = 1.5;
  const notes = useMemo(() => {
    const cols = ['#ffd84d', '#ff8fd1', '#7dff6a', '#4dd8ff', '#ffa94d'];
    const out: { x: number; y: number; c: string; r: number }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < Math.floor(w * 4); i++) {
      out.push({ x: (rnd() - 0.5) * (w - 0.4), y: (rnd() - 0.5) * (h - 0.35), c: cols[i % cols.length], r: (rnd() - 0.5) * 0.3 });
    }
    return out;
  }, [w]);
  return (
    <group position={[0, 1.55, 0.04]}>
      <mesh geometry={box} material={M.trim()} scale={[w + 0.12, h + 0.12, 0.05]} />
      <mesh geometry={box} material={surface('whiteboard', '#eef2fa', 0.4, 0.05)} position={[0, 0, 0.03]} scale={[w, h, 0.01]} />
      {notes.map((n, i) => (
        <mesh key={i} geometry={box} material={surface(`note${n.c}`, n.c, 0.8, 0)} position={[n.x, n.y, 0.04]} rotation={[0, 0, n.r]} scale={[0.2, 0.2, 0.005]} />
      ))}
      {[0.45, 0.1, -0.25].map((y, i) => (
        <mesh key={i} geometry={box} material={M.dark()} position={[-w / 2 + 0.6 + i * 0.1, y, 0.04]} scale={[0.6 - i * 0.12, 0.02, 0.004]} />
      ))}
      <mesh geometry={box} material={neon(color, 2)} position={[0, -h / 2 - 0.1, 0.03]} scale={[w + 0.12, 0.03, 0.03]} />
      <mesh geometry={box} material={neon(accent, 1.6)} position={[0, h / 2 + 0.1, 0.03]} scale={[w + 0.12, 0.03, 0.03]} />
    </group>
  );
}

/** Wall screen with a content calendar (YouTube Publisher / TikTok Posting). Faces +z. */
export function ScheduleBoard({ props, color }: CreatorDecorProps) {
  const w = Number(props.width ?? 3);
  const h = Math.min(1.5, w * 0.5);
  return (
    <group position={[0, 1.7, 0]}>
      <mesh geometry={box} material={M.dark()} scale={[w + 0.12, h + 0.12, 0.06]} />
      <mesh geometry={plane} material={screenMat('calendar', color)} position={[0, 0, 0.035]} scale={[w, h, 1]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, -h / 2 - 0.08, 0.03]} scale={[w + 0.12, 0.03, 0.03]} />
    </group>
  );
}

/** Data tower with upload arrows rising through it (YouTube Publisher). */
export function UploadTower({ color, accent, activity }: CreatorDecorProps) {
  const arrows = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const sp = 0.4 + activity * 1.2;
    arrows.current.children.forEach((c, i) => {
      const f = (clock.elapsedTime * sp * 0.3 + i / 3) % 1;
      c.position.y = 0.4 + f * 2.4;
      c.scale.setScalar(0.22 * (1 - Math.abs(f - 0.5)));
    });
  });
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.1, 0]} scale={[0.6, 0.2, 0.6]} />
      <mesh geometry={cyl} material={holo(color, 0.12)} position={[0, 1.5, 0]} scale={[0.5, 2.8, 0.5]} />
      {[0.6, 1.3, 2.0, 2.7].map((y) => (
        <mesh key={y} geometry={torus} material={neon(color, 2.2)} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.5} />
      ))}
      <group ref={arrows}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <mesh geometry={cone} material={neon(accent, 2.4)} position={[0, 0.45, 0]} scale={[1, 0.9, 1]} />
            <mesh geometry={box} material={neon(accent, 2.4)} scale={[0.5, 0.8, 0.5]} />
          </group>
        ))}
      </group>
    </group>
  );
}

const TILE = 0.62;
const TILE_COLORS = ['#25f4ee', '#fe2c55', '#ffffff', '#b44dff'].map((c) => new THREE.Color(c));

/** LED dance floor whose tiles change colour to the beat (TikTok Studio). */
export function DanceFloor({ activity }: CreatorDecorProps) {
  const N = 5;
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }), []);
  const geo = useMemo(() => new THREE.BoxGeometry(TILE - 0.05, 0.04, TILE - 0.05), []);
  const last = useRef(-1);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const dim = useMemo(() => new THREE.Color(), []);
  // Lay the tiles out once; only their colours change per beat.
  useLayoutEffect(() => {
    for (let i = 0; i < N * N; i++) {
      tmp.position.set(((i % N) - (N - 1) / 2) * TILE, 0.03, (Math.floor(i / N) - (N - 1) / 2) * TILE);
      tmp.updateMatrix();
      mesh.current.setMatrixAt(i, tmp.matrix);
      mesh.current.setColorAt(i, TILE_COLORS[i % TILE_COLORS.length]);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [tmp]);
  useFrame(({ clock }) => {
    const beat = Math.floor(clock.elapsedTime * (1.5 + activity * 3));
    if (beat === last.current) return;
    last.current = beat;
    for (let i = 0; i < N * N; i++) {
      const on = (i * 7 + beat * 3) % 5 < 2;
      dim.copy(TILE_COLORS[(i + beat) % TILE_COLORS.length]).multiplyScalar(on ? 1 : 0.18);
      mesh.current.setColorAt(i, dim);
    }
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={box} material={M.dark()} position={[0, 0.005, 0]} scale={[N * TILE + 0.2, 0.01, N * TILE + 0.2]} />
      <instancedMesh ref={mesh} args={[geo, mat, N * N]} />
      <mesh geometry={box} material={neon('#25f4ee', 2.2)} position={[0, 0.03, -(N * TILE) / 2 - 0.1]} scale={[N * TILE + 0.2, 0.03, 0.04]} />
      <mesh geometry={box} material={neon('#fe2c55', 2.2)} position={[0, 0.03, (N * TILE) / 2 + 0.1]} scale={[N * TILE + 0.2, 0.03, 0.04]} />
    </group>
  );
}

/** Wall of vertical phone screens playing short videos. Faces +z. */
export function PhoneWall({ props, color, accent }: CreatorDecorProps) {
  const w = Number(props.width ?? 3);
  const cols = Math.max(2, Math.floor(w / 0.5));
  const palette = [color, accent, '#ffd84d', '#b44dff', '#3dff8f'];
  return (
    <group position={[0, 0, 0.04]}>
      <mesh geometry={box} material={M.dark()} position={[0, 1.65, 0]} scale={[w + 0.1, 1.7, 0.04]} />
      {[1.25, 2.08].map((y, r) =>
        Array.from({ length: cols }).map((_, c) => {
          const x = (c - (cols - 1) / 2) * (w / cols);
          return (
            <group key={`${r}-${c}`} position={[x, y, 0.03]}>
              <mesh geometry={box} material={M.trim()} scale={[0.36, 0.66, 0.03]} />
              <mesh geometry={plane} material={screenMat('shorts', palette[(c + r * 2) % palette.length], 1.3)} position={[0, 0, 0.017]} scale={[0.32, 0.6, 1]} />
            </group>
          );
        }),
      )}
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, 0.76, 0.03]} scale={[w + 0.1, 0.03, 0.03]} />
    </group>
  );
}

/** Retro arcade cabinet. Screen faces +z. */
export function ArcadeCabinet({ color, accent }: CreatorDecorProps) {
  return (
    <group>
      <mesh geometry={box} material={M.dark()} position={[0, 0.85, 0]} scale={[0.7, 1.7, 0.7]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0.355, 0.85, 0]} scale={[0.01, 1.7, 0.7]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[-0.355, 0.85, 0]} scale={[0.01, 1.7, 0.7]} />
      <mesh geometry={plane} material={screenMat('game', accent)} position={[0, 1.25, 0.31]} rotation={[-0.2, 0, 0]} scale={[0.52, 0.44, 1]} />
      <mesh geometry={box} material={neon(accent, 2.6)} position={[0, 1.66, 0.3]} scale={[0.62, 0.14, 0.04]} />
      <mesh geometry={box} material={M.trim()} position={[0, 0.92, 0.42]} rotation={[0.35, 0, 0]} scale={[0.66, 0.06, 0.26]} />
      {[-0.15, 0.05, 0.15].map((x, i) => (
        <mesh key={x} geometry={sphere} material={neon(i ? '#fe2c55' : '#ffd84d', 2)} position={[x, 0.97, 0.43]} scale={0.035} />
      ))}
    </group>
  );
}

/** Big wall-mounted TV showing gameplay, with soundbar and console. Faces +z. */
export function BigTV({ color }: CreatorDecorProps) {
  return (
    <group>
      <group position={[0, 1.7, 0.05]}>
        <mesh geometry={box} material={M.dark()} scale={[2.7, 1.55, 0.06]} />
        <mesh geometry={plane} material={screenMat('game', color, 1.6)} position={[0, 0, 0.035]} scale={[2.6, 1.45, 1]} />
      </group>
      <mesh geometry={box} material={M.dark()} position={[0, 0.85, 0.12]} scale={[1.4, 0.1, 0.12]} />
      <mesh geometry={box} material={M.desk()} position={[0, 0.25, 0.3]} scale={[1.8, 0.5, 0.45]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, 0.02, 0.53]} scale={[1.8, 0.03, 0.02]} />
      <mesh geometry={box} material={surface('console', '#f2f4f8', 0.3, 0.2)} position={[0.45, 0.56, 0.3]} scale={[0.35, 0.1, 0.3]} />
    </group>
  );
}

const noteMats = new Map<string, THREE.MeshBasicMaterial>();

/** Neon text sign (♪ by default). Faces +z. */
export function NeonNote({ props, color }: CreatorDecorProps) {
  const text = String(props.text ?? '♪ ♫');
  const key = `${text}|${color}`;
  let mat = noteMats.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: textSignTexture(text, color), transparent: true, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8) });
    noteMats.set(key, mat);
  }
  return <mesh geometry={plane} material={mat} position={[0, 2.35, 0.06]} scale={[1.3, 0.41, 1]} />;
}
