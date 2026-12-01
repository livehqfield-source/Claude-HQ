import { useMemo, useState } from 'react';
import { useHQ } from '../store';
import type { HQAgent } from '../types';

type Filter = 'all' | 'working' | 'idle';
const STATUS_COLOR: Record<string, string> = { working: '#3dff8f', idle: '#ffc94d', offline: '#6b7280' };

/** Every agent in the HQ, grouped by the room they're in, with what they're doing now. */
export function TeamPanel() {
  const open = useHQ((s) => s.teamOpen);
  const agents = useHQ((s) => s.agents);
  const rooms = useHQ((s) => s.rooms);
  const activities = useHQ((s) => s.activities);
  const selected = useHQ((s) => s.selectedAgent);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');

  const list = Object.values(agents);
  const counts = { all: list.length, working: list.filter((a) => a.status === 'working').length, idle: list.filter((a) => a.status === 'idle').length };

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const shown = list.filter((a) => (filter === 'all' || a.status === filter)
      && (!needle || `${a.name} ${a.role}`.toLowerCase().includes(needle)));
    const byRoom = new Map<number | null, HQAgent[]>();
    for (const a of shown) {
      const k = a.position?.room_id ?? null;
      byRoom.set(k, [...(byRoom.get(k) ?? []), a]);
    }
    const order = (a: HQAgent) => (a.name === 'Cody' ? 0 : a.name.endsWith('Manager') ? 1 : 2);
    return [...rooms.map((r) => ({ room: r, agents: byRoom.get(r.id) ?? [] })), { room: null, agents: byRoom.get(null) ?? [] }]
      .filter((g) => g.agents.length)
      .map((g) => ({ ...g, agents: g.agents.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, rooms, filter, q]);

  if (!open) return null;
  const taskOf = (id: number) => Object.values(activities).find((t) => t.agent_id === id && t.status === 'active')
    ?? Object.values(activities).find((t) => t.agent_id === id && t.status === 'queued');

  return (
    <div className="hq-team hq-panel">
      <div className="hq-team-head">
        <b>👥 All agents <span className="hq-muted">{list.length}</span></b>
        <button className="hq-close" onClick={() => useHQ.getState().setTeamOpen(false)}>×</button>
      </div>
      <div className="hq-team-tools">
        {(['all', 'working', 'idle'] as Filter[]).map((f) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {f[0].toUpperCase() + f.slice(1)} <span>{counts[f]}</span>
          </button>
        ))}
        <input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="hq-team-list">
        {groups.length === 0 && <p className="hq-empty">No agents match.</p>}
        {groups.map((g) => (
          <section key={g.room?.id ?? 'none'}>
            <h5 style={{ color: g.room?.color }}>
              <i style={{ background: g.room?.color ?? '#888' }} />
              {g.room?.name ?? 'Not in a room'} <span>{g.agents.length}</span>
            </h5>
            {g.agents.map((a) => {
              const t = taskOf(a.id);
              return (
                <button key={a.id} className={`hq-team-row ${selected === a.id ? 'sel' : ''}`}
                  onClick={() => useHQ.getState().selectAgent(a.id)}>
                  <span className="av" style={{ background: a.color }}>{a.name.slice(0, 1)}</span>
                  <span className="who">
                    <b>{a.name}</b>
                    <small>{t ? `${t.status === 'active' ? '▶' : '⏳'} ${t.title}` : a.status_message || a.role || 'Agent'}</small>
                  </span>
                  <span className="st" style={{ color: STATUS_COLOR[a.status] }}>{a.status}</span>
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
