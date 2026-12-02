import { create } from 'zustand';
import type { HQActivity, HQAgent, HQEvent, HQMemory, HQMemoryStatus, HQMessage, HQRoom, HQTikTokState, HQYouTubePrivate, HQYouTubeState } from './types';

export type ConnectionState = 'connecting' | 'open' | 'closed';

interface HQState {
  connection: ConnectionState;
  loaded: boolean;
  rooms: HQRoom[];
  agents: Record<number, HQAgent>;
  activities: Record<number, HQActivity>;
  events: HQEvent[];
  youtube: HQYouTubeState;
  tiktok: HQTikTokState;
  chat: { open: boolean; version: number; unread: number };
  setChatOpen: (open: boolean) => void;
  teamOpen: boolean;
  calendarOpen: boolean;
  moneyOpen: boolean;
  setMoneyOpen: (open: boolean) => void;
  setCalendarOpen: (open: boolean) => void;
  setTeamOpen: (open: boolean) => void;
  /** owner unlock state (HQ_ADMIN_PASSWORD) and the private YouTube data it reveals */
  admin: { configured: boolean; unlocked: boolean };
  youtubePrivate: HQYouTubePrivate | null;
  notice: { kind: 'ok' | 'error'; text: string } | null;
  memory: { status: HQMemoryStatus | null; items: HQMemory[]; query: string; version: number };

  hoveredRoom: string | null;
  selectedRoom: string | null;
  enteredRoom: string | null;
  selectedAgent: number | null;
  showLabels: boolean;
  /** Walk mode: the user steers their own avatar with the keyboard. */
  walkMode: boolean;
  playerRoom: string | null;
  /** Incremented whenever the camera should fly somewhere (overview / room). */
  cameraNonce: number;

  setConnection: (c: ConnectionState) => void;
  apply: (m: HQMessage) => void;
  hoverRoom: (slug: string | null) => void;
  selectRoom: (slug: string | null) => void;
  enterRoom: (slug: string) => void;
  overview: () => void;
  selectAgent: (id: number | null) => void;
  toggleLabels: () => void;
  setWalkMode: (on: boolean) => void;
  setAdmin: (a: { configured: boolean; unlocked: boolean }) => void;
  setYouTubePrivate: (p: HQYouTubePrivate | null) => void;
  setNotice: (n: { kind: 'ok' | 'error'; text: string } | null) => void;
  setMemory: (m: Partial<HQState['memory']>) => void;
  refreshMemory: () => void;
  /** openPanel=false keeps the room panel closed (compact/phone walk UI). */
  setPlayerRoom: (slug: string | null, openPanel?: boolean) => void;
}

const MAX_EVENTS = 300;

