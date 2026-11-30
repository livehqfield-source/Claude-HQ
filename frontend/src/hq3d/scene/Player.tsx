import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildingBounds, heightAt, railBoxes, roomAt, wallBoxes, type Box } from '../layout';
import { roomBySlug, useHQ } from '../store';
import type { HQRoom } from '../types';
import { holo, neon, surface } from './materials';

/** Live player position, shared with the camera rig (mutable, not React state). */
export const playerState = { pos: new THREE.Vector2(), yaw: Math.PI, active: false, y: 0 };
if (import.meta.env.DEV) (window as unknown as { __hqPlayer: typeof playerState }).__hqPlayer = playerState;

const RADIUS = 0.24;
const SPEED = 4.2;
const RUN = 1.8;
const COLOR = '#ffd84d';

const torso = new THREE.CapsuleGeometry(0.2, 0.32, 6, 14);
const limb = new THREE.CapsuleGeometry(0.065, 0.42, 4, 8).translate(0, -0.26, 0);
const leg = new THREE.CapsuleGeometry(0.08, 0.5, 4, 8).translate(0, -0.3, 0);
const head = new THREE.SphereGeometry(0.17, 18, 14);
const visor = new THREE.BoxGeometry(0.26, 0.07, 0.06);
const ring = new THREE.RingGeometry(0.34, 0.44, 40).rotateX(-Math.PI / 2);
const beam = new THREE.CylinderGeometry(0.03, 0.03, 1, 8);

// Keys held right now (arrows + WASD), tracked globally while walk mode is on.
const held = new Set<string>();

/** On-screen joystick input (phones/tablets): x = right, y = forward, length 0..1. */
export const touchInput = { x: 0, y: 0 };

