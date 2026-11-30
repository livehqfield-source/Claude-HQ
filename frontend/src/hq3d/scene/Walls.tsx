import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DOOR_W, WALL_H, WALL_T, doorSides } from '../layout';
import type { DoorSide, HQRoom } from '../types';
import { M, glass, neon } from './materials';

const LOW_H = 0.42;
const GLASS_TOP = 2.05;
const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); // base at y=0
const centeredBox = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Vector3();

interface SegmentProps {
  /** segment centre in room-local coords and its length along the wall */
  cx: number;
  cz: number;
  length: number;
  alongX: boolean;
  normal: [number, number];
  roomPos: [number, number];
  color: string;
  glow: number;
  forceLow: boolean;
}

/**
 * One straight wall run. Each frame it checks whether its outward normal faces the
 * camera; if so it drops to a low base + glass partition (the "cutaway"), otherwise it
 * stands full height with a neon cap.
 */
function WallSegment({ cx, cz, length, alongX, normal, color, glow, forceLow }: SegmentProps) {
  const solid = useRef<THREE.Mesh>(null!);
  const cap = useRef<THREE.Mesh>(null!);
  const glassRef = useRef<THREE.Group>(null!);
  const h = useRef(WALL_H);

  useFrame(({ camera }, dt) => {
    camera.getWorldDirection(tmp);
    // camera->scene direction projected on the floor; wall faces camera if normal opposes it
    const facing = -(normal[0] * tmp.x + normal[1] * tmp.z) > 0.12;
    const target = forceLow || facing ? LOW_H : WALL_H;
    h.current = THREE.MathUtils.damp(h.current, target, 7, dt);
    const hh = h.current;
    solid.current.scale.y = hh;
    cap.current.position.y = hh;
    const g = THREE.MathUtils.clamp((WALL_H - hh) / (WALL_H - LOW_H), 0, 1); // 1 = fully cut away
    glassRef.current.visible = g > 0.05;
    glassRef.current.scale.y = g;
  });

  const sx = alongX ? length : WALL_T;
  const sz = alongX ? WALL_T : length;
  const glassH = GLASS_TOP - LOW_H;
  return (
    <group position={[cx, 0, cz]}>
      <mesh ref={solid} geometry={unitBox} material={M.wall()} scale={[sx, WALL_H, sz]} />
      <mesh
        ref={cap}
        geometry={centeredBox}
        material={neon(color, glow)}
        scale={[alongX ? length : WALL_T + 0.03, 0.06, alongX ? WALL_T + 0.03 : length]}
      />
      {/* glass partition shown when the wall is cut away */}
      <group ref={glassRef} position={[0, LOW_H, 0]}>
        <mesh geometry={unitBox} material={glass(color)} scale={[alongX ? length : 0.04, glassH, alongX ? 0.04 : length]} />
        <mesh
          geometry={centeredBox}
          material={M.trim()}
          position={[0, glassH, 0]}
          scale={[alongX ? length : 0.07, 0.05, alongX ? 0.07 : length]}
        />
      </group>
    </group>
  );
}

interface WallsProps {
  room: HQRoom;
  glow: number;
  forceLow: boolean;
}

const NORMALS: Record<DoorSide, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

export function Walls({ room, glow, forceLow }: WallsProps) {
  const { width: w, depth: d, color } = room;
  const sides: DoorSide[] = ['n', 's', 'e', 'w'];
  const doors = doorSides(room);
  return (
    <group>
      {sides.map((side) => {
        const alongX = side === 'n' || side === 's';
        const len = alongX ? w : d - WALL_T * 2;
        const off = (alongX ? d : w) / 2 - WALL_T / 2;
        const cx = side === 'e' ? off : side === 'w' ? -off : 0;
        const cz = side === 's' ? off : side === 'n' ? -off : 0;
        const common = { alongX, normal: NORMALS[side], roomPos: [room.x, room.z] as [number, number], color, glow, forceLow };
        if (!doors.includes(side)) {
          return <WallSegment key={side} cx={cx} cz={cz} length={len} {...common} />;
        }
        const seg = (len - DOOR_W) / 2;
        const shift = DOOR_W / 2 + seg / 2;
        return (
          <group key={side}>
            <WallSegment cx={alongX ? -shift : cx} cz={alongX ? cz : -shift} length={seg} {...common} />
            <WallSegment cx={alongX ? shift : cx} cz={alongX ? cz : shift} length={seg} {...common} />
            <DoorFrame x={cx} z={cz} alongX={alongX} color={color} glow={glow} />
          </group>
        );
      })}
    </group>
  );
}

function DoorFrame({ x, z, alongX, color, glow }: { x: number; z: number; alongX: boolean; color: string; glow: number }) {
  const half = DOOR_W / 2;
  const postH = 2.35;
  const p = (o: number): [number, number, number] => (alongX ? [x + o, postH / 2, z] : [x, postH / 2, z + o]);
  return (
    <group>
      <mesh geometry={centeredBox} material={M.trim()} position={p(-half)} scale={[0.16, postH, 0.2]} />
      <mesh geometry={centeredBox} material={M.trim()} position={p(half)} scale={[0.16, postH, 0.2]} />
      <mesh geometry={centeredBox} material={neon(color, glow * 1.2)} position={alongX ? [x, postH, z] : [x, postH, z]}
        scale={alongX ? [DOOR_W + 0.2, 0.09, 0.22] : [0.22, 0.09, DOOR_W + 0.2]} />
      {/* glowing threshold */}
      <mesh geometry={centeredBox} material={neon(color, glow)} position={[x, 0.02, z]}
        scale={alongX ? [DOOR_W - 0.1, 0.03, 0.3] : [0.3, 0.03, DOOR_W - 0.1]} />
      {/* edge strips on posts */}
      <mesh geometry={centeredBox} material={neon(color, glow)} position={p(-half + 0.09)} scale={[alongX ? 0.03 : 0.22, postH, alongX ? 0.22 : 0.03]} />
      <mesh geometry={centeredBox} material={neon(color, glow)} position={p(half - 0.09)} scale={[alongX ? 0.03 : 0.22, postH, alongX ? 0.22 : 0.03]} />
    </group>
  );
}
