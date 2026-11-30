import { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { activityScore, useHQ } from '../store';
import type { HQAgent } from '../types';
import { Agent } from './Agent';
import { Building } from './Building';
import { CameraRig } from './CameraRig';
import { Player } from './Player';
import { Room } from './Room';
import { fontsReady } from './textures';

const RECENT_MS = 10 * 60 * 1000;

export function Scene() {
  const rooms = useHQ((s) => s.rooms);
  const agents = useHQ((s) => s.agents);
  const activities = useHQ((s) => s.activities);
  const events = useHQ((s) => s.events);
  const walkMode = useHQ((s) => s.walkMode);
  const [dpr, setDpr] = useState(1.5);
  const [fx, setFx] = useState(true);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    fontsReady().then(() => setFontsLoaded(true));
  }, []);

  const agentList = useMemo(() => Object.values(agents), [agents]);
  const byRoom = useMemo(() => {
    const m = new Map<number, HQAgent[]>();
    for (const a of agentList) {
      if (!a.position) continue;
      const list = m.get(a.position.room_id) ?? [];
      list.push(a);
      m.set(a.position.room_id, list);
    }
    return m;
  }, [agentList]);

  // Room busy-ness comes only from live backend state.
  const scores = useMemo(() => {
    const now = Date.now();
    const out = new Map<number, number>();
    for (const r of rooms) {
      const ra = byRoom.get(r.id) ?? [];
      const openTasks = Object.values(activities).filter((a) => a.room_id === r.id && (a.status === 'active' || a.status === 'queued')).length;
      const recentEvents = events.filter((e) => e.room_id === r.id && e.created_at && now - Date.parse(e.created_at) < RECENT_MS).length;
      out.set(r.id, activityScore({ agents: ra.length, working: ra.filter((a) => a.status === 'working').length, openTasks, recentEvents }));
    }
    return out;
  }, [rooms, byRoom, activities, events]);

  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      onPointerMissed={() => {
        const s = useHQ.getState();
        s.selectAgent(null);
        if (!s.enteredRoom && !s.walkMode) s.selectRoom(null);
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(1.75, d + 0.25))}
        onFallback={() => setFx(false)}
        flipflops={3}
      />
      <color attach="background" args={['#04070f']} />
      <ambientLight intensity={0.55} color="#8fb4ff" />
      <hemisphereLight args={['#6d8cff', '#05070d', 0.6]} />
      <directionalLight position={[18, 30, 12]} intensity={1.1} color="#cfe0ff" />
      <directionalLight position={[-20, 14, -18]} intensity={0.35} color="#7a5cff" />

      <CameraRig rooms={rooms} />
      <Suspense fallback={null}>
        <Building rooms={rooms} />
        {rooms.map((r) => (
          <Room key={r.id} room={r} agents={byRoom.get(r.id) ?? []} activity={scores.get(r.id) ?? 0} fontsLoaded={fontsLoaded} />
        ))}
        {agentList.map((a) => (
          <Agent key={a.id} agent={a} rooms={rooms} />
        ))}
        {walkMode && rooms.length > 0 && <Player rooms={rooms} />}
      </Suspense>

      {fx && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.95} radius={0.72} />
          <Vignette eskil={false} offset={0.25} darkness={0.65} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
