import { MoneyPill } from './Money';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { hqApi } from '../api';
import { activityScore, roomById, roomBySlug, useHQ } from '../store';
import { fmtCount } from '../scene/decor/ChannelWall';
import { useIsTouch } from './Joystick';
import { ContentQueue } from './ContentQueue';
import type { HQActivity, HQAgent, HQEvent, HQRoom } from '../types';

const STATUS_COLOR: Record<string, string> = { working: '#3dff8f', idle: '#ffc94d', offline: '#6b7280' };

function ago(iso: string | null) {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** Re-render periodically so relative times ("12s ago") stay current. */
function useNow(ms = 10000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run };
}

// --------------------------------------------------------------------------- top bar

export function TopBar({ onNewAgent }: { onNewAgent: () => void }) {
  const connection = useHQ((s) => s.connection);
  const agents = useHQ((s) => s.agents);
  const activities = useHQ((s) => s.activities);
  const entered = useHQ((s) => s.enteredRoom);
  const showLabels = useHQ((s) => s.showLabels);
  const walkMode = useHQ((s) => s.walkMode);
  const rooms = useHQ((s) => s.rooms);
  const list = Object.values(agents);
  const working = list.filter((a) => a.status === 'working').length;
  const online = list.filter((a) => a.status !== 'offline').length;
  const open = Object.values(activities).filter((a) => a.status === 'active' || a.status === 'queued').length;
  const enteredRoom = roomBySlug(rooms, entered);

  return (
    <header className="hq-topbar">
      <div className="hq-brand">
        <span className="hq-logo">◆</span>
        <span>LIVE&nbsp;HQ</span>
        {enteredRoom && (
          <span className="hq-crumb" style={{ color: enteredRoom.color }}>
            / {enteredRoom.name}
          </span>
        )}
      </div>
      <div className="hq-stats">
        <button className="hq-stat-btn" onClick={() => useHQ.getState().setTeamOpen(!useHQ.getState().teamOpen)} title="See all agents">
          <Stat label="Agents online" value={`${online}/${list.length}`} />
        </button>
        <Stat label="Working" value={working} color="#3dff8f" />
        <Stat label="Open tasks" value={open} color="#18c8ff" />
        <span className={`hq-conn hq-conn-${connection}`}>
          <i /> {connection === 'open' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Offline'}
        </span>
      </div>
      <div className="hq-actions">
        <TeamButton />
        <MoneyPill />
        <ChatButton />
        <CalendarButton />
        {walkMode ? (
          <button className="hq-btn walk on" onClick={() => useHQ.getState().setWalkMode(false)}>
            ■ Stop walking
          </button>
        ) : (
          <button className="hq-btn walk" onClick={() => useHQ.getState().setWalkMode(true)} title="Walk around with the arrow keys">
            🚶 Walk
          </button>
        )}
        {entered && !walkMode && (
          <button className="hq-btn" onClick={() => useHQ.getState().overview()}>
            ⤺ Building overview
          </button>
        )}
        {!entered && !walkMode && (
          <button className="hq-btn ghost hide-sm" onClick={() => useHQ.getState().overview()} title="Reset camera">
            ⌂ Overview
          </button>
        )}
        <button className={`hq-btn ghost hide-sm ${showLabels ? 'on' : ''}`} onClick={() => useHQ.getState().toggleLabels()}>
          Labels
        </button>
        <button className="hq-btn primary" onClick={onNewAgent}>
          + Agent
        </button>
      </div>
    </header>
  );
}

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="hq-stat">
      <b style={color ? { color } : undefined}>{value}</b>
      <span>{label}</span>
    </div>
  );
}

// --------------------------------------------------------------------------- directory

