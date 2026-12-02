import { useEffect, useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { hqApi } from '../../api';
import { useHQ } from '../../store';
import type { HQContent } from '../../types';
import { M, neon } from '../materials';
import { textSignTexture } from '../textures';
import { useKeepOnScreen } from './ChannelWall';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const TZ = 'Africa/Johannesburg';
const DAYS = 7;

/** The HQ's daily routine (scheduled tasks), shown beside the posting calendar. */
const ROUTINE: [string, string][] = [
  ['19:00', 'Daily meeting + Discord report'],
  ['08:21 · 13:37', 'Cody: plan + approvals'],
  ['07:02 – 22:02, hourly', 'Cody reads your chat'],
  ['07:38 · 11:38 · 14:38 · 16:38', 'Boardroom money meetings'],
  ['08:33 · 17:33', 'FIVE STACK Discord feedback'],
  ['08:48 · 12:48 · 16:48', 'HQ work shifts'],
  ['10:20 · 15:20', 'Research desk'],
  ['Every 2 hours', 'Midnight Archives + Story Me Bro production'],
  ['23:02 – 08:02, hourly', 'Roblox Division night shifts'],
];

/** Channel colour by name, so every channel's posts are easy to spot. */
function channelColor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sport')) return '#22c55e';
  if (n.includes('midnight')) return '#a78bfa';
  if (n.includes('story')) return '#fb923c';
  return '#38bdf8';
}

const STATUS: Record<string, [string, string]> = {
  scheduled: ['SCHEDULED', '#22c55e'],
  published: ['POSTED', '#38bdf8'],
  approved: ['APPROVED', '#22c55e'],
  draft: ['NEEDS APPROVAL', '#facc15'],
  failed: ['FAILED', '#ef4444'],
};

interface Props {
  width: number;
  color: string;
  accent: string;
  roomSlug?: string;
}

/**
 * Wall calendar: a glowing month grid on the wall, and, while you are inside the room,
 * the next 7 days of posts from the Content Queue (all channels) plus the HQ's routine.
 */
export function CalendarWall({ width, color, accent, roomSlug }: Props) {
  const inside = useHQ((s) => s.enteredRoom !== null && s.enteredRoom === roomSlug);
  const height = width * 0.56;
  const header = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textSignTexture('CALENDAR', color), transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }),
    [color],
  );
  // decorative month grid: 7 columns x 5 weeks, today's cell lit
  const cells = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const today = now.getDate() + lead - 1;
    const out: { x: number; y: number; on: boolean }[] = [];
    for (let i = 0; i < 35; i++) out.push({ x: i % 7, y: Math.floor(i / 7), on: i === today });
    return out;
  }, []);
  const cw = (width - 0.5) / 7, ch = (height - 0.55) / 5;

  return (
    <group position={[0, 0.45 + height / 2, 0]}>
      <mesh geometry={box} material={M.dark()} scale={[width + 0.16, height + 0.16, 0.06]} />
      {cells.map((c, i) => (
        <mesh key={i} geometry={plane} material={c.on ? neon(accent, 2.4) : neon(color, 0.35)}
          position={[-width / 2 + 0.25 + cw * (c.x + 0.5), height / 2 - 0.45 - ch * (c.y + 0.5), 0.035]}
          scale={[cw * 0.86, ch * 0.8, 1]} />
      ))}
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, height / 2 - 0.2, 0.035]} scale={[width - 0.3, 0.05, 0.02]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, -height / 2 - 0.1, 0.03]} scale={[width + 0.16, 0.035, 0.035]} />
      <mesh geometry={plane} material={header} position={[0, height / 2 + 0.27, 0.04]} scale={[1.5, 0.47, 1]} />
      {inside && (
        <Html position={[0, 0.1, 0.1]} center zIndexRange={[3, 3]} style={{ pointerEvents: 'none' }}>
          <Agenda />
        </Html>
      )}
    </group>
  );
}

function dayKey(d: Date): string {
  return d.toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD in South Africa time
}

function Agenda() {
  const ref = useKeepOnScreen();
  const [items, setItems] = useState<HQContent[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    const load = () => hqApi.allContent()
      .then((r: HQContent[]) => { if (live) { setItems(r); setError(''); } })
      .catch((e: Error) => { if (live) setError(String(e.message ?? e)); });
    load();
    const t = setInterval(load, 60_000);
    return () => { live = false; clearInterval(t); };
  }, []);

  const days = useMemo(() => {
    const out: { key: string; label: string; posts: HQContent[] }[] = [];
    const now = new Date();
    for (let i = 0; i < DAYS; i++) {
      const d = new Date(now.getTime() + i * 86_400_000);
      const label = i === 0 ? 'TODAY' : i === 1 ? 'TOMORROW' : d.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
      out.push({ key: dayKey(d), label, posts: [] });
    }
    for (const c of items ?? []) {
      if (!c.publish_at || c.status === 'rejected') continue;
      const day = out.find((d) => d.key === dayKey(new Date(c.publish_at!)));
      if (day) day.posts.push(c);
    }
    out.forEach((d) => d.posts.sort((a, b) => (a.publish_at! < b.publish_at! ? -1 : 1)));
    return out;
  }, [items]);

  const waiting = (items ?? []).filter((c) => c.status === 'draft' && c.publish_at).length;

  return (
    <div ref={ref} className="hq-calendar">
      <div className="hq-cal-title">📅 Next 7 days{waiting > 0 && <span className="hq-cal-warn">{waiting} waiting for approval</span>}</div>
      <div className="hq-cal-body">
        <div className="hq-cal-days">
          {items === null && !error && <div className="hq-cal-empty">Loading the schedule…</div>}
          {error && <div className="hq-cal-empty">Couldn't load the schedule: {error}</div>}
          {items !== null && days.map((d) => (
            <div key={d.key} className="hq-cal-day">
              <div className="hq-cal-date">{d.label}</div>
              {d.posts.length === 0 ? <div className="hq-cal-none">No posts</div> : d.posts.map((c) => {
                const [st, sc] = STATUS[c.status] ?? [c.status.toUpperCase(), '#94a3b8'];
                const time = new Date(c.publish_at!).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
                return (
                  <div key={c.id} className="hq-cal-post" style={{ borderLeftColor: channelColor(c.channel) }}>
                    <span className="time">{time}</span>
                    <span className="what"><b style={{ color: channelColor(c.channel) }}>{c.channel.trim()}</b> {c.title}</span>
                    <span className="st" style={{ color: sc, borderColor: sc }}>{st}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="hq-cal-routine">
          <div className="hq-cal-date">EVERY DAY (SA TIME)</div>
          {ROUTINE.map(([t, w]) => (
            <div key={w} className="hq-cal-rt"><span>{t}</span><b>{w}</b></div>
          ))}
        </div>
      </div>
    </div>
  );
}
