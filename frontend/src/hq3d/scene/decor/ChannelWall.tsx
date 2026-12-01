import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useHQ } from '../../store';
import type { HQYouTubeChannel } from '../../types';
import { M, neon } from '../materials';
import { textSignTexture } from '../textures';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);

const PX_W = 600; // on-screen width of the channel display (px)
const PER_PAGE = 4;

interface Props {
  width: number;
  color: string;
  roomSlug?: string;
}

/**
 * Wall-mounted screen listing the user's YouTube channels (real data from the backend).
 * The frame is always there; the live cards render while the viewer is inside the room.
 */
export function ChannelWall({ width, color, roomSlug }: Props) {
  const inside = useHQ((s) => s.enteredRoom !== null && s.enteredRoom === roomSlug);
  const height = width * 0.54;
  const header = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textSignTexture('MY CHANNELS', color), transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }),
    [color],
  );

  return (
    <group position={[0, 0.45 + height / 2, 0]}>
      <mesh geometry={box} material={M.dark()} scale={[width + 0.16, height + 0.16, 0.06]} />
      <mesh geometry={plane} material={surfaceScreen()} position={[0, 0, 0.032]} scale={[width, height, 1]} />
      <mesh geometry={box} material={neon(color, 2.2)} position={[0, -height / 2 - 0.1, 0.03]} scale={[width + 0.16, 0.035, 0.035]} />
      <mesh geometry={plane} material={header} position={[0, height / 2 + 0.27, 0.04]} scale={[1.5, 0.47, 1]} />
      {inside && (
        // Screen-space display pinned to the wall: stays readable at any zoom/angle.
        <Html position={[0, 0.1, 0.1]} center zIndexRange={[3, 3]} /* above name tags (0-2), below UI panels (4+) */ style={{ pointerEvents: 'none' }}>
          <WallContent />
        </Html>
      )}
    </group>
  );
}

let screenMat: THREE.MeshBasicMaterial | null = null;
function surfaceScreen() {
  return (screenMat ??= new THREE.MeshBasicMaterial({ color: '#06070c', toneMapped: false }));
}

/**
 * Keep the pinned display inside the free part of the screen (below the top bar, clear of
 * the room list and side panel) by nudging it, while it stays anchored to the wall.
 */
export function useKeepOnScreen() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let dx = 0, dy = 0;
    const tick = () => {
      const el = ref.current;
      if (el) {
        const r = el.getBoundingClientRect();
        // natural position = current minus the nudge we applied last frame
        const left = r.left - dx, top = r.top - dy;
        const panel = document.querySelector('.hq-room-panel')?.getBoundingClientRect();
        const dir = document.querySelector('.hq-directory')?.getBoundingClientRect();
        const minX = (dir ? dir.right : 0) + 12;
        const maxX = (panel ? panel.left : window.innerWidth) - 12 - r.width;
        const minY = 78;
        const maxY = window.innerHeight - 12 - r.height;
        const nx = Math.min(Math.max(left, minX), Math.max(minX, maxX)) - left;
        const ny = Math.min(Math.max(top, minY), Math.max(minY, maxY)) - top;
        if (Math.abs(nx - dx) > 0.5 || Math.abs(ny - dy) > 0.5) {
          dx = nx;
          dy = ny;
          el.style.translate = `${dx}px ${dy}px`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return ref;
}

function WallContent() {
  const ref = useKeepOnScreen();
  const { channels, api_key_configured, connected_accounts } = useHQ((s) => s.youtube);
  const live = api_key_configured || (connected_accounts ?? 0) > 0;
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(channels.length / PER_PAGE));

  // Rotate through pages when there are more channels than fit.
  useEffect(() => {
    if (pages <= 1) return setPage(0);
    const t = setInterval(() => setPage((p) => (p + 1) % pages), 7000);
    return () => clearInterval(t);
  }, [pages]);

  const shown = channels.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  return (
    <div ref={ref} className="hq-channel-wall" style={{ width: PX_W }}>
      <div className="hq-cw-title">
        <span className="yt">▶</span> My Channels
      </div>
      {channels.length === 0 ? (
        <div className="hq-cw-empty">
          <b>No channels yet</b>
          <span>Add your channels in the YouTube Studio panel →</span>
        </div>
      ) : (
        <div className={`hq-cw-grid n${shown.length}`}>
          {shown.map((c) => (
            <ChannelCard key={c.id} c={c} />
          ))}
        </div>
      )}
      <div className="hq-cw-foot">
        {live ? 'Live from YouTube' : 'Connect YouTube or add an API key for stats'}
        {pages > 1 && ` · ${page + 1}/${pages}`}
      </div>
    </div>
  );
}

export function fmtCount(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return String(n);
}

function ChannelCard({ c }: { c: HQYouTubeChannel }) {
  // Private stats only exist in the store for an unlocked owner.
  const p = useHQ((s) => (s.admin.unlocked ? s.youtubePrivate?.stats[String(c.id)] : undefined));
  return (
    <div className="hq-cw-card">
      <div className="hq-cw-head">
        {c.thumbnail_url ? (
          <img src={c.thumbnail_url} alt="" referrerPolicy="no-referrer" />
        ) : (
          <div className="hq-cw-avatar">{(c.title || c.query).replace('@', '').slice(0, 1).toUpperCase()}</div>
        )}
        <div className="hq-cw-name">
          <b>{c.title}</b>
          <span>{c.handle || c.query}</span>
        </div>
      </div>
      <div className="hq-cw-stats">
        <div><b>{fmtCount(c.subscriber_count)}</b><span>subscribers</span></div>
        <div><b>{fmtCount(c.view_count)}</b><span>views</span></div>
        <div><b>{fmtCount(c.video_count)}</b><span>videos</span></div>
      </div>
      {p && (
        <div className="hq-cw-private">
          <span>🔒 28d</span>
          <b>{fmtCount(p.views)}</b> views
          <b>{p.watch_minutes != null ? fmtCount(Math.round(p.watch_minutes / 60)) : '—'}</b> hrs
          <b>{p.subscribers_gained != null && p.subscribers_lost != null ? `${p.subscribers_gained - p.subscribers_lost >= 0 ? '+' : ''}${fmtCount(p.subscribers_gained - p.subscribers_lost)}` : '—'}</b> subs
          {p.revenue != null && (<><b>R{p.revenue.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b> rev</>)}
        </div>
      )}
      {c.latest_videos.length > 0 ? (
        <div className="hq-cw-videos">
          {c.latest_videos.map((v) => (
            <img key={v.id} src={v.thumbnail_url} alt={v.title} title={v.title} referrerPolicy="no-referrer" />
          ))}
        </div>
      ) : (
        c.sync_error && <div className="hq-cw-note">{c.sync_error}</div>
      )}
    </div>
  );
}
