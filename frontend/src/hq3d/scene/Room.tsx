import { memo, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { WALL_H, WALL_T } from '../layout';
import { useHQ } from '../store';
import type { HQAgent, HQRoom } from '../types';
import { Decor } from './decor/Decor';
import { M, holo, neon } from './materials';
import { signTexture } from './textures';
import { Workstation } from './Workstation';
import { Walls } from './Walls';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);

interface Props {
  room: HQRoom;
  agents: HQAgent[];
  activity: number;
  fontsLoaded: boolean;
}

function RoomImpl({ room, agents, activity, fontsLoaded }: Props) {
  const hovered = useHQ((s) => s.hoveredRoom === room.slug);
  const selected = useHQ((s) => s.selectedRoom === room.slug);
  const entered = useHQ((s) => s.enteredRoom === room.slug);
  const someoneEntered = useHQ((s) => s.enteredRoom !== null);
  // Rooms right next to the one you're inside drop their walls so they can't block the view.
  const neighbourOfEntered = useHQ((s) => {
    if (!s.enteredRoom || s.enteredRoom === room.slug) return false;
    const e = s.rooms.find((r) => r.slug === s.enteredRoom);
    return !!e && Math.abs((e.y ?? 0) - (room.y ?? 0)) < 2.5 && Math.hypot(e.x - room.x, e.z - room.z) < 16;
  });
  const { hoverRoom, selectRoom, enterRoom } = useHQ.getState();

  const glow = selected ? 3.4 : hovered ? 2.9 : 2.2;
  const dimmed = someoneEntered && !entered;
  const { width: w, depth: d, color, accent_color: accent } = room;

  const occupants = useMemo(() => {
    const m = new Map<number, HQAgent>();
    for (const a of agents) if (a.position?.workstation_id) m.set(a.position.workstation_id, a);
    return m;
  }, [agents]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return; // was a drag
    selectRoom(room.slug);
  };
  const onDouble = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    enterRoom(room.slug);
  };

  // room light: its neon colour softened toward the accent so floors don't oversaturate
  const lightColor = useMemo(() => new THREE.Color(color).lerp(new THREE.Color(accent), 0.3).getStyle(), [color, accent]);
  const signW = Math.min(w * 0.72, 6.2);
  const sign = useMemo(() => signTexture(room.name, color), [room.name, color, fontsLoaded]);
  const signMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, color: new THREE.Color(1.35, 1.35, 1.35), depthWrite: false }),
    [sign],
  );

  return (
    <group
      position={[room.x, room.y ?? 0, room.z]}
      onClick={onClick}
      onDoubleClick={onDouble}
      onPointerOver={(e) => {
        e.stopPropagation();
        hoverRoom(room.slug);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (useHQ.getState().hoveredRoom === room.slug) hoverRoom(null);
        document.body.style.cursor = '';
      }}
    >
      {/* floor */}
      <mesh geometry={box} material={M.floorTile(color)} position={[0, -0.06, 0]} scale={[w, 0.12, d]} />
      <FloorGrid w={w} d={d} color={color} />
      {/* interior floor-level neon perimeter */}
      <FloorStrip w={w - WALL_T * 2 - 0.12} d={d - WALL_T * 2 - 0.12} color={color} glow={glow * 0.8} />

      <Walls room={room} glow={glow} forceLow={entered || neighbourOfEntered} />

      {/* selection highlight (not needed once you're inside the room) */}
      {(selected || hovered) && !entered && <SelectionPulse w={w} d={d} color={color} strong={selected} />}

      {room.workstations.map((ws) => {
        const occ = occupants.get(ws.id);
        return (
          <Workstation key={ws.id} ws={ws} color={color} occupantStatus={occ?.status ?? null} occupantColor={occ?.color ?? null} />
        );
      })}
      {room.assets.map((a) => (
        <Decor key={a.id} asset={a} color={color} accent={accent} activity={activity} roomSlug={room.slug} />
      ))}

      {/* room light: brighter with live activity */}
      <pointLight
        position={[0, WALL_H - 0.3, 0]}
        color={lightColor}
        intensity={(dimmed ? 4 : 13 + activity * 7) * (Math.max(w, d) / 10)}
        distance={Math.max(w, d) * 1.1}
        decay={1.6}
      />

      {/* floating name signs are hidden while you're inside any room (the top bar names it) */}
      {!someoneEntered && (
        <Billboard position={[0, WALL_H + 0.95, -d / 2 + 0.6]}>
          <mesh geometry={plane} material={signMat} scale={[signW, signW * (192 / 1024), 1]} />
        </Billboard>
      )}
    </group>
  );
}

export const Room = memo(RoomImpl);

function FloorStrip({ w, d, color, glow }: { w: number; d: number; color: string; glow: number }) {
  const m = neon(color, glow);
  const t = 0.05;
  return (
    <group position={[0, 0.015, 0]}>
      <mesh geometry={box} material={m} position={[0, 0, -d / 2]} scale={[w, 0.03, t]} />
      <mesh geometry={box} material={m} position={[0, 0, d / 2]} scale={[w, 0.03, t]} />
      <mesh geometry={box} material={m} position={[-w / 2, 0, 0]} scale={[t, 0.03, d]} />
      <mesh geometry={box} material={m} position={[w / 2, 0, 0]} scale={[t, 0.03, d]} />
    </group>
  );
}

/** Subtle tile grid on the floor (single line-segments draw call). */
function FloorGrid({ w, d, color }: { w: number; d: number; color: string }) {
  const geo = useMemo(() => {
    const pts: number[] = [];
    const step = 1;
    for (let x = -w / 2 + step; x < w / 2 - 0.01; x += step) pts.push(x, 0, -d / 2, x, 0, d / 2);
    for (let z = -d / 2 + step; z < d / 2 - 0.01; z += step) pts.push(-w / 2, 0, z, w / 2, 0, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [w, d]);
  const mat = useMemo(
    () => new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.12, toneMapped: false }),
    [color],
  );
  return <lineSegments geometry={geo} material={mat} position={[0, 0.005, 0]} />;
}

function SelectionPulse({ w, d, color, strong }: { w: number; d: number; color: string; strong: boolean }) {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const m = ref.current.material as THREE.MeshBasicMaterial;
    m.opacity = (strong ? 0.16 : 0.08) + Math.sin(clock.elapsedTime * 3) * 0.05;
  });
  const mat = useMemo(() => holo(color, 0.15, 1.2).clone(), [color]);
  return <mesh ref={ref} geometry={box} material={mat} position={[0, 0.04, 0]} scale={[w - 0.3, 0.02, d - 0.3]} />;
}
