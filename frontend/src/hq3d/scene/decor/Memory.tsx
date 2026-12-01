/** Memory Vault decor: the memory core, archive shelves and the Memory Wall. */
import { useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useHQ } from '../../store';
import { M, glass, holo, holoWire, neon } from '../materials';
import { textSignTexture } from '../textures';
import { useKeepOnScreen } from './ChannelWall';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 28);
const octa = new THREE.OctahedronGeometry(1, 0);
const torus = new THREE.TorusGeometry(1, 0.025, 8, 64);
const ringFlat = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2);

interface Props {
  props: Record<string, unknown>;
  color: string;
  accent: string;
  activity: number;
  roomSlug?: string;
}

/** A crystal that grows with the number of memories; shards orbit it. */
export function MemoryCore({ color, accent }: Props) {
  const count = useHQ((s) => s.memory.status?.count ?? 0);
  const version = useHQ((s) => s.memory.items.length);
  const crystal = useRef<THREE.Mesh>(null!);
  const shards = useRef<THREE.Group>(null!);
  const pulse = useRef(0);
  const lastVersion = useRef(version);
  const n = Math.min(24, 6 + count);
  const size = 0.38 + Math.min(0.3, count * 0.01);
  useFrame(({ clock }, dt) => {
    if (version !== lastVersion.current) {
      lastVersion.current = version;
      pulse.current = 1; // something new was remembered
    }
    pulse.current = Math.max(0, pulse.current - dt * 0.8);
    const t = clock.elapsedTime;
    crystal.current.rotation.y = t * 0.6;
    crystal.current.position.y = 1.75 + Math.sin(t * 1.2) * 0.08;
    crystal.current.scale.setScalar(size * (1 + pulse.current * 0.35 + Math.sin(t * 2.4) * 0.03));
    shards.current.rotation.y = -t * 0.35;
  });
  const shardPos = useMemo(
    () => Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2 * 3;
      const r = 0.8 + (i % 3) * 0.22;
      return [Math.cos(a) * r, 1.25 + (i % 6) * 0.17, Math.sin(a) * r] as [number, number, number];
    }),
    [],
  );
  return (
    <group>
      <mesh geometry={cyl} material={M.trim()} position={[0, 0.1, 0]} scale={[1.25, 0.2, 1.25]} />
      <mesh geometry={ringFlat} material={neon(color, 2.4)} position={[0, 0.21, 0]} scale={1.2} />
      <mesh geometry={cyl} material={holo(color, 0.07)} position={[0, 1.4, 0]} scale={[1.15, 2.4, 1.15]} />
      <mesh ref={crystal} geometry={octa} material={neon(color, 2.6, 0.92)} position={[0, 1.75, 0]} />
      <mesh geometry={torus} material={neon(accent, 2)} position={[0, 1.75, 0]} rotation={[Math.PI / 2.3, 0, 0]} scale={0.95} />
      <group ref={shards}>
        {shardPos.slice(0, n).map((p, i) => (
          <mesh key={i} geometry={octa} material={neon(i % 3 ? color : accent, 2.2)} position={p} scale={[0.05, 0.09, 0.05]} />
        ))}
      </group>
      <mesh geometry={octa} material={holoWire(accent, 0.35)} position={[0, 1.75, 0]} scale={1.3} />
    </group>
  );
}

/** Tall shelving of glowing data crystals; drawers blink. Front faces +z. */
export function ArchiveShelves({ color, accent }: Props) {
  const lights = useRef<THREE.Group>(null!);
  const seed = useMemo(() => Math.random() * 100, []);
  useFrame(({ clock }) => {
    const t = Math.floor(clock.elapsedTime * 2 + seed);
    lights.current.children.forEach((c, i) => {
      c.visible = (t * 5 + i * 11) % 9 > 1;
    });
  });
  return (
    <group>
      <mesh geometry={box} material={M.dark()} position={[0, 1.3, 0]} scale={[1.9, 2.6, 0.5]} />
      {[0.35, 0.95, 1.55, 2.15].map((y) => (
        <mesh key={y} geometry={box} material={M.trim()} position={[0, y - 0.18, 0.12]} scale={[1.8, 0.04, 0.4]} />
      ))}
      <group ref={lights}>
        {Array.from({ length: 20 }).map((_, i) => (
          <mesh key={i} geometry={octa} material={neon(i % 4 ? color : accent, 2)}
            position={[-0.72 + (i % 5) * 0.36, 0.3 + Math.floor(i / 5) * 0.6, 0.18]} scale={[0.07, 0.12, 0.07]} />
        ))}
      </group>
      <mesh geometry={box} material={glass(color)} position={[0, 1.3, 0.26]} scale={[1.9, 2.6, 0.02]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, 2.62, 0.2]} scale={[1.9, 0.03, 0.08]} />
    </group>
  );
}

const PX_W = 560;

/** Wall screen listing your latest memories while you're inside the vault. Faces +z. */
export function MemoryWall({ props, color, roomSlug }: Props) {
  const inside = useHQ((s) => s.enteredRoom !== null && s.enteredRoom === roomSlug);
  const w = Number(props.width ?? 4.6);
  const h = w * 0.44;
  const header = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textSignTexture('MEMORIES', color), transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }),
    [color],
  );
  return (
    <group position={[0, 0.5 + h / 2, 0.04]}>
      <mesh geometry={box} material={M.dark()} scale={[w + 0.14, h + 0.14, 0.06]} />
      <mesh geometry={plane} material={neon('#0c0a04', 1)} position={[0, 0, 0.032]} scale={[w, h, 1]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, -h / 2 - 0.1, 0.03]} scale={[w + 0.14, 0.035, 0.035]} />
      <mesh geometry={plane} material={header} position={[0, h / 2 + 0.27, 0.04]} scale={[1.45, 0.45, 1]} />
      {inside && (
        <Html position={[0, 0, 0.1]} center zIndexRange={[3, 3]} style={{ pointerEvents: 'none' }}>
          <WallList />
        </Html>
      )}
    </group>
  );
}

const KIND_ICON: Record<string, string> = { meeting: '🗣', task: '✅', team: '👥', note: '📝', manual: '⭐' };

function WallList() {
  const ref = useKeepOnScreen();
  const status = useHQ((s) => s.memory.status);
  const items = useHQ((s) => s.memory.items);
  return (
    <div ref={ref} className="hq-memory-wall" style={{ width: PX_W }}>
      <div className="hq-mw-title">🧠 Memory Vault <span>{status ? `${status.count} memories` : ''}</span></div>
      {status && !status.can_read ? (
        <div className="hq-mw-empty">🔒 Private. Unlock with the HQ password in the room panel.</div>
      ) : items.length === 0 ? (
        <div className="hq-mw-empty">Nothing remembered yet.</div>
      ) : (
        <ul>
          {items.slice(0, 6).map((m) => (
            <li key={m.id}>
              <i>{KIND_ICON[m.kind] ?? '•'}</i>
              <b>{m.pinned && '📌 '}{m.title}</b>
              <time>{m.created_at ? new Date(m.created_at).toLocaleDateString() : ''}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