export function RoomDirectory() {
  const rooms = useHQ((s) => s.rooms);
  const agents = useHQ((s) => s.agents);
  const selected = useHQ((s) => s.selectedRoom);
  const counts = useMemo(() => {
    const m = new Map<number, { n: number; w: number }>();
    for (const a of Object.values(agents)) {
      if (!a.position) continue;
      const c = m.get(a.position.room_id) ?? { n: 0, w: 0 };
      c.n++;
      if (a.status === 'working') c.w++;
      m.set(a.position.room_id, c);
    }
    return m;
  }, [agents]);
  return (
    <nav className="hq-directory hq-panel">
      <h4>Rooms</h4>
      {rooms.map((r) => {
        const c = counts.get(r.id);
        return (
          <button
            key={r.id}
            className={`hq-dir-item ${selected === r.slug ? 'active' : ''}`}
            style={{ ['--room' as string]: r.color }}
            onClick={() => useHQ.getState().selectRoom(r.slug)}
            onDoubleClick={() => useHQ.getState().enterRoom(r.slug)}
            onMouseEnter={() => useHQ.getState().hoverRoom(r.slug)}
            onMouseLeave={() => useHQ.getState().hoverRoom(null)}
          >
            <i />
            <span>{r.name}</span>
            <em>{c ? `${c.w}/${c.n}` : '–'}</em>
          </button>
        );
      })}
      <p className="hq-hint">Click to select · double-click to enter · drag to rotate · right-drag to pan · scroll to zoom</p>
    </nav>
  );
}

// --------------------------------------------------------------------------- room panel

export function RoomPanel() {
  useNow();
  const slug = useHQ((s) => s.selectedRoom);
  const rooms = useHQ((s) => s.rooms);
  const agents = useHQ((s) => s.agents);
  const activities = useHQ((s) => s.activities);
  const events = useHQ((s) => s.events);
  const entered = useHQ((s) => s.enteredRoom);
  const walkMode = useHQ((s) => s.walkMode);
  const room = roomBySlug(rooms, slug);
  const { error, busy, run } = useAction();
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAgent, setTaskAgent] = useState<string>('');
  const [assign, setAssign] = useState('');

  if (!room) return null;

  const roomAgents = Object.values(agents).filter((a) => a.position?.room_id === room.id);
  const elsewhere = Object.values(agents).filter((a) => a.position?.room_id !== room.id);
  const acts = Object.values(activities).filter((a) => a.room_id === room.id);
  const open = acts.filter((a) => a.status === 'active' || a.status === 'queued').sort(byUpdated);
  const done = acts.filter((a) => a.status === 'completed' || a.status === 'failed').sort(byUpdated).slice(0, 4);
  const roomEvents = events.filter((e) => e.room_id === room.id).slice(-12).reverse();
  const recent = roomEvents.filter((e) => e.created_at && Date.now() - Date.parse(e.created_at) < 600_000).length;
  const score = activityScore({ agents: roomAgents.length, working: roomAgents.filter((a) => a.status === 'working').length, openTasks: open.length, recentEvents: recent });
  const isIn = entered === room.slug;
  const freeSeats = room.workstations.length - roomAgents.filter((a) => a.position?.workstation_id).length;

  const createTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    run(async () => {
      await hqApi.createActivity({ title: taskTitle.trim(), room_slug: room.slug, agent_id: taskAgent ? Number(taskAgent) : undefined, status: taskAgent ? 'active' : 'queued' });
      setTaskTitle('');
    });
  };

  return (
    <aside className="hq-room-panel hq-panel" style={{ ['--room' as string]: room.color, ['--accent' as string]: room.accent_color }}>
      <button className="hq-close" onClick={() => useHQ.getState().selectRoom(null)} aria-label="Close">
        ×
      </button>
      <div className="hq-room-head">
        <h2>{room.name}</h2>
        <p>{room.purpose}</p>
      </div>
      <div className="hq-row">
        {walkMode ? (
          <span className="hq-muted">{isIn ? 'You are in this room' : 'Walk through the door to enter'}</span>
        ) : isIn ? (
          <button className="hq-btn" onClick={() => useHQ.getState().overview()}>
            ⤺ Exit room
          </button>
        ) : (
          <button className="hq-btn primary room" onClick={() => useHQ.getState().enterRoom(room.slug)}>
            Enter room →
          </button>
        )}
        <span className="hq-muted">
          {room.workstations.length} workstations · {freeSeats} free
        </span>
      </div>

      {room.slug === 'calendar' && (
        <div className="hq-row">
          <button className="hq-btn primary" onClick={() => useHQ.getState().setCalendarOpen(true)}>📅 Open the 30-day calendar</button>
        </div>
      )}
      {room.slug === 'youtube-studio' && <YouTubeChannels />}
      {room.slug === 'memory-vault' && <MemoryVaultSection />}
      {room.slug === 'youtube-publisher' && <PublisherSection />}
      {room.slug.startsWith('tiktok-') && <TikTokAccounts />}

      <section>
        <h4>
          Room activity <span className="hq-muted">{Math.round(score * 100)}%</span>
        </h4>
        <div className="hq-meter">
          <i style={{ width: `${Math.max(3, score * 100)}%` }} />
        </div>
      </section>

      <section>
        <h4>
          Assigned agents <span className="hq-muted">{roomAgents.length}</span>
        </h4>
        {roomAgents.length === 0 && <p className="hq-empty">No agents assigned.</p>}
        <ul className="hq-list">
          {roomAgents.map((a) => (
            <li key={a.id} onClick={() => useHQ.getState().selectAgent(a.id)} className="clickable">
              <span className="hq-avatar" style={{ background: a.color }}>{a.name.slice(0, 1)}</span>
              <div>
                <b>{a.name}</b>
                <small>{a.status_message || a.role || '—'}</small>
              </div>
              <span className="hq-pill" style={{ color: STATUS_COLOR[a.status] }}>{a.status}</span>
            </li>
          ))}
        </ul>
        {elsewhere.length > 0 && (
          <div className="hq-row">
            <select value={assign} onChange={(e) => setAssign(e.target.value)}>
              <option value="">Move an agent here…</option>
              {elsewhere.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({roomById(rooms, a.position?.room_id)?.name ?? 'unplaced'})
                </option>
              ))}
            </select>
            <button className="hq-btn" disabled={!assign || busy} onClick={() => run(async () => { await hqApi.moveAgent(Number(assign), room.slug); setAssign(''); })}>
              Assign
            </button>
          </div>
        )}
      </section>

      <section>
        <h4>
          Active tasks <span className="hq-muted">{open.length}</span>
        </h4>
        {open.length === 0 && <p className="hq-empty">No active tasks.</p>}
        <ul className="hq-tasks">
          {open.map((t) => (
            <TaskItem key={t.id} task={t} agent={t.agent_id ? agents[t.agent_id] : undefined} />
          ))}
          {done.map((t) => (
            <TaskItem key={t.id} task={t} agent={t.agent_id ? agents[t.agent_id] : undefined} />
          ))}
        </ul>
        <form className="hq-form-inline" onSubmit={createTask}>
          <input placeholder="New task for this room…" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
          <select value={taskAgent} onChange={(e) => setTaskAgent(e.target.value)} title="Assign to">
            <option value="">Queue</option>
            {roomAgents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button className="hq-btn" disabled={busy || !taskTitle.trim()}>
            Add
          </button>
        </form>
      </section>

      <section>
        <h4>Recent events</h4>
        <EventList events={roomEvents} agents={agents} />
      </section>
      {error && <p className="hq-error">{error}</p>}
    </aside>
  );
}

