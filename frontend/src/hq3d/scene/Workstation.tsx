import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SEAT_OFFSET } from '../layout';
import type { AgentStatus, HQWorkstation } from '../types';
import { M, holo, neon } from './materials';
import { screenTexture } from './textures';

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 20);
const plane = new THREE.PlaneGeometry(1, 1);
const ring = new THREE.RingGeometry(0.28, 0.34, 32).rotateX(-Math.PI / 2);

const screenMats = new Map<string, THREE.MeshBasicMaterial>();
function screenMat(pattern: string, color: string, level: 0 | 1 | 2) {
  const key = `${pattern}|${color}|${level}`;
  let m = screenMats.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      map: screenTexture(pattern, color),
      color: new THREE.Color('#ffffff').multiplyScalar([0.25, 0.9, 1.6][level]),
      toneMapped: false,
      side: THREE.DoubleSide, // curved gaming monitors are seen from inside
    });
    screenMats.set(key, m);
  }
  return m;
}

const PATTERNS = ['code', 'bars', 'code', 'radar', 'code', 'timeline'];

interface Props {
  ws: HQWorkstation;
  color: string;
  occupantStatus: AgentStatus | null;
  occupantColor: string | null;
}

/** Desk or standing console with monitor, chair and live screen state. */
export function Workstation({ ws, color, occupantStatus, occupantColor }: Props) {
  const level: 0 | 1 | 2 = occupantStatus === 'working' ? 2 : occupantStatus === 'idle' ? 1 : 0;
  const pattern = PATTERNS[ws.id % PATTERNS.length];
  const screen = screenMat(pattern, occupantColor ?? color, level);
  const isConsole = ws.kind === 'console';
  const isSpot = ws.kind === 'spot'; // standing mark, no furniture

  return (
    <group position={[ws.x, 0, ws.z]} rotation={[0, ws.rotation, 0]}>
      {isConsole ? (
        <group>
          <mesh geometry={box} material={M.desk()} position={[0, 0.45, -0.05]} scale={[1.2, 0.9, 0.45]} />
          <mesh geometry={box} material={neon(color, 1.8)} position={[0, 0.9, 0.18]} scale={[1.2, 0.03, 0.03]} />
          <mesh geometry={plane} material={screen} position={[0, 1.05, 0.05]} rotation={[-0.65, 0, 0]} scale={[1.05, 0.5, 1]} />
          <mesh geometry={box} material={M.dark()} position={[0, 1.04, 0.03]} rotation={[-0.65, 0, 0]} scale={[1.15, 0.58, 0.03]} />
        </group>
      ) : isSpot || ws.kind === 'seat' ? null : ws.kind === 'gaming' ? (
        <GamingDesk color={color} screen={screenMat('game', occupantColor ?? color, level)} />
      ) : ws.kind === 'host' ? (
        <HostDesk color={color} screen={screenMat('video', color, level)} />
      ) : ws.kind === 'edit' ? (
        <EditDesk
          color={color}
          left={screenMat(ws.label.toLowerCase().includes('thumb') ? 'thumbs' : 'edit', color, level)}
          right={screenMat(ws.label.toLowerCase().includes('thumb') ? 'analytics' : 'video', color, level)}
        />
      ) : (
        <group>
          {/* desk */}
          <mesh geometry={box} material={M.deskTop()} position={[0, 0.74, 0]} scale={[1.45, 0.05, 0.72]} />
          <mesh geometry={box} material={neon(color, 1.6)} position={[0, 0.715, 0.365]} scale={[1.45, 0.025, 0.02]} />
          <mesh geometry={box} material={M.desk()} position={[-0.62, 0.36, 0]} scale={[0.08, 0.72, 0.64]} />
          <mesh geometry={box} material={M.desk()} position={[0.62, 0.36, 0]} scale={[0.08, 0.72, 0.64]} />
          {/* monitor */}
          <mesh geometry={box} material={M.dark()} position={[0, 1.13, -0.2]} scale={[0.96, 0.56, 0.04]} />
          <mesh geometry={plane} material={screen} position={[0, 1.13, -0.177]} scale={[0.9, 0.5, 1]} />
          <mesh geometry={box} material={M.metal()} position={[0, 0.84, -0.22]} scale={[0.06, 0.18, 0.06]} />
          {/* keyboard */}
          <mesh geometry={box} material={M.dark()} position={[0, 0.775, 0.12]} scale={[0.5, 0.02, 0.16]} />
        </group>
      )}
      {/* chair (desk) or floor pad (console) at the seat */}
      <group position={[0, 0, SEAT_OFFSET]}>
        {isConsole || isSpot ? (
          <mesh geometry={ring} material={neon(color, isSpot ? 2.4 : 1.4)} position={[0, 0.02, 0]} scale={isSpot ? 1.6 : 1} />
        ) : (
          <group>
            <mesh geometry={cyl} material={M.metal()} position={[0, 0.2, 0]} scale={[0.04, 0.4, 0.04]} />
            <mesh geometry={cyl} material={M.dark()} position={[0, 0.03, 0]} scale={[0.25, 0.05, 0.25]} />
            <mesh geometry={box} material={M.chair()} position={[0, 0.44, 0.05]} scale={[0.5, 0.08, 0.48]} />
            <mesh geometry={box} material={M.chair()} position={[0, 0.78, 0.3]} rotation={[0.12, 0, 0]} scale={[0.48, 0.62, 0.07]} />
            <mesh geometry={box} material={neon(color, 1.4)} position={[0, 1.07, 0.34]} rotation={[0.12, 0, 0]} scale={[0.44, 0.03, 0.08]} />
          </group>
        )}
      </group>
      {level === 2 && !isSpot && ws.kind !== 'seat' && <HoloReadout color={occupantColor ?? color} y={isConsole ? 1.75 : 1.75} />}
    </group>
  );
}

