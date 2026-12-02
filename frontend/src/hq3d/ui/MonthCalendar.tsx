import { useEffect, useMemo, useState } from 'react';
import { hqApi } from '../api';
import { useHQ } from '../store';
import type { HQContent } from '../types';
import { UnlockForm } from './panels';

const TZ = 'Africa/Johannesburg';
const SPAN = 30; // days shown, starting today

/** Channels we post on every day: a day without a post for them is flagged. */
const DAILY_CHANNELS = [{ match: 'sport', name: 'Sports Game' }];

/** The HQ's recurring work (scheduled tasks), in South Africa time. */
export const ROUTINE: { icon: string; when: string; what: string }[] = [
  { icon: '💬', when: '07:02 – 22:02, hourly', what: 'Cody reads your chat' },
  { icon: '🏛️', when: '07:38 · 11:38 · 14:38 · 16:38', what: 'Boardroom money meetings' },
  { icon: '🎮', when: '08:33 · 17:33', what: 'FIVE STACK Discord feedback' },
  { icon: '🛠️', when: '08:48 · 12:48 · 16:48', what: 'HQ work shifts' },
  { icon: '🔎', when: '10:20 · 15:20', what: 'Research desk' },
  { icon: '🎬', when: 'Every 2 hours', what: 'Midnight Archives + Story Me Bro production' },
  { icon: '🧱', when: '23:02 – 08:02, hourly', what: 'Roblox Division night shifts' },
];

export function channelColor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('sport')) return '#22c55e';
  if (n.includes('midnight')) return '#a78bfa';
  if (n.includes('story')) return '#fb923c';
  return '#38bdf8';
}

const STATUS: Record<string, [string, string]> = {
  scheduled: ['Scheduled', '#22c55e'],
  published: ['Posted', '#38bdf8'],
  approved: ['Approved', '#22c55e'],
  draft: ['Needs approval', '#facc15'],
  failed: ['Failed', '#ef4444'],
};

const dayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

interface Day { key: string; date: Date; inRange: boolean; isToday: boolean; posts: HQContent[]; missing: string[] }

