import type { ActivityStatus, AgentStatus, HQActivity, HQAgent, HQContent, HQExperiment, HQMemory, HQMemoryStatus, HQPostingPlan, HQSnapshot, HQYouTubePrivate, HQYouTubeState, HQTikTokState, HQChatMessage } from './types';

const BASE = (import.meta.env.VITE_HQ_API as string | undefined) ?? '/api/hq';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export interface HQMoneySummary {
  goal_zar: number; start: string; deadline: string; total_zar: number; remaining_zar: number; progress: number;
  today_zar: number; month_zar: number; last_7_days_zar: number; days_left: number; needed_per_day_zar: number;
  by_department: Record<string, number>; entries: number;
}
export interface HQMoneyEntry { id: number; day: string; department: string; amount_zar: number; source: string; note: string }

export const hqApi = {
  moneySummary: () => req<HQMoneySummary>('/money/summary'),
  moneyEntries: () => req<HQMoneyEntry[]>('/money'),
  snapshot: () => req<HQSnapshot>('/snapshot'),
  createAgent: (body: { name: string; role?: string; color?: string; room_slug?: string }) =>
    req<HQAgent>('/agents', json('POST', body)),
  updateAgent: (id: number, body: Partial<{ name: string; role: string; color: string; status: AgentStatus; status_message: string }>) =>
    req<HQAgent>(`/agents/${id}`, json('PATCH', body)),
  moveAgent: (id: number, room_slug: string, workstation_id?: number) =>
    req<HQAgent>(`/agents/${id}/move`, json('POST', { room_slug, workstation_id })),
  deleteAgent: (id: number) => req<void>(`/agents/${id}`, { method: 'DELETE' }),
  createActivity: (body: { title: string; detail?: string; agent_id?: number; room_slug?: string; status?: ActivityStatus }) =>
    req<HQActivity>('/activities', json('POST', body)),
  updateActivity: (id: number, body: Partial<{ title: string; detail: string; status: ActivityStatus; progress: number; agent_id: number }>) =>
    req<HQActivity>(`/activities/${id}`, json('PATCH', body)),
  addChannel: (channel: string) => req<HQYouTubeState>('/youtube/channels', json('POST', { channel })),
  removeChannel: (id: number) => req<HQYouTubeState>(`/youtube/channels/${id}`, { method: 'DELETE' }),
  refreshChannels: () => req<HQYouTubeState>('/youtube/refresh', { method: 'POST' }),
  // owner unlock + private YouTube data
  adminMe: () => req<{ configured: boolean; admin: boolean }>('/admin/me'),
  adminLogin: (password: string) => req<{ configured: boolean; admin: boolean }>('/admin/login', json('POST', { password })),
  adminLogout: () => req<{ configured: boolean; admin: boolean }>('/admin/logout', { method: 'POST' }),
  youtubePrivate: () => req<HQYouTubePrivate>('/youtube/private'),
  disconnectYouTube: (accountId: number) => req<HQYouTubePrivate>(`/youtube/accounts/${accountId}`, { method: 'DELETE' }),
  /** full-page navigation to Google sign-in (server redirects back to the HQ) */
  connectYouTubeUrl: () => `${BASE}/youtube/oauth/start`,
  addTikTok: (account: string) => req<HQTikTokState>('/tiktok/accounts', json('POST', { account })),
  removeTikTok: (id: number) => req<HQTikTokState>(`/tiktok/accounts/${id}`, { method: 'DELETE' }),
  refreshTikTok: () => req<HQTikTokState>('/tiktok/refresh', { method: 'POST' }),
  connectTikTokUrl: () => `${BASE}/tiktok/oauth/start`,
  chat: () => req<HQChatMessage[]>('/chat'),
  sendChat: (text: string) => req<HQChatMessage>('/chat', json('POST', { text })),
  linkTikTok: (id: number, youtube_channel_id: number | null) => req<HQTikTokState>(`/tiktok/accounts/${id}/link`, json('PUT', { youtube_channel_id })),
  // memory vault
  memoryStatus: () => req<HQMemoryStatus>('/memories/status'),
  memories: (q = '', kind = '') => req<HQMemory[]>(`/memories?${new URLSearchParams({ q, kind, limit: '200' })}`),
  addMemory: (body: { content: string; title?: string; tags?: string[]; pinned?: boolean }) => req<HQMemory>('/memories', json('POST', body)),
  updateMemory: (id: number, body: Partial<{ title: string; content: string; tags: string[]; pinned: boolean }>) =>
    req<HQMemory>(`/memories/${id}`, json('PATCH', body)),
  deleteMemory: (id: number) => req<void>(`/memories/${id}`, { method: 'DELETE' }),
  // content queue + scheduler
  content: (channel: number, kind: string) => req<HQContent[]>(`/content?${new URLSearchParams({ channel: String(channel) })}`).then((r) => r.filter((c) => c.kind === kind)),
  allContent: () => req<HQContent[]>('/content'),
  previewContent: (id: number) => req<{ id: number; video_id: string; playable: boolean; title: string; description: string; tags: string[] }>(`/content/${id}/preview`, { method: 'POST' }),
  approveContent: (id: number, publish_at?: string) => req<HQContent>(`/content/${id}/approve`, json('POST', { publish_at })),
  rejectContent: (id: number) => req<HQContent>(`/content/${id}/reject`, { method: 'POST' }),
  moveContent: (id: number, publish_at: string) => req<HQContent>(`/content/${id}`, json('PATCH', { publish_at })),
  plan: (channel: number, kind: string) => req<HQPostingPlan>(`/content/plan?${new URLSearchParams({ channel: String(channel), kind })}`),
  savePlan: (channel: number, kind: string, body: { times: string[]; per_day: number; mode: string; restart_experiment?: boolean }) =>
    req<HQPostingPlan>(`/content/plan?${new URLSearchParams({ channel: String(channel), kind })}`, json('PUT', body)),
  experiment: (channel: number, kind: string) => req<HQExperiment>(`/content/experiment?${new URLSearchParams({ channel: String(channel), kind })}`),
  collectStats: () => req<{ snapshots: number }>('/content/collect-stats', { method: 'POST' }),
};

export function socketUrl(): string {
  const explicit = import.meta.env.VITE_HQ_WS as string | undefined;
  if (explicit) return explicit;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const base = BASE.startsWith('http') ? BASE.replace(/^http/, 'ws') : `${proto}//${location.host}${BASE}`;
  return `${base}/ws`;
}