const byUpdated = (a: HQActivity, b: HQActivity) => Date.parse(b.updated_at ?? '') - Date.parse(a.updated_at ?? '');

function TaskItem({ task, agent }: { task: HQActivity; agent?: HQAgent }) {
  const { run, busy } = useAction();
  const open = task.status === 'active' || task.status === 'queued';
  return (
    <li className={`hq-task s-${task.status}`}>
      <div className="hq-task-head">
        <b>{task.title}</b>
        <span className="hq-pill">{task.status}</span>
      </div>
      <small>
        {agent ? agent.name : 'Unassigned'} · {ago(task.updated_at)}
      </small>
      {open && (
        <>
          <div className="hq-meter thin">
            <i style={{ width: `${task.progress}%` }} />
          </div>
          <div className="hq-task-actions">
            {task.status === 'queued' && agent && (
              <button disabled={busy} onClick={() => run(() => hqApi.updateActivity(task.id, { status: 'active' }))}>Start</button>
            )}
            <button disabled={busy} onClick={() => run(() => hqApi.updateActivity(task.id, { status: 'completed' }))}>Complete</button>
            <button disabled={busy} onClick={() => run(() => hqApi.updateActivity(task.id, { status: 'failed' }))}>Fail</button>
          </div>
        </>
      )}
    </li>
  );
}