/** Full-screen 30-day calendar of the whole ecosystem: every post on every channel, gaps, and the HQ routine. */
export function MonthCalendar() {
  const open = useHQ((s) => s.calendarOpen);
  const unlocked = useHQ((s) => s.admin.unlocked);
  const [items, setItems] = useState<HQContent[] | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !unlocked) return;
    let live = true;
    const load = () => hqApi.allContent()
      .then((r: HQContent[]) => { if (live) { setItems(r); setError(''); } })
      .catch((e: Error) => { if (live) setError(String(e.message ?? e)); });
    load();
    const t = setInterval(load, 60_000);
    return () => { live = false; clearInterval(t); };
  }, [open, unlocked]);

  const { weeks, channels } = useMemo(() => {
    const now = new Date();
    const todayKey = dayKey(now);
    const inRange = new Set<string>();
    for (let i = 0; i < SPAN; i++) inRange.add(dayKey(new Date(now.getTime() + i * 86_400_000)));
    // grid from the Monday of this week until the Sunday after the last day
    const dow = (new Date(todayKey + 'T12:00:00').getDay() + 6) % 7;
    const start = new Date(new Date(todayKey + 'T12:00:00').getTime() - dow * 86_400_000);
    const days: Day[] = [];
    for (let i = 0; ; i++) {
      const d = new Date(start.getTime() + i * 86_400_000);
      const key = dayKey(d);
      days.push({ key, date: d, inRange: inRange.has(key), isToday: key === todayKey, posts: [], missing: [] });
      if (i >= SPAN + dow - 1 && i % 7 === 6) break;
    }
    const seen = new Set<string>();
    for (const c of items ?? []) {
      if (!c.publish_at || c.status === 'rejected') continue;
      seen.add(c.channel.trim());
      const day = days.find((d) => d.key === dayKey(new Date(c.publish_at!)));
      if (day) day.posts.push(c);
    }
    for (const d of days) {
      d.posts.sort((a, b) => (a.publish_at! < b.publish_at! ? -1 : 1));
      if (!d.inRange || items === null) continue;
      for (const ch of DAILY_CHANNELS) if (!d.posts.some((p) => p.channel.toLowerCase().includes(ch.match))) d.missing.push(ch.name);
    }
    const weeks: Day[][] = [];
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
    return { weeks, channels: [...seen] };
  }, [items]);

  if (!open) return null;
  const close = () => useHQ.getState().setCalendarOpen(false);
  const all = weeks.flat();
  const day = picked ? all.find((d) => d.key === picked) : null;
  const inRange = all.filter((d) => d.inRange);
  const totals = {
    posts: inRange.reduce((n, d) => n + d.posts.length, 0),
    waiting: inRange.reduce((n, d) => n + d.posts.filter((p) => p.status === 'draft').length, 0),
    gaps: inRange.filter((d) => d.missing.length).length,
  };

  return (
    <div className="hq-month-wrap" onClick={close}>
      <div className="hq-panel hq-month" onClick={(e) => e.stopPropagation()}>
        <div className="hq-month-head">
          <div>
            <h2>📅 The next 30 days</h2>
            <span>Every post on every channel, gaps in the daily schedule, and the HQ's routine (South Africa time)</span>
          </div>
          <button className="hq-close" onClick={close} aria-label="Close">×</button>
        </div>
        {!unlocked ? (
          <div className="hq-month-lock"><p>Unlock the HQ to see your calendar.</p><UnlockForm label="Unlock" /></div>
        ) : (
          <div className="hq-month-body">
            <div className="hq-month-main">
              <div className="hq-month-stats">
                <div><b>{totals.posts}</b><span>posts planned</span></div>
                <div className={totals.waiting ? 'warn' : ''}><b>{totals.waiting}</b><span>need your approval</span></div>
                <div className={totals.gaps ? 'bad' : ''}><b>{totals.gaps}</b><span>days with no Sports Game post queued</span></div>
              </div>
              {error && <div className="hq-error">Couldn't load the schedule: {error}</div>}
              <div className="hq-month-grid">
                {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d) => <div key={d} className="hq-month-dow">{d}</div>)}
                {all.map((d) => (
                  <button key={d.key} className={`hq-month-day${d.inRange ? '' : ' out'}${d.isToday ? ' today' : ''}${picked === d.key ? ' picked' : ''}`}
                    onClick={() => setPicked(picked === d.key ? null : d.key)} disabled={!d.inRange}>
                    <div className="num">
                      {d.date.toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric' })}
                      {(d.date.toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric' }) === '1' || d.isToday) &&
                        <i>{d.date.toLocaleDateString('en-GB', { timeZone: TZ, month: 'short' })}</i>}
                      {d.isToday && <em>TODAY</em>}
                    </div>
                    {d.posts.slice(0, 3).map((p) => (
                      <div key={p.id} className={`chip ${p.status}`} style={{ borderLeftColor: channelColor(p.channel) }} title={`${timeOf(p.publish_at!)} ${p.channel.trim()}: ${p.title}`}>
                        <span>{timeOf(p.publish_at!)}</span> {p.title}
                      </div>
                    ))}
                    {d.posts.length > 3 && <div className="more">+{d.posts.length - 3} more</div>}
                    {d.missing.map((m) => <div key={m} className="gap">No {m} post queued</div>)}
                  </button>
                ))}
              </div>
            </div>
            <aside className="hq-month-side">
              {day ? (
                <>
                  <div className="hq-month-side-h">{day.date.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })}</div>
                  {day.posts.length === 0 && <p className="muted">No posts planned.</p>}
                  {day.posts.map((p) => {
                    const [st, sc] = STATUS[p.status] ?? [p.status, '#94a3b8'];
                    return (
                      <div key={p.id} className="hq-month-post" style={{ borderLeftColor: channelColor(p.channel) }}>
                        <div className="t"><b>{timeOf(p.publish_at!)}</b> <span style={{ color: channelColor(p.channel) }}>{p.channel.trim()}</span></div>
                        <div className="n">{p.title}</div>
                        <div className="s" style={{ color: sc }}>● {st}</div>
                      </div>
                    );
                  })}
                  {day.missing.map((m) => <p key={m} className="hq-month-gapnote">⚠️ No {m} post queued in the HQ for this day.</p>)}
                  <button className="hq-btn" onClick={() => setPicked(null)}>Back to overview</button>
                </>
              ) : (
                <>
                  <div className="hq-month-side-h">Channels</div>
                  {(channels.length ? channels : ['Thesportsgame', 'Midnight Archives Live', 'Story Me Bro']).map((c) => (
                    <div key={c} className="hq-month-legend"><i style={{ background: channelColor(c) }} />{c}</div>
                  ))}
                  <div className="hq-month-legend"><i className="draft" />Yellow outline = needs your approval</div>
                  <div className="hq-month-side-h">Every day</div>
                  {ROUTINE.map((r) => (
                    <div key={r.what} className="hq-month-rt"><span>{r.icon}</span><div><b>{r.what}</b><small>{r.when}</small></div></div>
                  ))}
                  <p className="muted">Tap a day for its full list.</p>
                </>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
