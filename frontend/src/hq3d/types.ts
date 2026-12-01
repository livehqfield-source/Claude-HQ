export type DoorSide = 'n' | 's' | 'e' | 'w';
export type AgentStatus = 'idle' | 'working' | 'offline';
export type ActivityStatus = 'queued' | 'active' | 'completed' | 'failed';

export interface HQWorkstation {
  id: number;
  room_id: number;
  label: string;
  kind: 'desk' | 'console' | string;
  x: number;
  z: number;
  rotation: number;
}

export interface HQAsset {
  id: number;
  kind: string;
  x: number;
  z: number;
  rotation: number;
  scale: number;
  props: Record<string, unknown>;
}

export interface HQRoom {
  id: number;
  slug: string;
  name: string;
  purpose: string;
  color: string;
  accent_color: string;
  x: number;
  /** floor height: 0 = main level, negative = lower level reached by stairs */
  y?: number;
  z: number;
  width: number;
  depth: number;
  door_side: DoorSide;
  /** additional doorways besides the main door (may be absent on old servers) */
  extra_doors?: DoorSide[];
  sort_order: number;
  workstations: HQWorkstation[];
  assets: HQAsset[];
}

export interface HQAgentPosition {
  room_id: number;
  workstation_id: number | null;
  x: number;
  z: number;
  updated_at: string | null;
}

export interface HQAgent {
  id: number;
  name: string;
  role: string;
  color: string;
  status: AgentStatus;
  status_message: string;
  created_at: string | null;
  updated_at: string | null;
  last_seen_at: string | null;
  position: HQAgentPosition | null;
}

export interface HQActivity {
  id: number;
  room_id: number;
  agent_id: number | null;
  title: string;
  detail: string;
  status: ActivityStatus;
  progress: number;
  created_at: string | null;
  updated_at: string | null;
  completed_at: string | null;
}

export interface HQEvent {
  id: number;
  room_id: number | null;
  agent_id: number | null;
  kind: string;
  message: string;
  created_at: string | null;
}

export interface HQYouTubeVideo {
  id: string;
  title: string;
  thumbnail_url: string;
  published_at: string | null;
}

export interface HQYouTubeChannel {
  id: number;
  query: string;
  channel_id: string | null;
  title: string;
  handle: string;
  thumbnail_url: string;
  subscriber_count: number | null;
  view_count: number | null;
  video_count: number | null;
  latest_videos: HQYouTubeVideo[];
  url: string;
  last_synced_at: string | null;
  sync_error: string;
  /** linked to a signed-in YouTube account (private stats available to the owner) */
  connected?: boolean;
}

export interface HQYouTubePrivateStats {
  period_days: number;
  start: string;
  end: string;
  views: number | null;
  watch_minutes: number | null;
  avg_view_duration_s: number | null;
  subscribers_gained: number | null;
  subscribers_lost: number | null;
  /** null when the channel isn't monetised / revenue isn't available */
  revenue: number | null;
  top_videos: { id: string; title?: string; thumbnail_url?: string; views: number | null; watch_minutes: number | null }[];
  updated_at: string;
}

export interface HQYouTubePrivate {
  accounts: { id: number; label: string; last_error: string; created_at: string | null; channel_ids: number[] }[];
  stats: Record<string, HQYouTubePrivateStats>;
}

export interface HQTikTokVideo {
  id: string;
  title: string;
  cover_url: string;
  url: string;
  views: number | null;
  likes: number | null;
}

export interface HQTikTokAccount {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string;
  bio: string;
  verified: boolean;
  followers: number | null;
  following: number | null;
  likes: number | null;
  videos: number | null;
  latest_videos: HQTikTokVideo[];
  connected: boolean;
  sync_error: string;
  synced_at: string | null;
  url: string;
  can_upload: boolean;
  youtube_channel_id: number | null;
}

export interface HQTikTokState {
  configured: boolean;
  accounts: HQTikTokAccount[];
}

export interface HQYouTubeState {
  api_key_configured: boolean;
  api_key_problem?: string;
  oauth_configured?: boolean;
  admin_configured?: boolean;
  connected_accounts?: number;
  channels: HQYouTubeChannel[];
}

export interface HQSnapshot {
  rooms: HQRoom[];
  agents: HQAgent[];
  activities: HQActivity[];
  events: HQEvent[];
  youtube?: HQYouTubeState;
  tiktok?: HQTikTokState;
  server_time: string;
}

export type HQMessage =
  | { type: 'snapshot'; data: HQSnapshot }
  | { type: 'agent.upsert'; agent: HQAgent }
  | { type: 'agent.delete'; agent_id: number }
  | { type: 'activity.upsert'; activity: HQActivity }
  | { type: 'event.new'; event: HQEvent }
  | { type: 'youtube.state'; youtube: HQYouTubeState }
  | { type: 'tiktok.state'; tiktok: HQTikTokState }
  | { type: 'chat.ping'; author: string; kind: string }
  | { type: 'pong' };

export interface HQMemory {
  id: number;
  title: string;
  content: string;
  kind: 'meeting' | 'task' | 'team' | 'note' | 'manual' | string;
  tags: string[];
  room_id: number | null;
  agent_id: number | null;
  pinned: boolean;
  created_at: string | null;
}

export interface HQMemoryStatus {
  private: boolean;
  can_read: boolean;
  count: number;
}

export interface HQContentFact { fact: string; answer?: string; sources?: string[] }

export interface HQContent {
  id: number;
  channel_id: number;
  channel: string;
  kind: 'short' | 'video';
  title: string;
  description: string;
  tags: string[];
  sport: string;
  athletes: string[];
  facts: HQContentFact[];
  youtube_video_id: string | null;
  preview_jpeg: string;
  status: 'draft' | 'approved' | 'scheduled' | 'published' | 'rejected' | 'failed';
  publish_at: string | null;
  publish_local: string;
  slot: string;
  error: string;
  stats: { h24?: { views: number | null }; h72?: { views: number | null } };
  tiktok_status: string;
  tiktok_caption: string;
}

export interface HQPostingPlan { channel_id: number; kind: string; times: string[]; per_day: number; mode: 'experiment' | 'fixed'; tz: string; experiment_start: string | null }

export interface HQExperiment {
  slots: { slot: string; videos: number; avg_views_24h: number | null; avg_views_72h: number | null; measured_24h: number; measured_72h: number }[];
  best_24h: string | null;
}

export interface HQChatMessage {
  id: number;
  author: 'owner' | 'cody';
  kind: 'message' | 'report';
  text: string;
  handled: boolean;
  reply_to: number | null;
  created_at: string | null;
}