export const useHQ = create<HQState>((set) => ({
  connection: 'connecting',
  loaded: false,
  rooms: [],
  agents: {},
  activities: {},
  events: [],
  youtube: { api_key_configured: false, channels: [] },
  tiktok: { configured: false, accounts: [] },
  chat: { open: false, version: 0, unread: 0 },
  setChatOpen: (open) => set((s) => ({ chat: { ...s.chat, open, unread: open ? 0 : s.chat.unread }, ...(open ? { teamOpen: false } : {}) })),
  teamOpen: false,
  calendarOpen: false,
  moneyOpen: false,
  setMoneyOpen: (moneyOpen) => set({ moneyOpen }),
  setCalendarOpen: (calendarOpen) => set({ calendarOpen }),
  setTeamOpen: (teamOpen) => set((s) => ({ teamOpen, ...(teamOpen ? { chat: { ...s.chat, open: false } } : {}) })),
  admin: { configured: false, unlocked: false },
  youtubePrivate: null,
  notice: null,
  memory: { status: null, items: [], query: '', version: 0 },
  hoveredRoom: null,
  selectedRoom: null,
  enteredRoom: null,
  selectedAgent: null,
  showLabels: true,
  walkMode: false,
  playerRoom: null,
  cameraNonce: 0,

  setConnection: (connection) => set({ connection }),

  apply: (m) =>
    set((s) => {
      switch (m.type) {
        case 'snapshot': {
          const d = m.data;
          return {
            loaded: true,
            rooms: [...d.rooms].sort((a, b) => a.sort_order - b.sort_order),
            agents: Object.fromEntries(d.agents.map((a) => [a.id, a])),
            activities: Object.fromEntries(d.activities.map((a) => [a.id, a])),
            events: d.events.slice(-MAX_EVENTS),
            ...(d.youtube ? { youtube: d.youtube } : {}),
            ...(d.tiktok ? { tiktok: d.tiktok } : {}),
          };
        }
        case 'agent.upsert':
          return { agents: { ...s.agents, [m.agent.id]: m.agent } };
        case 'agent.delete': {
          const agents = { ...s.agents };
          delete agents[m.agent_id];
          return { agents, selectedAgent: s.selectedAgent === m.agent_id ? null : s.selectedAgent };
        }
        case 'activity.upsert':
          return { activities: { ...s.activities, [m.activity.id]: m.activity } };
        case 'event.new':
          if (s.events.some((e) => e.id === m.event.id)) return {};
          return { events: [...s.events, m.event].slice(-MAX_EVENTS) };
        case 'youtube.state':
          return { youtube: m.youtube };
        case 'tiktok.state':
          return { tiktok: m.tiktok };
        case 'chat.ping':
          return { chat: { ...s.chat, version: s.chat.version + 1, unread: !s.chat.open && m.author === 'cody' ? s.chat.unread + 1 : s.chat.unread } };
        default:
          return {};
      }
    }),

  hoverRoom: (hoveredRoom) => set({ hoveredRoom }),
  selectRoom: (selectedRoom) => set({ selectedRoom }),
  enterRoom: (slug) =>
    set((s) => (s.walkMode ? { selectedRoom: slug } : { selectedRoom: slug, enteredRoom: slug, cameraNonce: s.cameraNonce + 1 })),
  overview: () => set((s) => ({ enteredRoom: null, cameraNonce: s.cameraNonce + 1 })),
  selectAgent: (selectedAgent) => set({ selectedAgent }),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  setAdmin: (admin) => set(admin.unlocked ? { admin } : { admin, youtubePrivate: null }),
  setYouTubePrivate: (youtubePrivate) => set({ youtubePrivate }),
  setNotice: (notice) => set({ notice }),
  setMemory: (m) => set((s) => ({ memory: { ...s.memory, ...m } })),
  refreshMemory: () => set((s) => ({ memory: { ...s.memory, version: s.memory.version + 1 } })),
  setWalkMode: (on) =>
    set((s) =>
      on
        ? { walkMode: true, selectedAgent: null }
        : { walkMode: false, playerRoom: null, enteredRoom: null, cameraNonce: s.cameraNonce + 1 },
    ),
  // Walking into a room "enters" it (walls cut away, panel opens) without a camera flight.
  setPlayerRoom: (slug, openPanel = true) =>
    set((s) => ({
      playerRoom: slug,
      enteredRoom: slug,
      selectedRoom: openPanel ? slug ?? s.selectedRoom : slug === null ? null : s.selectedRoom === slug ? slug : null,
    })),
}));

// ---- derived helpers (pure, usable inside selectors / components)

export const roomById = (rooms: HQRoom[], id: number | null | undefined) =>
  id == null ? undefined : rooms.find((r) => r.id === id);

export const roomBySlug = (rooms: HQRoom[], slug: string | null | undefined) =>
  slug == null ? undefined : rooms.find((r) => r.slug === slug);

export function activityScore(opts: { agents: number; working: number; openTasks: number; recentEvents: number }) {
  // 0..1 "how busy is this room right now"
  const v = opts.working * 0.35 + opts.openTasks * 0.15 + opts.agents * 0.05 + opts.recentEvents * 0.03;
  return Math.min(1, v);
}