function EventList({ events, agents }: { events: HQEvent[]; agents: Record<number, HQAgent> }) {
  if (!events.length) return <p className="hq-empty">Nothing has happened here yet.</p>;
  return (
    <ul className="hq-events">
      {events.map((e) => (
        <li key={e.id}>
          <i style={{ background: e.agent_id ? agents[e.agent_id]?.color ?? '#888' : '#888' }} />
          <span>{e.message}</span>
          <time>{ago(e.created_at)}</time>
        </li>
      ))}
    </ul>
  );
}

// --------------------------------------------------------------------------- agent panel

export function AgentPanel() {
  useNow();
  const id = useHQ((s) => s.selectedAgent);
  const agent = useHQ((s) => (id != null ? s.agents[id] : undefined));
  const rooms = useHQ((s) => s.rooms);
  const activities = useHQ((s) => s.activities);
  const { error, busy, run } = useAction();
  if (!agent) return null;
  const room = roomById(rooms, agent.position?.room_id);
  const ws = room?.workstations.find((w) => w.id === agent.position?.workstation_id);
  const current = Object.values(activities).filter((a) => a.agent_id === agent.id && (a.status === 'active' || a.status === 'queued'));

  return (
    <aside className="hq-agent-panel hq-panel" style={{ ['--agent' as string]: agent.color }}>
      <button className="hq-close" onClick={() => useHQ.getState().selectAgent(null)} aria-label="Close">
        ×
      </button>
      <div className="hq-agent-head">
        <span className="hq-avatar lg" style={{ background: agent.color }}>{agent.name.slice(0, 1)}</span>
        <div>
          <h3>{agent.name}</h3>
          <small>{agent.role || 'Agent'}</small>
        </div>
        <span className="hq-pill" style={{ color: STATUS_COLOR[agent.status] }}>{agent.status}</span>
      </div>
      <dl>
        <dt>Location</dt>
        <dd style={{ color: room?.color }}>{room?.name ?? '—'}{ws ? ` · ${ws.label}` : room ? ' · standing' : ''}</dd>
        <dt>Doing</dt>
        <dd>{agent.status_message || (current[0]?.title ?? 'Nothing right now')}</dd>
        <dt>Open tasks</dt>
        <dd>{current.length}</dd>
        <dt>Last seen</dt>
        <dd>{ago(agent.last_seen_at) || 'never'}</dd>
      </dl>
      <label className="hq-field">
        Move to room
        <select value={room?.slug ?? ''} disabled={busy} onChange={(e) => run(() => hqApi.moveAgent(agent.id, e.target.value))}>
          {rooms.map((r) => (
            <option key={r.id} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <div className="hq-row">
        {agent.status === 'offline' ? (
          <button className="hq-btn" disabled={busy} onClick={() => run(() => hqApi.updateAgent(agent.id, { status: 'idle' }))}>Bring online</button>
        ) : (
          <button className="hq-btn" disabled={busy} onClick={() => run(() => hqApi.updateAgent(agent.id, { status: 'offline' }))}>Set offline</button>
        )}
        <button className="hq-btn danger" disabled={busy} onClick={() => confirm(`Remove ${agent.name} from the HQ?`) && run(() => hqApi.deleteAgent(agent.id))}>
          Remove
        </button>
      </div>
      {error && <p className="hq-error">{error}</p>}
    </aside>
  );
}

// --------------------------------------------------------------------------- new agent

export function NewAgentDialog({ onClose }: { onClose: () => void }) {
  const rooms = useHQ((s) => s.rooms);
  const selected = useHQ((s) => s.selectedRoom);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [room, setRoom] = useState(selected ?? 'open-office');
  const { error, busy, run } = useAction();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const a = await hqApi.createAgent({ name: name.trim(), role: role.trim(), room_slug: room });
      useHQ.getState().selectAgent(a.id);
      onClose();
    });
  };
  return (
    <div className="hq-modal" onClick={onClose}>
      <form className="hq-panel hq-dialog" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>Register agent</h3>
        <label className="hq-field">
          Name
          <input autoFocus required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </label>
        <label className="hq-field">
          Role
          <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Research analyst" maxLength={120} />
        </label>
        <label className="hq-field">
          Starting room
          <select value={room} onChange={(e) => setRoom(e.target.value)}>
            {rooms.map((r: HQRoom) => (
              <option key={r.id} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="hq-error">{error}</p>}
        <div className="hq-row end">
          <button type="button" className="hq-btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="hq-btn primary" disabled={busy || !name.trim()}>
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

// --------------------------------------------------------------------------- global feed

export function EventTicker() {
  useNow();
  const events = useHQ((s) => s.events);
  const agents = useHQ((s) => s.agents);
  const rooms = useHQ((s) => s.rooms);
  const last = events.slice(-5).reverse();
  if (!last.length) return null;
  return (
    <div className="hq-ticker">
      {last.map((e) => {
        const r = roomById(rooms, e.room_id);
        return (
          <div key={e.id} className="hq-tick">
            <i style={{ background: e.agent_id ? agents[e.agent_id]?.color ?? r?.color : r?.color ?? '#888' }} />
            {r && <b style={{ color: r.color }}>{r.name}</b>}
            <span>{e.message}</span>
            <time>{ago(e.created_at)}</time>
          </div>
        );
      })}
    </div>
  );
}

// --------------------------------------------------------------------------- walk controls hint

export function WalkHint() {
  const walkMode = useHQ((s) => s.walkMode);
  const playerRoom = useHQ((s) => s.playerRoom);
  const selectedRoom = useHQ((s) => s.selectedRoom);
  const rooms = useHQ((s) => s.rooms);
  const isTouch = useIsTouch();
  if (!walkMode) return null;
  const room = roomBySlug(rooms, playerRoom);
  return (
    <div className={`hq-walk-hint hq-panel ${isTouch ? 'touch' : ''}`}>
      {!isTouch && (
        <div className="keys">
          <kbd>↑</kbd>
          <div>
            <kbd>←</kbd>
            <kbd>↓</kbd>
            <kbd>→</kbd>
          </div>
        </div>
      )}
      <div className="txt">
        <b style={room ? { color: room.color } : undefined}>{room ? room.name : 'Corridor'}</b>
        <small>
          {isTouch
            ? 'Joystick to walk · push fully to run · drag the view to turn'
            : 'Arrows / WASD to walk · Shift to run · drag to rotate · Esc to stop'}
        </small>
      </div>
      {room && selectedRoom !== room.slug && (
        <button className="hq-btn info" onClick={() => useHQ.getState().selectRoom(room.slug)} title="Room info">
          ⓘ
        </button>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------- youtube channels

function YouTubeChannels() {
  const yt = useHQ((s) => s.youtube);
  const priv = useHQ((s) => s.youtubePrivate);
  const unlocked = useHQ((s) => s.admin.unlocked);
  const { channels, api_key_configured, api_key_problem } = yt;
  const { error, busy, run } = useAction();
  const [value, setValue] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    run(async () => {
      await hqApi.addChannel(value.trim());
      setValue('');
    });
  };
  const canRefresh = api_key_configured || (yt.connected_accounts ?? 0) > 0;
  return (
    <section>
      <h4>
        Your channels <span className="hq-muted">{channels.length}</span>
      </h4>
      {channels.length === 0 && <p className="hq-empty">Add a channel and it appears on the studio wall.</p>}
      <ul className="hq-yt-list">
        {channels.map((c) => {
          const p = unlocked ? priv?.stats[String(c.id)] : undefined;
          return (
            <li key={c.id} className={p ? 'has-private' : ''}>
              <div className="row">
                {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" referrerPolicy="no-referrer" /> : <span className="ph">{c.title.replace('@', '').slice(0, 1).toUpperCase()}</span>}
                <div>
                  <a href={c.url} target="_blank" rel="noreferrer">
                    {c.title} {c.connected && <span className="hq-yt-linked" title="Connected account">●</span>}
                  </a>
                  <small>
                    {c.subscriber_count != null ? `${fmtCount(c.subscriber_count)} subscribers · ${fmtCount(c.video_count)} videos` : c.sync_error || c.handle}
                  </small>
                </div>
                <button title="Remove from wall" disabled={busy} onClick={() => run(() => hqApi.removeChannel(c.id))}>×</button>
              </div>
              {p && <PrivateStatsGrid p={p} />}
            </li>
          );
        })}
      </ul>
      <form className="hq-form-inline" onSubmit={add}>
        <input placeholder="Channel link or @handle" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="hq-btn" disabled={busy || !value.trim()}>Add</button>
        {channels.length > 0 && canRefresh && (
          <button type="button" className="hq-btn ghost" disabled={busy} title="Refresh stats" onClick={() => run(() => hqApi.refreshChannels())}>↻</button>
        )}
      </form>
      {api_key_problem && <p className="hq-yt-hint">{api_key_problem}</p>}
      <OwnerBox />
      {error && <p className="hq-error">{error}</p>}
    </section>
  );
}

export function fmtDuration(seconds: number | null | undefined) {
  if (seconds == null) return '—';
  const m = Math.floor(seconds / 60), s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtMoney(v: number | null | undefined) {
  return v == null ? 'n/a' : `R${v.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function PrivateStatsGrid({ p }: { p: import('../types').HQYouTubePrivateStats }) {
  const net = p.subscribers_gained != null && p.subscribers_lost != null ? p.subscribers_gained - p.subscribers_lost : null;
  return (
    <div className="hq-yt-private">
      <div className="hdr">🔒 Last {p.period_days} days</div>
      <div className="grid">
        <div><b>{fmtCount(p.views)}</b><span>views</span></div>
        <div><b>{p.watch_minutes != null ? fmtCount(Math.round(p.watch_minutes / 60)) : '—'}</b><span>watch hours</span></div>
        <div><b>{fmtDuration(p.avg_view_duration_s)}</b><span>avg view</span></div>
        <div><b>{net == null ? '—' : `${net >= 0 ? '+' : ''}${fmtCount(net)}`}</b><span>subscribers</span></div>
        <div><b>{fmtMoney(p.revenue)}</b><span>revenue</span></div>
      </div>
      {p.top_videos.length > 0 && (
        <ol className="top">
          {p.top_videos.slice(0, 3).map((v) => (
            <li key={v.id}>
              <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer">{v.title || v.id}</a>
              <em>{fmtCount(v.views)} views</em>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Unlock with the HQ password, then connect / disconnect YouTube accounts. */
function OwnerBox() {
  const yt = useHQ((s) => s.youtube);
  const adminState = useHQ((s) => s.admin);
  const priv = useHQ((s) => s.youtubePrivate);
  const { error, busy, run } = useAction();
  const [pw, setPw] = useState('');
  const configured = adminState.configured || yt.admin_configured;

  if (!configured) {
    return <p className="hq-yt-hint">Private stats (watch time, revenue): set HQ_ADMIN_PASSWORD on the server to enable the owner lock.</p>;
  }
  if (!adminState.unlocked) {
    return (
      <form
        className="hq-owner"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = await hqApi.adminLogin(pw);
            setPw('');
            useHQ.getState().setAdmin({ configured: r.configured, unlocked: r.admin });
          });
        }}
      >
        <span>🔒 Private stats</span>
        <input type="password" placeholder="HQ password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        <button className="hq-btn" disabled={busy || !pw}>Unlock</button>
        {error && <p className="hq-error">{error}</p>}
      </form>
    );
  }
  return (
    <div className="hq-owner unlocked">
      <div className="hq-row">
        <span>🔓 Owner</span>
        {yt.oauth_configured ? (
          <a className="hq-btn primary yt" href={hqApi.connectYouTubeUrl()}>Connect YouTube account</a>
        ) : (
          <span className="hq-muted">Set GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET to connect YouTube</span>
        )}
        <button
          className="hq-btn ghost"
          disabled={busy}
          onClick={() => run(async () => {
            const r = await hqApi.adminLogout();
            useHQ.getState().setAdmin({ configured: r.configured, unlocked: false });
          })}
        >
          Lock
        </button>
      </div>
      {priv?.accounts.map((a) => (
        <div key={a.id} className="hq-yt-account">
          <span>● {a.label || 'YouTube account'}</span>
          {a.last_error && <small className="hq-error">{a.last_error}</small>}
          <button
            className="hq-btn ghost"
            disabled={busy}
            onClick={() => confirm(`Disconnect ${a.label}? Its private stats will be removed.`) &&
              run(async () => useHQ.getState().setYouTubePrivate(await hqApi.disconnectYouTube(a.id)))}
          >
            Disconnect
          </button>
        </div>
      ))}
      {error && <p className="hq-error">{error}</p>}
    </div>
  );
}

// --------------------------------------------------------------------------- memory vault

const MEM_ICON: Record<string, string> = { meeting: '🗣', task: '✅', team: '👥', note: '📝', manual: '⭐' };

function TikTokAccounts() {
  const { accounts, configured } = useHQ((s) => s.tiktok);
  const ytChannels = useHQ((s) => s.youtube.channels);
  const unlocked = useHQ((s) => s.admin.unlocked);
  const { error, busy, run } = useAction();
  const [value, setValue] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    run(async () => {
      await hqApi.addTikTok(value.trim());
      setValue('');
    });
  };
  return (
    <section>
      <h4>
        TikTok accounts <span className="hq-muted">{accounts.length}</span>
      </h4>
      {accounts.length === 0 && <p className="hq-empty">Link your accounts and they appear on the TikTok Posting wall.</p>}
      <ul className="hq-yt-list">
        {accounts.map((a) => (
          <li key={a.id}>
            <div className="row">
              {a.avatar_url ? <img src={a.avatar_url} alt="" referrerPolicy="no-referrer" /> : <span className="ph">{a.handle.replace('@', '').slice(0, 1).toUpperCase()}</span>}
              <div>
                <a href={a.url} target="_blank" rel="noreferrer">
                  {a.display_name} {a.connected && <span className="hq-yt-linked" title="Connected account">●</span>}
                </a>
                <small>
                  {a.followers != null ? `${fmtCount(a.followers)} followers · ${fmtCount(a.likes)} likes · ${fmtCount(a.videos)} videos` : a.sync_error || `${a.handle} · not connected yet`}
                </small>
              </div>
              {unlocked && <button title="Remove" disabled={busy} onClick={() => confirm(`Remove ${a.handle}?`) && run(() => hqApi.removeTikTok(a.id))}>×</button>}
            </div>
            {unlocked && a.connected && (
              <label className="hq-tt-link">
                Shorts from
                <select value={a.youtube_channel_id ?? ''} disabled={busy}
                  onChange={(e) => run(() => hqApi.linkTikTok(a.id, e.target.value ? Number(e.target.value) : null))}>
                  <option value="">not linked</option>
                  {ytChannels.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                {a.youtube_channel_id != null && !a.can_upload && <small className="hq-error">Reconnect this account to allow uploads</small>}
              </label>
            )}
          </li>
        ))}
      </ul>
      {!unlocked ? (
        <UnlockForm label="Owner only: link TikTok accounts" />
      ) : (
        <>
          {configured ? (
            <>
              <a className="hq-btn primary" href={hqApi.connectTikTokUrl()}>Connect TikTok account</a>
              <p className="hq-yt-hint">Sign in once per account. For the next one, switch accounts on TikTok's sign-in page first.</p>
            </>
          ) : (
            <p className="hq-yt-hint">Add TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET on the server to connect accounts and load live stats. Until then, add them by @handle:</p>
          )}
          <form className="hq-form-inline" onSubmit={add}>
            <input placeholder="@handle or tiktok.com/@name" value={value} onChange={(e) => setValue(e.target.value)} />
            <button className="hq-btn" disabled={busy || !value.trim()}>Add</button>
            {accounts.some((a) => a.connected) && (
              <button type="button" className="hq-btn ghost" disabled={busy} title="Refresh stats" onClick={() => run(() => hqApi.refreshTikTok())}>↻</button>
            )}
          </form>
        </>
      )}
      {error && <p className="hq-error">{error}</p>}
    </section>
  );
}

function TeamButton() {
  const open = useHQ((s) => s.teamOpen);
  return (
    <button className={`hq-btn team ${open ? 'on' : ''}`} onClick={() => useHQ.getState().setTeamOpen(!open)} title="All agents">
      👥 Team
    </button>
  );
}

function CalendarButton() {
  const open = useHQ((s) => s.calendarOpen);
  return (
    <button className={`hq-btn calendar ${open ? 'on' : ''}`} onClick={() => useHQ.getState().setCalendarOpen(!open)} title="30-day calendar of everything going on">
      📅 Calendar
    </button>
  );
}

function ChatButton() {
  const { open, unread } = useHQ((s) => s.chat);
  return (
    <button className={`hq-btn chat ${open ? 'on' : ''}`} onClick={() => useHQ.getState().setChatOpen(!open)} title="Chat with Cody, our CEO">
      💬 Chat{unread > 0 && <i className="hq-badge">{unread}</i>}
    </button>
  );
}

export function UnlockForm({ label }: { label: string }) {
  const { error, busy, run } = useAction();
  const [pw, setPw] = useState('');
  return (
    <form
      className="hq-owner"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await hqApi.adminLogin(pw);
          setPw('');
          useHQ.getState().setAdmin({ configured: r.configured, unlocked: r.admin });
        });
      }}
    >
      <span>🔒 {label}</span>
      <input type="password" placeholder="HQ password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
      <button className="hq-btn" disabled={busy || !pw}>Unlock</button>
      {error && <p className="hq-error">{error}</p>}
    </form>
  );
}

function MemoryVaultSection() {
  const mem = useHQ((s) => s.memory);
  const agents = useHQ((s) => s.agents);
  const { error, busy, run } = useAction();
  const [text, setText] = useState('');
  const [tags, setTags] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const status = mem.status;
  const keeper = Object.values(agents).find((a) => a.name === 'Memory Keeper');
  const refresh = () => useHQ.getState().refreshMemory();

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    run(async () => {
      await hqApi.addMemory({ content: text.trim(), tags: tags.split(',').map((t) => t.trim()).filter(Boolean) });
      setText('');
      setTags('');
      refresh();
    });
  };

  return (
    <section className="hq-memory">
      <h4>
        Memories <span className="hq-muted">{status?.count ?? '…'}</span>
      </h4>
      <p className="hq-muted">
        {keeper ? `${keeper.name} saves meetings, decisions, finished tasks and team changes automatically.` : 'Add a "Memory Keeper" agent to sign the memories it saves.'}
      </p>
      {status && !status.private && (
        <p className="hq-yt-hint">Anyone with the link can read the vault. Set HQ_ADMIN_PASSWORD in Render to make it private.</p>
      )}
      {status && !status.can_read ? (
        <UnlockForm label="Private vault" />
      ) : (
        <>
          <form className="hq-mem-add" onSubmit={add}>
            <textarea placeholder="Remember something…" value={text} onChange={(e) => setText(e.target.value)} rows={2} />
            <div className="hq-row">
              <input placeholder="tags, comma separated" value={tags} onChange={(e) => setTags(e.target.value)} />
              <button className="hq-btn primary" disabled={busy || !text.trim()}>Remember</button>
            </div>
          </form>
          <input
            className="hq-mem-search"
            placeholder="🔎 Search memories"
            value={mem.query}
            onChange={(e) => useHQ.getState().setMemory({ query: e.target.value })}
          />
          {mem.items.length === 0 && <p className="hq-empty">{mem.query ? 'No memories match.' : 'Nothing remembered yet.'}</p>}
          <ul className="hq-mem-list">
            {mem.items.map((m) => (
              <li key={m.id} className={m.pinned ? 'pinned' : ''}>
                <div className="hq-mem-head" onClick={() => setOpen(open === m.id ? null : m.id)}>
                  <i>{MEM_ICON[m.kind] ?? '•'}</i>
                  <b>{m.title}</b>
                  <time>{ago(m.created_at)}</time>
                </div>
                {open === m.id && (
                  <div className="hq-mem-body">
                    {m.content !== m.title && <p>{m.content}</p>}
                    <div className="hq-mem-meta">
                      {m.tags.map((t) => <span key={t} className="hq-pill">{t}</span>)}
                      <button disabled={busy} onClick={() => run(async () => { await hqApi.updateMemory(m.id, { pinned: !m.pinned }); refresh(); })}>
                        {m.pinned ? 'Unpin' : '📌 Pin'}
                      </button>
                      <button disabled={busy} onClick={() => confirm('Forget this memory?') && run(async () => { await hqApi.deleteMemory(m.id); refresh(); })}>
                        Forget
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {error && <p className="hq-error">{error}</p>}
    </section>
  );
}

// --------------------------------------------------------------------------- publisher: content queue

function PublisherSection() {
  const unlocked = useHQ((s) => s.admin.unlocked);
  const configured = useHQ((s) => s.admin.configured || !!s.youtube.admin_configured);
  return (
    <section>
      <h4>Content queue & scheduler</h4>
      {!configured ? (
        <p className="hq-yt-hint">Set HQ_ADMIN_PASSWORD to use the content queue.</p>
      ) : !unlocked ? (
        <UnlockForm label="Owner only" />
      ) : (
        <ContentQueue />
      )}
    </section>
  );
}
