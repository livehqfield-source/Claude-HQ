import { useEffect, useState } from 'react';
import { Scene } from './scene/Scene';
import { useHQ } from './store';
import { ChatPanel } from './ui/Chat';
import { MonthCalendar } from './ui/MonthCalendar';
import { MoneyPanel } from './ui/Money';
import { TeamPanel } from './ui/Team';
import { AgentPanel, EventTicker, NewAgentDialog, RoomDirectory, RoomPanel, TopBar, WalkHint } from './ui/panels';
import { Joystick } from './ui/Joystick';
import { useHQSocket } from './useHQSocket';
import { useMemories } from './useMemories';
import { useOwner } from './useOwner';
import './hq3d.css';

/**
 * Live HQ 3D headquarters. Self-contained: renders into its parent (fills it), talks to
 * the backend at /api/hq (override with VITE_HQ_API / VITE_HQ_WS).
 */
export function LiveHQ3D() {
  useHQSocket();
  useOwner();
  useMemories();
  const notice = useHQ((s) => s.notice);
  const loaded = useHQ((s) => s.loaded);
  const connection = useHQ((s) => s.connection);
  const agentCount = useHQ((s) => Object.keys(s.agents).length);
  const [newAgent, setNewAgent] = useState(false);

  // Keyboard: Esc backs out (agent -> room selection -> overview)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const s = useHQ.getState();
      if (s.selectedAgent != null) s.selectAgent(null);
      else if (s.walkMode) s.setWalkMode(false);
      else if (s.enteredRoom) s.overview();
      else s.selectRoom(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="hq-root">
      <Scene />
      <TopBar onNewAgent={() => setNewAgent(true)} />
      {loaded && <RoomDirectory />}
      <RoomPanel />
      <AgentPanel />
      <EventTicker />
      <WalkHint />
      <ChatPanel />
      <TeamPanel />
      <MonthCalendar />
      <MoneyPanel />
      {notice && (
        <div className={`hq-notice ${notice.kind}`} onClick={() => useHQ.getState().setNotice(null)}>
          {notice.text} <span>×</span>
        </div>
      )}
      <Joystick />
      {loaded && agentCount === 0 && (
        <div className="hq-onboard hq-panel">
          <b>The HQ is empty.</b> Agents appear here when they register with the backend
          (<code>POST /api/hq/agents</code>) or when you add one with <em>+ Agent</em>.
        </div>
      )}
      {!loaded && (
        <div className="hq-loading">
          <div className="hq-spinner" />
          <p>{connection === 'closed' ? 'Backend unreachable. Retrying…' : 'Connecting to HQ…'}</p>
        </div>
      )}
      {newAgent && <NewAgentDialog onClose={() => setNewAgent(false)} />}
    </div>
  );
}
