import { useEffect } from 'react';
import { hqApi } from './api';
import { useHQ } from './store';

/**
 * Owner session: learns whether this browser is unlocked, keeps private YouTube data
 * fresh while it is, and reports the result of a "Connect YouTube" round-trip.
 */
export function useOwner() {
  const unlocked = useHQ((s) => s.admin.unlocked);
  const youtube = useHQ((s) => s.youtube);

  useEffect(() => {
    hqApi
      .adminMe()
      .then((m) => useHQ.getState().setAdmin({ configured: m.configured, unlocked: m.admin }))
      .catch(() => undefined);

    // Back from Google sign-in: /?youtube=connected | /?youtube=error&reason=…
    const q = new URLSearchParams(location.search);
    const result = q.get('youtube');
    if (result) {
      const st = useHQ.getState();
      st.setNotice(
        result === 'connected'
          ? { kind: 'ok', text: 'YouTube account connected. Your channel is on the studio wall.' }
          : { kind: 'error', text: `Couldn't connect YouTube: ${q.get('reason') || 'unknown error'}` },
      );
      st.selectRoom('youtube-studio');
      history.replaceState(null, '', location.pathname);
    }
    const tt = q.get('tiktok');
    if (tt) {
      const st = useHQ.getState();
      st.setNotice(
        tt === 'connected'
          ? { kind: 'ok', text: `TikTok connected${q.get('reason') ? `: ${q.get('reason')}` : ''}. It's on the TikTok Posting wall.` }
          : { kind: 'error', text: `Couldn't connect TikTok: ${q.get('reason') || 'unknown error'}` },
      );
      st.selectRoom('tiktok-posting');
      history.replaceState(null, '', location.pathname);
    }
  }, []);

  // Refetch private stats whenever the public YouTube state changes (e.g. a refresh).
  useEffect(() => {
    if (!unlocked) return;
    hqApi
      .youtubePrivate()
      .then((p) => useHQ.getState().setYouTubePrivate(p))
      .catch(() => useHQ.getState().setAdmin({ configured: true, unlocked: false }));
  }, [unlocked, youtube]);
}
