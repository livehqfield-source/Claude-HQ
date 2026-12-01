import { useEffect, useRef, useState, type FormEvent } from 'react';
import { hqApi } from '../api';
import { useHQ } from '../store';
import type { HQChatMessage } from '../types';
import { UnlockForm } from './panels';

const CHECK_INS = '08:00, 12:00, 15:00 and 17:00';

function when(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return d.toLocaleString(undefined, today ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Private chat with Cody (CEO). Cody answers and files meeting reports at his check-ins. */
export function ChatPanel() {
  const { open, version } = useHQ((s) => s.chat);
  const unlocked = useHQ((s) => s.admin.unlocked);
  const [msgs, setMsgs] = useState<HQChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !unlocked) return;
    hqApi.chat().then(setMsgs).catch((e) => setError(String(e.message || e)));
  }, [open, unlocked, version]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [msgs, open]);

  if (!open) return null;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const m = await hqApi.sendChat(text.trim());
      setMsgs((x) => [...x, m]);
      setText('');
    } catch (err) {
      setError(String((err as Error).message || err));
    } finally {
      setBusy(false);
    }
  };
  const waiting = msgs.filter((m) => m.author === 'owner' && !m.handled).length;

  return (
    <div className="hq-chat hq-panel">
      <div className="hq-chat-head">
        <div className="hq-chat-avatar">C</div>
        <div>
          <b>Cody</b>
          <span>CEO · replies at check-ins {CHECK_INS}</span>
        </div>
        <button className="hq-close" onClick={() => useHQ.getState().setChatOpen(false)}>×</button>
      </div>
      {!unlocked ? (
        <div className="hq-chat-lock"><UnlockForm label="Your private chat with Cody" /></div>
      ) : (
        <>
          <div className="hq-chat-list" ref={list}>
            {msgs.length === 0 && <p className="hq-empty">Tell Cody what you want done. He reads everything at his next check-in and reports back here.</p>}
            {msgs.map((m) => (
              <div key={m.id} className={`hq-msg ${m.author} ${m.kind}`}>
                {m.kind === 'report' && <div className="tag">📋 Report</div>}
                <div className="txt">{m.text}</div>
                <div className="meta">{when(m.created_at)}{m.author === 'owner' && (m.handled ? ' · ✓ Cody read' : ' · waiting for Cody')}</div>
              </div>
            ))}
          </div>
          {waiting > 0 && <div className="hq-chat-wait">Cody will pick up {waiting === 1 ? 'your message' : `${waiting} messages`} at his next check-in.</div>}
          <form className="hq-chat-form" onSubmit={send}>
            <textarea rows={2} placeholder="Message Cody…" value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
            <button className="hq-btn primary" disabled={busy || !text.trim()}>Send</button>
          </form>
          {error && <p className="hq-error">{error}</p>}
        </>
      )}
    </div>
  );
}
