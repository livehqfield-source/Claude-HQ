import { useEffect, useRef } from 'react';
import { OrbitControls, OrthographicCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { buildingBounds } from '../layout';
import { roomBySlug, useHQ } from '../store';
import type { HQRoom } from '../types';

/** Classic isometric view direction (from the south-east, ~35 degrees elevation). */
const ISO_DIR = new THREE.Vector3(1, 0.95, 1).normalize();
const ROOM_DIR = new THREE.Vector3(1, 1.25, 1).normalize();
const DIST = 90;
const FLIGHT_S = 1.1;

interface Goal {
  target: THREE.Vector3;
  dir: THREE.Vector3;
  zoom: number;
}

export function CameraRig({ rooms }: { rooms: HQRoom[] }) {
  const controls = useRef<OrbitControlsImpl>(null!);
  const { size } = useThree();
  const goal = useRef<Goal | null>(null);
  const flight = useRef<{ goal: Goal; t0: number; target: THREE.Vector3; dir: THREE.Vector3; zoom: number } | null>(null);
  const nonce = useHQ((s) => s.cameraNonce);
  const entered = useHQ((s) => s.enteredRoom);
  const initialised = useRef(false);

  const computeGoal = (): Goal => {
    const room = roomBySlug(rooms, useHQ.getState().enteredRoom);
    if (room) {
      const projW = (room.width + room.depth) * 0.72 + 2;
      const projH = (room.width + room.depth) * 0.42 + 4;
      return {
        target: new THREE.Vector3(room.x, 0.8, room.z),
        dir: ROOM_DIR.clone(),
        zoom: Math.min(size.width / projW, size.height / projH) * 0.92,
      };
    }
    const b = buildingBounds(rooms);
    const projW = (b.w + b.d) * 0.71 + 6;
    const projH = (b.w + b.d) * 0.42 + 12;
    return {
      // nudge toward the back so the building sits below the top bar
      target: new THREE.Vector3(b.cx - 1.2, 0, b.cz - 1.2),
      dir: ISO_DIR.clone(),
      zoom: Math.min(size.width / projW, size.height / projH),
    };
  };

  // Snap to the overview once the layout arrives; fly on later requests.
  useEffect(() => {
    if (!rooms.length) return;
    const g = computeGoal();
    if (!initialised.current) {
      initialised.current = true;
      const cam = controls.current.object as THREE.OrthographicCamera;
      controls.current.target.copy(g.target);
      cam.position.copy(g.target).addScaledVector(g.dir, DIST);
      cam.zoom = g.zoom;
      cam.updateProjectionMatrix();
      controls.current.update();
      return;
    }
    goal.current = g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, nonce]);

  // Keep the overview framed when the window is resized (only while in overview).
  useEffect(() => {
    if (initialised.current && !entered) goal.current = computeGoal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height]);

  useEffect(() => {
    const c = controls.current;
    const cancel = () => (goal.current = null);
    c.addEventListener('start', cancel);
    return () => c.removeEventListener('start', cancel);
  }, []);

  useFrame(({ clock }) => {
    const g = goal.current;
    if (!g) return;
    const c = controls.current;
    const cam = c.object as THREE.OrthographicCamera;
    if (!flight.current || flight.current.goal !== g) {
      flight.current = {
        goal: g,
        t0: clock.elapsedTime,
        target: c.target.clone(),
        dir: cam.position.clone().sub(c.target).normalize(),
        zoom: cam.zoom,
      };
    }
    const f = flight.current;
    // time-based ease so the fly-in takes the same time at any frame rate
    const p = Math.min(1, (clock.elapsedTime - f.t0) / FLIGHT_S);
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    c.target.lerpVectors(f.target, g.target, e);
    const dir = f.dir.clone().lerp(g.dir, e).normalize();
    cam.position.copy(c.target).addScaledVector(dir, DIST);
    cam.zoom = f.zoom + (g.zoom - f.zoom) * e;
    cam.updateProjectionMatrix();
    c.update();
    if (p >= 1) {
      goal.current = null;
      flight.current = null;
    }
  });

  return (
    <>
      <OrthographicCamera makeDefault position={[60, 57, 60]} zoom={20} near={-200} far={400} />
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.12}
        minZoom={8}
        maxZoom={160}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2.3}
        zoomToCursor
        screenSpacePanning
      />
    </>
  );
}