/** Small screens get a compact walk UI: the room panel opens on request, not automatically. */
const isCompact = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches;
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function Player({ rooms }: { rooms: HQRoom[] }) {
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Mesh>(null!);
  const armR = useRef<THREE.Mesh>(null!);
  const legL = useRef<THREE.Mesh>(null!);
  const legR = useRef<THREE.Mesh>(null!);
  const walkPhase = useRef(0);
  const walls = useMemo(() => [...wallBoxes(rooms), ...railBoxes(rooms)], [rooms]);
  const bounds = useMemo(() => buildingBounds(rooms), [rooms]);
  const fwd = useMemo(() => new THREE.Vector3(), []);

  // Spawn just inside the main entrance of the open office (or the building centre).
  useEffect(() => {
    const office = roomBySlug(rooms, 'open-office');
    if (office) playerState.pos.set(office.x, office.z + office.depth / 2 - 1.6);
    else playerState.pos.set(bounds.cx, bounds.cz);
    playerState.yaw = 0;
    playerState.active = true;
    return () => {
      playerState.active = false;
    };
  }, [rooms, bounds]);

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (e.code in KEYS || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        held.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => held.delete(e.code);
    const clear = () => held.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      held.clear();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useFrame(({ camera, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const p = playerState.pos;

    // Input in screen space -> world space, relative to where the camera looks.
    let ix = 0, iy = 0;
    for (const k of held) {
      const v = KEYS[k];
      if (v) {
        ix += v[0];
        iy += v[1];
      }
    }
    const keyboard = ix !== 0 || iy !== 0;
    let speedFactor = held.has('ShiftLeft') || held.has('ShiftRight') ? RUN : 1;
    if (!keyboard) {
      // analog joystick: light push walks slowly, full push runs
      const m = Math.min(1, Math.hypot(touchInput.x, touchInput.y));
      if (m > 0.12) {
        ix = touchInput.x;
        iy = touchInput.y;
        speedFactor = m > 0.92 ? RUN * 0.85 : Math.max(0.35, m);
      }
    }
    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      // right = forward rotated -90deg around Y
      const dx = fwd.x * iy + -fwd.z * ix;
      const dz = fwd.z * iy + fwd.x * ix;
      const len = Math.hypot(dx, dz) || 1;
      const step = SPEED * speedFactor * dt;
      // Sub-stepped move + push-out collision: you slide along walls and round
      // door corners instead of sticking, and a slow frame can't tunnel through.
      const n = Math.max(1, Math.ceil(step / 0.1));
      const mx = (dx / len) * (step / n), mz = (dz / len) * (step / n);
      for (let i = 0; i < n; i++) {
        p.x += mx;
        p.y += mz;
        resolve(p, walls);
        p.x = THREE.MathUtils.clamp(p.x, bounds.minX - 1.2, bounds.maxX + 1.2);
        p.y = THREE.MathUtils.clamp(p.y, bounds.minZ - 1.2, bounds.maxZ + 1.2);
      }

      const want = Math.atan2(-dx, -dz);
      let d = want - playerState.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      playerState.yaw += d * (1 - Math.exp(-14 * dt));
      walkPhase.current += dt * 9 * speedFactor;
    }

    // Room tracking: entering a room cuts its walls away and opens its panel.
    const inside = roomAt(rooms, p.x, p.y)?.slug ?? null;
    const st = useHQ.getState();
    if (inside !== st.playerRoom) st.setPlayerRoom(inside, !isCompact());

    // Pose
    const swing = moving ? Math.sin(walkPhase.current) : 0;
    const t = clock.elapsedTime;
    playerState.y = heightAt(rooms, p.x, p.y);
    root.current.position.set(p.x, playerState.y, p.y);
    root.current.rotation.y = playerState.yaw;
    const bob = moving ? Math.abs(Math.sin(walkPhase.current)) * 0.05 : Math.sin(t * 1.6) * 0.015;
    body.current.position.y = 0.78 + bob;
    body.current.rotation.x = moving ? -0.08 : 0;
    armL.current.rotation.x = swing * 0.7;
    armR.current.rotation.x = -swing * 0.7;
    legL.current.rotation.x = -swing * 0.7;
    legR.current.rotation.x = swing * 0.7;
    legL.current.position.y = 0.78 + bob;
    legR.current.position.y = 0.78 + bob;
  });

  const suit = surface('player-suit', '#f4f7ff', 0.3, 0.35);
  const trim = surface('player-trim', '#2a2f40', 0.4, 0.6);
  const glow = neon(COLOR, 2.6);

  return (
    <group ref={root}>
      <mesh geometry={ring} material={glow} position={[0, 0.03, 0]} />
      <mesh geometry={ring} material={holo(COLOR, 0.35)} position={[0, 0.035, 0]} scale={1.6} />
      <mesh geometry={beam} material={holo(COLOR, 0.25)} position={[0, 2.6, 0]} scale={[1, 1.2, 1]} />
      <mesh ref={legL} geometry={leg} material={trim} position={[-0.1, 0.78, 0]} />
      <mesh ref={legR} geometry={leg} material={trim} position={[0.1, 0.78, 0]} />
      <group ref={body} position={[0, 0.78, 0]}>
        <mesh geometry={torso} material={suit} position={[0, 0.34, 0]} />
        <mesh geometry={visor} material={glow} position={[0, 0.42, -0.19]} scale={[0.7, 0.6, 1]} />
        <mesh ref={armL} geometry={limb} material={suit} position={[-0.27, 0.56, 0]} />
        <mesh ref={armR} geometry={limb} material={suit} position={[0.27, 0.56, 0]} />
        <group position={[0, 0.83, 0]}>
          <mesh geometry={head} material={suit} />
          <mesh geometry={visor} material={glow} position={[0, 0.02, -0.15]} />
        </group>
      </group>
      <Html position={[0, 2.25, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: 'none' }}>
        <div className="hq-agent-tag is-selected" style={{ ['--agent' as string]: COLOR }}>
          <span className="dot" style={{ background: COLOR }} />
          <span className="name">You</span>
        </div>
      </Html>
    </group>
  );
}

/** Push a circle out of any wall boxes it overlaps (minimum-penetration). */
function resolve(p: THREE.Vector2, walls: Box[]) {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const b of walls) {
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(p.y, b.maxZ));
      const ox = p.x - cx, oz = p.y - cz;
      const d2 = ox * ox + oz * oz;
      if (d2 >= RADIUS * RADIUS) continue;
      moved = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x += (ox / d) * (RADIUS - d);
        p.y += (oz / d) * (RADIUS - d);
      } else {
        // centre inside the box: leave by the nearest face
        const left = p.x - b.minX + RADIUS, right = b.maxX - p.x + RADIUS;
        const top = p.y - b.minZ + RADIUS, bottom = b.maxZ - p.y + RADIUS;
        const m = Math.min(left, right, top, bottom);
        if (m === left) p.x -= left; else if (m === right) p.x += right;
        else if (m === top) p.y -= top; else p.y += bottom;
      }
    }
    if (!moved) break;
  }
}
