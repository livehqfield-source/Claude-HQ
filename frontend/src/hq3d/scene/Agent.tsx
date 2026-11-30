import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { fullRoute, heightAt, seatPosition, type P2 } from '../layout';
import { roomById, useHQ } from '../store';
import type { HQAgent, HQRoom } from '../types';
import { holo, neon, surface } from './materials';

const capsule = new THREE.CapsuleGeometry(0.2, 0.32, 6, 14);
const limb = new THREE.CapsuleGeometry(0.065, 0.42, 4, 8).translate(0, -0.26, 0); // pivot at top
const leg = new THREE.CapsuleGeometry(0.08, 0.5, 4, 8).translate(0, -0.3, 0);
const head = new THREE.SphereGeometry(0.17, 18, 14);
const visor = new THREE.BoxGeometry(0.26, 0.07, 0.06);
const orb = new THREE.SphereGeometry(0.06, 12, 8);
const ring = new THREE.RingGeometry(0.32, 0.4, 32).rotateX(-Math.PI / 2);
const plane = new THREE.PlaneGeometry(1, 1);

const STATUS_COLOR = { working: '#3dff8f', idle: '#ffc94d', offline: '#6b7280', moving: '#4db8ff' } as const;
const WALK_SPEED = 3.4;

interface Props {
  agent: HQAgent;
  rooms: HQRoom[];
}

function target(agent: HQAgent, rooms: HQRoom[]): { room?: HQRoom; pos: P2; yaw: number; seated: boolean } | null {
  const p = agent.position;
  if (!p) return null;
  const room = roomById(rooms, p.room_id);
  if (!room) return null;
  const ws = p.workstation_id ? room.workstations.find((w) => w.id === p.workstation_id) : undefined;
  if (ws) {
    const s = seatPosition(room, ws);
    return { room, pos: s.pos, yaw: s.yaw, seated: ws.kind !== 'console' && ws.kind !== 'spot' };
  }
  // standing spot: face the room centre
  const pos: P2 = [room.x + p.x, room.z + p.z];
  const yaw = Math.atan2(pos[0] - room.x, pos[1] - room.z);
  return { room, pos, yaw, seated: false };
}

