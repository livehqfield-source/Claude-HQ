import { useEffect, useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useHQ } from '../../store';
import type { HQTikTokAccount } from '../../types';
import { M, neon } from '../materials';
import { textSignTexture } from '../textures';
import { fmtCount, useKeepOnScreen } from './ChannelWall';

const box = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const screen = new THREE.MeshBasicMaterial({ color: '#06070c', toneMapped: false });
const PER_PAGE = 3;

/** Wall screen in TikTok Posting listing the linked TikTok accounts (real data only). */
export function TikTokWall({ width, color, roomSlug }: { width: number; color: string; roomSlug?: string }) {
  const inside = useHQ((s) => s.enteredRoom !== null && s.enteredRoom === roomSlug);
  const height = width * 0.54;
  const header = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textSignTexture('MY TIKTOKS', color), transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }),
    [color],
  );
  return (
    <group position={[0, 0.45 + height / 2, 0]}>
      <mesh geometry={box} material={M.dark()} scale={[width + 0.16, height + 0.16, 0.06]} />
      <mesh geometry={plane} material={screen} position={[0, 0, 0.032]} scale={[width, height, 1]} />
      <mesh geometry={box} material={neon('#25f4ee', 2.2)} position={[-0.02, -height / 2 - 0.1, 0.03]} scale={[width + 0.16, 0.035, 0.035]} />
      <mesh geometry={box} material={neon('#fe2c55', 2.2)} position={[0.02, -height / 2 - 0.14, 0.03]} scale={[width + 0.16, 0.025, 0.025]} />
      <mesh geometry={plane} material={header} position={[0, height / 2 + 0.27, 0.04]} scale={[1.5, 0.47, 1]} />
      {inside && (
        <Html position={[0, 0.1, 0.1]} center zIndexRange={[3, 3]} style={{ pointerEvents: 'none' }}>
          <WallContent />
        </Html>
      )}
    </group>
  );
}

function WallContent() {
  const ref = useKeepOnScreen();
  const { accounts, configured } = useHQ((s) => s.tiktok);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(accounts.length / PER_PAGE));
  useEffect(() => {
    if (pages <= 1) return setPage(0);
    const t = setInterval(() => setPage((p) => (p + 1) % pages), 7000);
    return () => clearInterval(t);
  }, [pages]);
  const shown = accounts.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  return (
    <div ref={ref} className="hq-channel-wall tt" style={{ width: 600 }}>
      <div className="hq-cw-title">
        <span className="tt-logo">♪</span> My TikToks
      </div>
      {accounts.length === 0 ? (
        <div className="hq-cw-empty">
          <b>No TikTok accounts yet</b>
          <span>Link them in the TikTok panel →</span>
        </div>
      ) : (
        <div className={`hq-cw-grid n${shown.length}`}>
          {shown.map((a) => <AccountCard key={a.id} a={a} />)}
        </div>
      )}
      <div className="hq-cw-foot">
        {accounts.some((a) => a.connected) ? 'Live from TikTok' : configured ? 'Press Connect TikTok for live stats' : 'Listed by name: connect TikTok for stats'}
        {pages > 1 && ` · ${page + 1}/${pages}`}
      </div>
    </div>
  );
}

function AccountCard({ a }: { a: HQTikTokAccount }) {
  return (
    <div className="hq-cw-card">
      <div className="hq-cw-head">
        {a.avatar_url ? <img src={a.avatar_url} alt="" referrerPolicy="no-referrer" /> : <div className="hq-cw-avatar">{a.handle.replace('@', '').slice(0, 1).toUpperCase()}</div>}
        <div className="hq-cw-name">
          <b>{a.display_name}{a.verified ? ' ✔' : ''}</b>
          <span>{a.handle}</span>
        </div>
      </div>
      <div className="hq-cw-stats">
        <div><b>{fmtCount(a.followers)}</b><span>followers</span></div>
        <div><b>{fmtCount(a.likes)}</b><span>likes</span></div>
        <div><b>{fmtCount(a.videos)}</b><span>videos</span></div>
      </div>
      {a.latest_videos.length > 0 ? (
        <div className="hq-cw-videos tt">
          {a.latest_videos.slice(0, 4).map((v) => <img key={v.id} src={v.cover_url} alt={v.title} title={v.title} referrerPolicy="no-referrer" />)}
        </div>
      ) : (
        a.sync_error && <div className="hq-cw-note">{a.sync_error}</div>
      )}
    </div>
  );
}
