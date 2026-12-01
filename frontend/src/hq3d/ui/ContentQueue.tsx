import { useCallback, useEffect, useState } from 'react';
import { hqApi } from '../api';
import { useHQ } from '../store';
import type { HQContent, HQExperiment, HQPostingPlan } from '../types';

/** Local datetime-input value (yyyy-MM-ddTHH:mm) for an ISO time, in the viewer's clock. */
function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const STATUS_COLOR: Record<string, string> = {
  draft: '#ffc94d', approved: '#4db8ff', scheduled: '#3dff8f', published: '#b38cff', rejected: '#6b7280', failed: '#ff5c7a',
};

/** Review drafts, schedule them on YouTube, and run the posting-time experiment. */
export function ContentQueue() {
  const channels = useHQ((s) => s.youtube.channels);
  const connected = channels.filter((c) => c.connected);
  const [channelId, setChannelId] = useState<number | null>(null);
  const [kind, setKind] = useState<'short' | 'video'>('short');
  const [items, setItems] = useState<HQContent[]>([]);
  const [plan, setPlan] = useState<HQPostingPlan | null>(null);
  const [exp, setExp] = useState<HQExperiment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [times, setTimes] = useState('');
  const [perDay, setPerDay] = useState(1);

  const ch = channelId ?? connected[0]?.id ?? null;

  const load = useCallback(async () => {
    if (ch == null) return;
    try {
      const [i, p, e] = await Promise.all([hqApi.content(ch, kind), hqApi.plan(ch, kind), hqApi.experiment(ch, kind)]);
      setItems(i);
      setPlan(p);
      setExp(e);
      setTimes(p.times.join(', '));
      setPerDay(p.per_day);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [ch, kind]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!connected.length) return <p className="hq-empty">Connect a channel in the YouTube Studio first.</p>;

  const drafts = items.filter((c) => c.status === 'draft' || c.status === 'approved');
  const planned = items.filter((c) => c.status === 'scheduled' || c.status === 'published');

  return (
    <div className="hq-cq">
      <div className="hq-cq-tabs">
        {connected.map((c) => (
          <button key={c.id} className={c.id === ch ? 'on' : ''} onClick={() => setChannelId(c.id)}>{c.title}</button>
        ))}
      </div>
      <div className="hq-cq-tabs small">
        {(['short', 'video'] as const).map((k) => (
          <button key={k} className={k === kind ? 'on' : ''} onClick={() => setKind(k)}>{k === 'short' ? 'Shorts' : 'Videos'}</button>
        ))}
        <button className="refresh" title="Reload" onClick={() => act(async () => undefined)}>↻</button>
      </div>

      <h5>Waiting for approval <span>{drafts.length}</span></h5>
      {drafts.length === 0 && <p className="hq-empty">No drafts. The weekend production run puts new videos here.</p>}
      <ul className="hq-cq-list">
        {drafts.map((c) => (
          <li key={c.id}>
            <div className="hq-cq-item">
              {c.preview_jpeg ? <img src={c.preview_jpeg} alt="" /> : <div className="ph">▶</div>}
              <div className="info">
                <b>{c.title}</b>
                <small>{[c.sport, c.athletes.join(', ')].filter(Boolean).join(' · ')}</small>
                <label>
                  Publish
                  <input type="datetime-local" defaultValue={toLocalInput(c.publish_at)} disabled={busy}
                    onBlur={(e) => e.target.value && new Date(e.target.value).toISOString() !== c.publish_at &&
                      act(() => hqApi.moveContent(c.id, new Date(e.target.value).toISOString()))} />
                </label>
                {c.tiktok_status && <TikTokLine c={c} />}
                {c.error && <small className="hq-error">{c.error}</small>}
              </div>
            </div>
            <div className="hq-cq-actions">
              <button className="hq-btn primary" disabled={busy} onClick={() => act(() => hqApi.approveContent(c.id))}>✓ Approve</button>
              <button className="hq-btn ghost" disabled={busy} onClick={() => confirm('Reject this draft?') && act(() => hqApi.rejectContent(c.id))}>Reject</button>
              {c.youtube_video_id && <a className="hq-btn ghost" href={`https://studio.youtube.com/video/${c.youtube_video_id}/edit`} target="_blank" rel="noreferrer">Preview ↗</a>}
              <button className="hq-btn ghost" onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? 'Hide facts' : `Facts (${c.facts.length})`}</button>
            </div>
            {open === c.id && (
              <ol className="hq-cq-facts">
                {c.facts.map((f, i) => (
                  <li key={i}>
                    {f.fact}{f.answer && <b> → {f.answer}</b>}
                    <span>{(f.sources ?? []).map((s, j) => <a key={j} href={s} target="_blank" rel="noreferrer">source {j + 1}</a>)}</span>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ul>

      <h5>Scheduled & published <span>{planned.length}</span></h5>
      <ul className="hq-cq-planned">
        {planned.map((c) => (
          <li key={c.id}>
            <i style={{ background: STATUS_COLOR[c.status] }} />
            {c.preview_jpeg && <img src={c.preview_jpeg} alt="" />}
            {c.youtube_video_id
              ? <a className="t" href={c.status === 'published' ? `https://youtube.com/shorts/${c.youtube_video_id}` : `https://studio.youtube.com/video/${c.youtube_video_id}/edit`} target="_blank" rel="noreferrer" title="Open on YouTube">{c.title} ↗</a>
              : <span className="t">{c.title}</span>}
            <span className="w">{c.publish_local}</span>
            <span className="v">{c.stats.h24?.views != null ? `${c.stats.h24.views} views/24h` : c.status}</span>
            {c.tiktok_status && <TikTokLine c={c} />}
          </li>
        ))}
      </ul>

      <h5>Posting times {plan && <span>{plan.mode === 'experiment' ? 'testing' : 'fixed'} · {plan.tz}</span>}</h5>
      <div className="hq-cq-plan">
        <input value={times} onChange={(e) => setTimes(e.target.value)} placeholder="07:00, 12:30, 17:00, 20:00" />
        <select value={perDay} onChange={(e) => setPerDay(Number(e.target.value))} title="Videos per day">
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}/day</option>)}
        </select>
        <button className="hq-btn" disabled={busy || ch == null} onClick={() => act(() => hqApi.savePlan(ch!, kind, {
          times: times.split(',').map((t) => t.trim()).filter(Boolean), per_day: perDay, mode: plan?.mode ?? 'experiment' }))}>Save</button>
      </div>
      <div className="hq-cq-plan-modes">
        <button className={plan?.mode === 'experiment' ? 'on' : ''} disabled={busy || !plan} onClick={() => act(() => hqApi.savePlan(ch!, kind, { times: plan!.times, per_day: plan!.per_day, mode: 'experiment', restart_experiment: true }))}>🧪 Test times (rotate)</button>
        <button className={plan?.mode === 'fixed' ? 'on' : ''} disabled={busy || !plan} onClick={() => act(() => hqApi.savePlan(ch!, kind, { times: plan!.times, per_day: plan!.per_day, mode: 'fixed' }))}>📌 Use fixed times</button>
      </div>

      <h5>Which time works best? {exp?.best_24h && <span>best so far: {exp.best_24h}</span>}</h5>
      <table className="hq-cq-exp">
        <thead><tr><th>Time</th><th>Videos</th><th>Avg views 24h</th><th>Avg 72h</th></tr></thead>
        <tbody>
          {[...new Set([...(plan?.times ?? []), ...(exp?.slots.map((x) => x.slot) ?? [])])].sort().map((t) =>
            exp?.slots.find((x) => x.slot === t) ?? { slot: t, videos: 0, avg_views_24h: null, avg_views_72h: null }).map((r) => (
            <tr key={r.slot} className={exp?.best_24h === r.slot ? 'best' : ''}>
              <td>{r.slot}</td><td>{r.videos}</td><td>{r.avg_views_24h ?? '–'}</td><td>{r.avg_views_72h ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="hq-btn ghost small" disabled={busy} onClick={() => act(() => hqApi.collectStats())}>Update view counts now</button>
      {error && <p className="hq-error">{error}</p>}
    </div>
  );
}

function TikTokLine({ c }: { c: HQContent }) {
  const [copied, setCopied] = useState(false);
  const label = c.tiktok_status === 'sent_to_inbox' ? 'in your TikTok inbox: post it at the same time'
    : c.tiktok_status === 'failed' ? 'TikTok upload failed' : `TikTok: ${c.tiktok_status}`;
  return (
    <small className={`hq-cq-tt ${c.tiktok_status === 'failed' ? 'bad' : ''}`}>
      <b>♪</b> {label}
      {c.tiktok_status !== 'failed' && (
        <button type="button" onClick={() => navigator.clipboard?.writeText(c.tiktok_caption).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? 'copied ✓' : 'copy caption'}
        </button>
      )}
    </small>
  );
}
