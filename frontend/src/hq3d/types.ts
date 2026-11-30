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

export interface HQSnapshot {
  rooms: HQRoom[];
  agents: HQAgent[];
  activities: HQActivity[];
  events: HQEvent[];
  server_time: string;
}

export type HQMessage =
  | { type: 'snapshot'; data: HQSnapshot }
  | { type: 'agent.upsert'; agent: HQAgent }
  | { type: 'agent.delete'; agent_id: number }
  | { type: 'activity.upsert'; activity: HQActivity }
  | { type: 'event.new'; event: HQEvent }
  | { type: 'pong' };
