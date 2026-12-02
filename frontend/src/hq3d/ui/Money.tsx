import { useEffect, useState } from 'react';
import { hqApi, type HQMoneyEntry, type HQMoneySummary } from '../api';
import { useHQ } from '../store';

const rand = (n: number) => 'R' + n.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).replace(/,/g, ' ');

function useSummary(open: boolean) {
  const [s, setS] = useState<HQMoneySummary | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => hqApi.moneySummary().then((r) => live && setS(r)).catch(() => undefined);
    load();
    const t = setInterval(load, open ? 30_000 : 300_000);
    return () => { live = false; clearInterval(t); };
  }, [open]);
  return s;
}

/** Top-bar progress towards R1 000 000; click for the breakdown. */
export function MoneyPill() {
  const open = useHQ((s) => s.moneyOpen);
  const s = useSummary(open);
  const pct = s ? Math.max(0.4, s.progress * 100) : 0;
  return (
    <button className={`hq-money-pill ${open ? 'on' : ''}`} onClick={() => useHQ.getState().setMoneyOpen(!open)} title="The R1 000 000 challenge">
      <span className="lbl">💰 {s ? rand(s.total_zar) : 'R…'} <i>of R1 000 000</i></span>
      <span className="bar"><span style={{ width: `${pct}%` }} /></span>
    </button>
  );
}

export function MoneyPanel() {
  const open = useHQ((s) => s.moneyOpen);
  const unlocked = useHQ((s) => s.admin.unlocked);
  const s = useSummary(open);
  const [entries, setEntries] = useState<HQMoneyEntry[]>([]);
  useEffect(() => {
    if (!open || !unlocked) return;
    hqApi.moneyEntries().then(setEntries).catch(() => setEntries([]));
  }, [open, unlocked]);
  if (!open) return null;
  const depts = s ? Object.entries(s.by_department) : [];
  const max = Math.max(1, ...depts.map(([, v]) => Math.abs(v)));
  return (
    <div className="hq-panel hq-money">
      <div className="hq-money-head">
        <div><h3>💰 The R1 000 000 challenge</h3><span>2 Dec 2026 → 2 Dec 2028 · run by Cody (CEO) · real Rand only</span></div>
        <button className="hq-close" onClick={() => useHQ.getState().setMoneyOpen(false)} aria-label="Close">×</button>
      </div>
      {!s ? <p className="muted">Loading…</p> : (
        <>
          <div className="hq-money-big">{rand(s.total_zar)} <span>of R1 000 000 ({(s.progress * 100).toFixed(2)}%)</span></div>
          <div className="hq-money-bar"><span style={{ width: `${Math.max(0.5, s.progress * 100)}%` }} /></div>
          <div className="hq-money-grid">
            <div><b>{rand(s.today_zar)}</b><span>today</span></div>
            <div><b>{rand(s.last_7_days_zar)}</b><span>last 7 days</span></div>
            <div><b>{rand(s.month_zar)}</b><span>this month</span></div>
            <div><b>{s.days_left}</b><span>days left</span></div>
            <div className="wide"><b>{rand(s.needed_per_day_zar)}</b><span>needed per day from now to reach the goal</span></div>
          </div>
          <div className="hq-money-sub">By department</div>
          {depts.length === 0 ? <p className="muted">No money in yet. Every real rand earned gets logged here by Cody's team.</p> : depts.map(([d, v]) => (
            <div key={d} className="hq-money-dept">
              <span>{d}</span>
              <i><b style={{ width: `${(Math.abs(v) / max) * 100}%`, background: v < 0 ? '#ef4444' : '#22c55e' }} /></i>
              <em>{rand(v)}</em>
            </div>
          ))}
          {unlocked && entries.length > 0 && (
            <>
              <div className="hq-money-sub">Latest entries</div>
              {entries.slice(0, 12).map((e) => (
                <div key={e.id} className="hq-money-entry">
                  <span>{e.day.slice(5)}</span><b>{e.department}</b><em className={e.amount_zar < 0 ? 'neg' : ''}>{e.amount_zar < 0 ? '-' : '+'}{rand(Math.abs(e.amount_zar))}</em>
                  <small>{e.source}</small>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