/** Small floating hologram above an active workstation. */
function HoloReadout({ color, y }: { color: string; y: number }) {
  const g = useRef<THREE.Group>(null!);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    g.current.position.y = y + Math.sin(t * 1.8) * 0.05;
    g.current.rotation.y = Math.sin(t * 0.6) * 0.25;
  });
  return (
    <group ref={g} position={[0, y, -0.2]}>
      <mesh geometry={plane} material={holo(color, 0.22)} scale={[0.8, 0.42, 1]} />
      <mesh geometry={box} material={neon(color, 2)} position={[0, 0.22, 0]} scale={[0.8, 0.012, 0.012]} />
      <mesh geometry={box} material={neon(color, 2)} position={[-0.18, -0.02, 0.01]} scale={[0.32, 0.03, 0.01]} />
      <mesh geometry={box} material={neon(color, 1.4)} position={[0.12, -0.1, 0.01]} scale={[0.5, 0.03, 0.01]} />
    </group>
  );
}

const boom = new THREE.CylinderGeometry(0.018, 0.018, 1, 8);

/** Presenter desk: wide top, laptop facing the host, podcast mic on a boom arm. */
function HostDesk({ color, screen }: { color: string; screen: THREE.Material }) {
  return (
    <group>
      <mesh geometry={box} material={M.desk()} position={[0, 0.37, -0.05]} scale={[1.9, 0.74, 0.62]} />
      <mesh geometry={box} material={M.deskTop()} position={[0, 0.76, 0]} scale={[2.0, 0.05, 0.78]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, 0.36, -0.37]} scale={[1.9, 0.05, 0.02]} />
      {/* laptop facing the host */}
      <mesh geometry={box} material={M.metal()} position={[0.45, 0.8, 0.08]} scale={[0.5, 0.02, 0.34]} />
      <group position={[0.45, 0.8, -0.09]} rotation={[-0.3, 0, 0]}>
        <mesh geometry={box} material={M.dark()} position={[0, 0.17, 0]} scale={[0.5, 0.34, 0.02]} />
        <mesh geometry={plane} material={screen} position={[0, 0.17, 0.012]} scale={[0.46, 0.3, 1]} />
      </group>
      {/* boom arm + podcast mic reaching toward the host */}
      <group position={[-0.7, 0.78, -0.25]}>
        <mesh geometry={cyl} material={M.dark()} position={[0, 0.02, 0]} scale={[0.07, 0.04, 0.07]} />
        <mesh geometry={boom} material={M.metal()} position={[0, 0.25, 0]} scale={[1, 0.5, 1]} />
        <mesh geometry={boom} material={M.metal()} position={[0.12, 0.5, 0.25]} rotation={[1.05, 0, -0.3]} scale={[1, 0.6, 1]} />
        <mesh geometry={cyl} material={M.dark()} position={[0.26, 0.6, 0.52]} rotation={[0.5, 0, 0]} scale={[0.06, 0.2, 0.06]} />
        <mesh geometry={cyl} material={neon(color, 1.8)} position={[0.26, 0.6, 0.52]} rotation={[0.5, 0, 0]} scale={[0.065, 0.025, 0.065]} />
      </group>
      {/* coffee mug */}
      <mesh geometry={cyl} material={M.deskTop()} position={[-0.25, 0.83, 0.15]} scale={[0.05, 0.1, 0.05]} />
    </group>
  );
}