function AgentImpl({ agent, rooms }: Props) {
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const headRef = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Mesh>(null!);
  const armR = useRef<THREE.Mesh>(null!);
  const legL = useRef<THREE.Mesh>(null!);
  const legR = useRef<THREE.Mesh>(null!);
  const tablet = useRef<THREE.Mesh>(null!);
  const statusRing = useRef<THREE.Mesh>(null!);

  const selected = useHQ((s) => s.selectedAgent === agent.id);
  const showLabels = useHQ((s) => s.showLabels);
  const [hovered, setHovered] = useState(false);
  const [moving, setMoving] = useState(false);

  const tgt = useMemo(() => target(agent, rooms), [agent, rooms]);
  const seed = useMemo(() => (agent.id * 1.37) % 6.28, [agent.id]);

  // live motion state (not React state, updated every frame)
  const sim = useRef<{ pos: THREE.Vector2; yaw: number; path: P2[]; room?: HQRoom; init: boolean; sit: number }>({
    pos: new THREE.Vector2(), yaw: 0, path: [], room: undefined, init: false, sit: 0,
  });

  // New target -> plan a route through doors and corridors.
  useEffect(() => {
    if (!tgt || !tgt.room) return;
    const s = sim.current;
    if (!s.init) {
      s.pos.set(tgt.pos[0], tgt.pos[1]);
      s.yaw = tgt.yaw;
      s.room = tgt.room;
      s.init = true;
      return;
    }
    const from: P2 = [s.pos.x, s.pos.y];
    if (Math.hypot(from[0] - tgt.pos[0], from[1] - tgt.pos[1]) < 0.02) return;
    s.path = fullRoute(from, s.room, tgt.pos, tgt.room, rooms).slice(1);
    s.room = tgt.room;
    setMoving(true);
  }, [tgt, rooms]);

  const status = moving ? 'moving' : agent.status;
  const working = agent.status === 'working' && !moving;
  const offline = agent.status === 'offline';

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = sim.current;
    const t = clock.elapsedTime + seed;
    let walking = false;

    if (s.path.length) {
      walking = true;
      const [nx, nz] = s.path[0];
      const dx = nx - s.pos.x, dz = nz - s.pos.y;
      const dist = Math.hypot(dx, dz);
      const step = WALK_SPEED * dt;
      if (dist <= step) {
        s.pos.set(nx, nz);
        s.path.shift();
        if (!s.path.length) setMoving(false);
      } else {
        s.pos.x += (dx / dist) * step;
        s.pos.y += (dz / dist) * step;
        const want = Math.atan2(-dx, -dz);
        s.yaw = dampAngle(s.yaw, want, 12, dt);
      }
    } else if (tgt) {
      s.yaw = dampAngle(s.yaw, tgt.yaw, 6, dt);
    }

    const seated = !walking && !!tgt?.seated;
    s.sit = THREE.MathUtils.damp(s.sit, seated ? 1 : 0, 8, dt);

    root.current.position.set(s.pos.x, heightAt(rooms, s.pos.x, s.pos.y), s.pos.y);
    root.current.rotation.y = s.yaw;

    // --- pose
    const sit = s.sit;
    const hipY = THREE.MathUtils.lerp(0.78, 0.52, sit);
    const swing = walking ? Math.sin(t * 9) : 0;
    let bob = 0;
    let lean = 0;
    let armX = 0, armXR = 0;
    let headYaw = 0, headPitch = 0;

    if (offline) {
      lean = -0.22; // slumped forward
      headPitch = -0.4;
    } else if (walking) {
      bob = Math.abs(Math.sin(t * 9)) * 0.05;
      lean = -0.08;
      armX = swing * 0.6;
      armXR = -swing * 0.6;
    } else if (working) {
      lean = -0.12;
      const type = Math.sin(t * 16) * 0.12;
      armX = 1.05 + type;
      armXR = 1.05 - type;
      headPitch = -0.12 + Math.sin(t * 0.7) * 0.04;
      headYaw = Math.sin(t * 0.9) * 0.12;
    } else {
      // idle: breathing + glance around
      bob = Math.sin(t * 1.6) * 0.015;
      armX = Math.sin(t * 1.6) * 0.05;
      armXR = -armX;
      headYaw = Math.sin(t * 0.5) * 0.6 * (Math.sin(t * 0.13) > 0 ? 1 : 0.2);
    }

    body.current.position.y = hipY + bob;
    body.current.rotation.x = lean;
    headRef.current.rotation.set(headPitch, headYaw, 0);
    armL.current.rotation.x = armX;
    armR.current.rotation.x = armXR;
    const legSit = 1.45 * sit;
    legL.current.rotation.x = legSit + (walking ? swing * 0.7 : 0);
    legR.current.rotation.x = legSit - (walking ? swing * 0.7 : 0);
    legL.current.position.y = hipY + bob;
    legR.current.position.y = hipY + bob;

    // tablet hologram for standing workers
    tablet.current.visible = working && sit < 0.5;
    if (tablet.current.visible) tablet.current.position.y = 1.15 + Math.sin(t * 2) * 0.03;

    const pulse = 1 + Math.sin(t * (working ? 6 : 2)) * (working ? 0.12 : 0.05);
    statusRing.current.scale.setScalar((selected ? 1.35 : 1) * pulse);
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return;
    const st = useHQ.getState();
    st.selectAgent(agent.id);
    const room = roomById(rooms, agent.position?.room_id);
    if (room) st.selectRoom(room.slug);
  };

  const suit = surface('suit', offline ? '#4b5263' : '#dbe4f3', 0.35, 0.3);
  const trim = surface('suittrim', '#1d2538', 0.4, 0.6);
  const accent = neon(offline ? '#555b66' : agent.color, offline ? 0.9 : 2.2);
  const showLabel = showLabels || hovered || selected;

  return (
    <group
      ref={root}
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = '';
      }}
    >
      <mesh ref={statusRing} geometry={ring} material={neon(STATUS_COLOR[status], 2)} position={[0, 0.03, 0]} />
      {selected && <mesh geometry={ring} material={holo(agent.color, 0.5)} position={[0, 0.035, 0]} scale={1.7} />}

      <mesh ref={legL} geometry={leg} material={trim} position={[-0.1, 0.78, 0]} />
      <mesh ref={legR} geometry={leg} material={trim} position={[0.1, 0.78, 0]} />

      <group ref={body} position={[0, 0.78, 0]}>
        {/* torso */}
        <mesh geometry={capsule} material={suit} position={[0, 0.34, 0]} />
        <mesh geometry={visor} material={accent} position={[0, 0.42, -0.19]} scale={[0.7, 0.6, 1]} />
        {/* arms pivot at shoulders */}
        <mesh ref={armL} geometry={limb} material={suit} position={[-0.27, 0.56, 0]} />
        <mesh ref={armR} geometry={limb} material={suit} position={[0.27, 0.56, 0]} />
        <group ref={headRef} position={[0, 0.83, 0]}>
          <mesh geometry={head} material={suit} />
          <mesh geometry={visor} material={accent} position={[0, 0.02, -0.15]} />
          <mesh geometry={orb} material={neon(STATUS_COLOR[status], 2.4)} position={[0, 0.3, 0]} />
        </group>
      </group>

      <mesh ref={tablet} geometry={plane} material={holo(agent.color, 0.35)} position={[0, 1.15, -0.45]} rotation={[-0.5, 0, 0]} scale={[0.45, 0.3, 1]} visible={false} />

      {showLabel && (
        <Html position={[0, 2.25, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`hq-agent-tag ${selected ? 'is-selected' : ''}`} style={{ ['--agent' as string]: agent.color }}>
            <span className="dot" style={{ background: STATUS_COLOR[status] }} />
            <span className="name">{agent.name}</span>
            {(hovered || selected) && <span className="state">{status}</span>}
          </div>
        </Html>
      )}
    </group>
  );
}

export const Agent = memo(AgentImpl);

function dampAngle(a: number, b: number, lambda: number, dt: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}