/** Editing bay: dual monitors (timeline + preview), speakers and a keyboard. */
function EditDesk({ color, left, right }: { color: string; left: THREE.Material; right: THREE.Material }) {
  return (
    <group>
      <mesh geometry={box} material={M.deskTop()} position={[0, 0.74, 0]} scale={[1.75, 0.05, 0.75]} />
      <mesh geometry={box} material={neon(color, 1.6)} position={[0, 0.715, 0.38]} scale={[1.75, 0.025, 0.02]} />
      <mesh geometry={box} material={M.desk()} position={[-0.8, 0.36, 0]} scale={[0.08, 0.72, 0.66]} />
      <mesh geometry={box} material={M.desk()} position={[0.8, 0.36, 0]} scale={[0.08, 0.72, 0.66]} />
      {[
        { x: -0.4, rot: 0.18, mat: left },
        { x: 0.4, rot: -0.18, mat: right },
      ].map(({ x, rot, mat }) => (
        <group key={x} position={[x, 0, -0.18]} rotation={[0, rot, 0]}>
          <mesh geometry={box} material={M.dark()} position={[0, 1.12, 0]} scale={[0.78, 0.46, 0.04]} />
          <mesh geometry={plane} material={mat} position={[0, 1.12, 0.022]} scale={[0.73, 0.41, 1]} />
          <mesh geometry={box} material={M.metal()} position={[0, 0.85, -0.02]} scale={[0.05, 0.16, 0.05]} />
        </group>
      ))}
      {/* studio monitors (speakers) */}
      {[-0.78, 0.78].map((x) => (
        <group key={x} position={[x, 0.9, -0.2]}>
          <mesh geometry={box} material={M.dark()} scale={[0.16, 0.26, 0.18]} />
          <mesh geometry={cyl} material={M.metal()} position={[0, -0.03, 0.095]} rotation={[Math.PI / 2, 0, 0]} scale={[0.055, 0.01, 0.055]} />
        </group>
      ))}
      <mesh geometry={box} material={M.dark()} position={[0, 0.775, 0.14]} scale={[0.5, 0.02, 0.16]} />
      <mesh geometry={box} material={M.dark()} position={[0.38, 0.775, 0.16]} scale={[0.12, 0.02, 0.16]} />
    </group>
  );
}

const curved = new THREE.CylinderGeometry(1.1, 1.1, 0.42, 24, 1, true, Math.PI - 0.55, 1.1);
const headset = new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI);

/** Gaming rig: ultrawide curved monitor, RGB underglow, headset, racing-style chair. */
function GamingDesk({ color, screen }: { color: string; screen: THREE.Material }) {
  return (
    <group>
      <mesh geometry={box} material={M.dark()} position={[0, 0.74, 0]} scale={[1.6, 0.05, 0.75]} />
      <mesh geometry={box} material={neon(color, 2.4)} position={[0, 0.7, 0.37]} scale={[1.6, 0.03, 0.02]} />
      <mesh geometry={box} material={neon('#25f4ee', 2.2)} position={[0, 0.7, -0.37]} scale={[1.6, 0.03, 0.02]} />
      <mesh geometry={box} material={M.desk()} position={[-0.72, 0.36, 0]} scale={[0.08, 0.72, 0.66]} />
      <mesh geometry={box} material={M.desk()} position={[0.72, 0.36, 0]} scale={[0.08, 0.72, 0.66]} />
      {/* curved ultrawide: inner face shows the game */}
      <group position={[0, 1.15, 0.85]}>
        <mesh geometry={curved} material={screen} />
      </group>
      <mesh geometry={box} material={M.metal()} position={[0, 0.88, -0.22]} scale={[0.07, 0.24, 0.07]} />
      {/* PC tower with RGB */}
      <mesh geometry={box} material={M.dark()} position={[0.95, 0.35, -0.1]} scale={[0.26, 0.7, 0.55]} />
      <mesh geometry={box} material={neon(color, 2.6)} position={[0.82, 0.35, -0.1]} scale={[0.01, 0.6, 0.45]} />
      {/* keyboard + mouse + headset */}
      <mesh geometry={box} material={neon(color, 1.2)} position={[-0.1, 0.775, 0.15]} scale={[0.55, 0.02, 0.16]} />
      <mesh geometry={box} material={M.dark()} position={[0.35, 0.775, 0.17]} scale={[0.08, 0.025, 0.12]} />
      <mesh geometry={headset} material={M.dark()} position={[-0.6, 0.86, -0.1]} />
    </group>
  );
}
