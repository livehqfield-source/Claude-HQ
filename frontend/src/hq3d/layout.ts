/** Floor-plan geometry helpers: door points, seat positions and corridor routing. */
import type { DoorSide, HQRoom, HQWorkstation } from './types';

export type P2 = [number, number]; // world x, z

export const WALL_H = 3.0;
export const WALL_T = 0.14;
export const DOOR_W = 1.9;
export const SEAT_OFFSET = 0.78; // agent distance from desk centre

const inward: Record<DoorSide, P2> = { s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0] };

/** Every doorway side of a room: the main door first, then extras. */
export function doorSides(r: HQRoom): DoorSide[] {
  return [r.door_side, ...(r.extra_doors ?? []).filter((d) => d !== r.door_side)];
}

export function doorCenter(r: HQRoom, side: DoorSide = r.door_side): P2 {
  switch (side) {
    case 's': return [r.x, r.z + r.depth / 2];
    case 'n': return [r.x, r.z - r.depth / 2];
    case 'e': return [r.x + r.width / 2, r.z];
    default: return [r.x - r.width / 2, r.z];
  }
}

export function doorInside(r: HQRoom, dist = 1.1, side: DoorSide = r.door_side): P2 {
  const [cx, cz] = doorCenter(r, side);
  const [ix, iz] = inward[side];
  return [cx + ix * dist, cz + iz * dist];
}

export function doorOutside(r: HQRoom, dist = 0.5, side: DoorSide = r.door_side): P2 {
  const [cx, cz] = doorCenter(r, side);
  const [ix, iz] = inward[side];
  return [cx - ix * dist, cz - iz * dist];
}

/** World position where an agent stands/sits for a workstation. */
export function seatPosition(r: HQRoom, w: HQWorkstation): { pos: P2; yaw: number } {
  // Desk group local frame: agent at +z, facing -z. Rotate by w.rotation around Y.
  const s = Math.sin(w.rotation), c = Math.cos(w.rotation);
  const lx = 0, lz = SEAT_OFFSET;
  const wx = lx * c + lz * s;
  const wz = -lx * s + lz * c;
  return { pos: [r.x + w.x + wx, r.z + w.z + wz], yaw: w.rotation };
}

const isHorizontal = (r: HQRoom) => r.door_side === 'n' || r.door_side === 's';

/** Waypoints along the corridors from one room's door to another's. */
export function corridorRoute(from: HQRoom, to: HQRoom, rooms: HQRoom[]): P2[] {
  const a = doorOutside(from);
  const b = doorOutside(to);
  const ha = isHorizontal(from), hb = isHorizontal(to);
  if (ha && hb) {
    if (Math.abs(a[1] - b[1]) < 0.01) return [a, b];
    // different horizontal corridors: link them via the nearest side (vertical) corridor
    const side = rooms.filter((r) => !isHorizontal(r)).map((r) => doorOutside(r)[0]);
    const mid = (a[0] + b[0]) / 2;
    const x = side.length ? side.reduce((best, v) => (Math.abs(v - mid) < Math.abs(best - mid) ? v : best))
      : clearLane(mid, a[1], b[1], rooms);
    return [a, [x, a[1]], [x, b[1]], b];
  }
  if (!ha && !hb) {
    if (Math.abs(a[0] - b[0]) < 0.01) return [a, b];
    // cross between vertical corridors via the main horizontal corridor
    const h = rooms.find(isHorizontal);
    const z = h ? doorOutside(h)[1] : (a[1] + b[1]) / 2;
    return [a, [a[0], z], [b[0], z], b];
  }
  // one vertical, one horizontal: meet at the junction
  const junction: P2 = ha ? [b[0], a[1]] : [a[0], b[1]];
  return [a, junction, b];
}

/**
 * An x where a straight walk from z0 to z1 hits no room: the preferred x if it is already
 * clear, else the nearest gap between rooms (or the outside edge of the row).
 */
function clearLane(prefer: number, z0: number, z1: number, rooms: HQRoom[]): number {
  const lo = Math.min(z0, z1), hi = Math.max(z0, z1);
  const blockers = rooms.filter((r) => r.z + r.depth / 2 > lo && r.z - r.depth / 2 < hi)
    .map((r) => [r.x - r.width / 2, r.x + r.width / 2] as const).sort((p, q) => p[0] - q[0]);
  const clear = (x: number) => blockers.every(([x0, x1]) => x <= x0 - 0.4 || x >= x1 + 0.4);
  if (clear(prefer)) return prefer;
  const options: number[] = [];
  if (blockers.length) options.push(blockers[0][0] - 0.8, Math.max(...blockers.map((b) => b[1])) + 0.8);
  for (let i = 0; i + 1 < blockers.length; i++) options.push((blockers[i][1] + blockers[i + 1][0]) / 2);
  const ok = options.filter(clear);
  return ok.length ? ok.reduce((best, v) => (Math.abs(v - prefer) < Math.abs(best - prefer) ? v : best)) : prefer;
}

/** Facing doorways of two rooms across a corridor, if any (e.g. office front door -> studio). */
function directDoors(a: HQRoom, b: HQRoom): [DoorSide, DoorSide] | null {
  for (const sa of doorSides(a)) {
    for (const sb of doorSides(b)) {
      const [ax, az] = doorOutside(a, 0.5, sa);
      const [bx, bz] = doorOutside(b, 0.5, sb);
      if (Math.hypot(ax - bx, az - bz) < 0.6) return [sa, sb];
    }
  }
  return null;
}

const levelOf = (r: HQRoom) => Math.round((r.y ?? 0) * 100) / 100;

/** A point on a horizontal corridor line, dressed up as a room so corridorRoute can reach it. */
function pseudo(px: number, lineZ: number, y: number): HQRoom {
  return { id: -1, slug: '', name: '', purpose: '', color: '', accent_color: '', x: px, y, z: lineZ - 0.5,
    width: 0, depth: 0, door_side: 's', sort_order: 0, workstations: [], assets: [] };
}

/** The room with its best doorway toward a target point (rooms may have several doors). */
function withBestDoor(r: HQRoom, target: P2): HQRoom {
  let best = r.door_side, d = Infinity;
  for (const side of doorSides(r)) {
    const [x, z] = doorOutside(r, 0.5, side);
    const dd = Math.hypot(x - target[0], z - target[1]);
    if (dd < d - 1e-6) {
      d = dd;
      best = side;
    }
  }
  return best === r.door_side ? r : { ...r, door_side: best };
}

export function fullRoute(from: P2, fromRoom: HQRoom | undefined, to: P2, toRoom: HQRoom, rooms: HQRoom[]): P2[] {
  if (!fromRoom || fromRoom.id === toRoom.id) return [from, to];
  const direct = levelOf(fromRoom) === levelOf(toRoom) ? directDoors(fromRoom, toRoom) : null;
  if (direct) {
    const [sa, sb] = direct;
    return [from, doorInside(fromRoom, 1.1, sa), doorInside(toRoom, 1.1, sb), to];
  }
  const t = terrain(rooms);
  if (levelOf(fromRoom) !== levelOf(toRoom) && t.stairs.length) {
    // Between levels: walk to the landing, take each grand staircase in turn, then on.
    const idx = (r: HQRoom) => t.levels.findIndex((l) => l.y === levelOf(r));
    const a = idx(fromRoom), b = idx(toRoom);
    const down = a < b; // levels are sorted highest first
    const flights = down ? t.stairs.slice(a, b) : t.stairs.slice(b, a).reverse();
    const pts: P2[] = [from];
    let cur: HQRoom = fromRoom;
    let atRoom = true;
    for (const st of flights) {
      const sx = (st.x0 + st.x1) / 2;
      const [inZ, inY, outZ, outY, zA, zB] = down
        ? [st.landingZ, st.yTop, st.lowerCorridorZ, st.yBottom, st.zTop, st.zBottom]
        : [st.lowerCorridorZ, st.yBottom, st.landingZ, st.yTop, st.zBottom, st.zTop];
      const entry = pseudo(sx, inZ, inY);
      const here = rooms.filter((r) => levelOf(r) === levelOf(cur));
      if (atRoom) {
        const d = withBestDoor(cur, [sx, inZ]);
        pts.push(doorInside(cur, 1.1, d.door_side), ...corridorRoute(d, entry, here));
      } else {
        pts.push(...corridorRoute(cur, entry, here));
      }
      pts.push([sx, zA], [sx, zB]);
      cur = pseudo(sx, outZ, outY);
      atRoom = false;
    }
    const there = rooms.filter((r) => levelOf(r) === levelOf(toRoom));
    const d = withBestDoor(toRoom, doorOutside(cur));
    pts.push(...corridorRoute(cur, d, there), doorInside(toRoom, 1.1, d.door_side), to);
    return pts;
  }
  // Same level: leave by the doorway facing the destination, arrive by the nearest one.
  const same = rooms.filter((r) => levelOf(r) === levelOf(fromRoom));
  const a = withBestDoor(fromRoom, doorOutside(toRoom));
  const b = withBestDoor(toRoom, doorOutside(a));
  return [from, doorInside(fromRoom, 1.1, a.door_side), ...corridorRoute(a, b, same), doorInside(toRoom, 1.1, b.door_side), to];
}

// ---------------------------------------------------------------- levels & stairs

export const LEVEL_PAD = 1.6; // platform margin around each level's rooms
export const STAIR_W = 8;

export interface Level { y: number; minX: number; maxX: number; minZ: number; maxZ: number }
export interface Stairs {
  x0: number; x1: number;
  zTop: number; zBottom: number; // flight runs from zTop (upper) to zBottom (lower)
  yTop: number; yBottom: number;
  landingZ: number; // corridor line on the upper level in front of the rooms
  lowerCorridorZ: number; // corridor line on the lower level
  upper: Level; lower: Level;
}
export interface Terrain { levels: Level[]; stairs: Stairs[] }

const terrainCache = new WeakMap<HQRoom[], Terrain>();

/**
 * Floor levels (one per distinct room height, highest first, each further toward +z)
 * and a grand staircase linking each level to the next one down.
 */
export function terrain(rooms: HQRoom[]): Terrain {
  const hit = terrainCache.get(rooms);
  if (hit) return hit;
  const byY = new Map<number, HQRoom[]>();
  for (const r of rooms) byY.set(levelOf(r), [...(byY.get(levelOf(r)) ?? []), r]);
  const levels: Level[] = [...byY.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([y, rs]) => ({
      y,
      minX: Math.min(...rs.map((r) => r.x - r.width / 2)),
      maxX: Math.max(...rs.map((r) => r.x + r.width / 2)),
      minZ: Math.min(...rs.map((r) => r.z - r.depth / 2)),
      maxZ: Math.max(...rs.map((r) => r.z + r.depth / 2)),
    }));
  const stairs: Stairs[] = [];
  for (let i = 0; i + 1 < levels.length; i++) {
    const up = levels[i], lo = levels[i + 1];
    const zTop = up.maxZ + LEVEL_PAD;
    // A comfortable fixed slope; any extra distance to the lower rooms becomes an open plaza.
    const zBottom = Math.min(zTop + (up.y - lo.y) * 1.9, lo.minZ - 1.0);
    const cx = (Math.max(up.minX, lo.minX) + Math.min(up.maxX, lo.maxX)) / 2;
    const lowerDoors = (byY.get(lo.y) ?? []).filter(isHorizontal).map((r) => doorOutside(r)[1]);
    stairs.push({
      x0: cx - STAIR_W / 2, x1: cx + STAIR_W / 2, zTop, zBottom, yTop: up.y, yBottom: lo.y,
      landingZ: up.maxZ + 0.8,
      lowerCorridorZ: lowerDoors.length ? Math.min(...lowerDoors) : zBottom + 0.5,
      upper: up, lower: lo,
    });
  }
  const t = { levels, stairs };
  terrainCache.set(rooms, t);
  return t;
}

/** Floor height at a world point (follows the stairs). */
export function heightAt(rooms: HQRoom[], x: number, z: number): number {
  const t = terrain(rooms);
  let y = t.levels[0]?.y ?? 0;
  for (const s of t.stairs) {
    if (z <= s.zTop) break;
    if (x >= s.x0 && x <= s.x1 && z < s.zBottom) {
      return s.yTop + (s.yBottom - s.yTop) * ((z - s.zTop) / (s.zBottom - s.zTop));
    }
    y = s.yBottom;
  }
  return y;
}

/** Railings: the upper level's front edge (except the stairs) and both sides of each flight. */
export function railBoxes(rooms: HQRoom[]): Box[] {
  const out: Box[] = [];
  const T = 0.16;
  for (const s of terrain(rooms).stairs) {
    const left = Math.min(s.upper.minX, s.lower.minX) - LEVEL_PAD, right = Math.max(s.upper.maxX, s.lower.maxX) + LEVEL_PAD;
    out.push({ minX: left, maxX: s.x0, minZ: s.zTop - T / 2, maxZ: s.zTop + T / 2 });
    out.push({ minX: s.x1, maxX: right, minZ: s.zTop - T / 2, maxZ: s.zTop + T / 2 });
    out.push({ minX: s.x0 - T / 2, maxX: s.x0 + T / 2, minZ: s.zTop, maxZ: s.zBottom });
    out.push({ minX: s.x1 - T / 2, maxX: s.x1 + T / 2, minZ: s.zTop, maxZ: s.zBottom });
  }
  return out;
}

export function buildingBounds(rooms: HQRoom[]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of rooms) {
    minX = Math.min(minX, r.x - r.width / 2);
    maxX = Math.max(maxX, r.x + r.width / 2);
    minZ = Math.min(minZ, r.z - r.depth / 2);
    maxZ = Math.max(maxZ, r.z + r.depth / 2);
  }
  if (!isFinite(minX)) return { minX: -16, maxX: 16, minZ: -15, maxZ: 15, cx: 0, cz: 0, w: 32, d: 30 };
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ };
}

// ---------------------------------------------------------------- walking / collision

export interface Box { minX: number; maxX: number; minZ: number; maxZ: number }

/** Axis-aligned boxes for every wall segment, leaving a gap at each room's door. */
export function wallBoxes(rooms: HQRoom[]): Box[] {
  const out: Box[] = [];
  const gap = DOOR_W / 2 - 0.08; // door posts narrow the opening slightly
  for (const r of rooms) {
    const x0 = r.x - r.width / 2, x1 = r.x + r.width / 2;
    const z0 = r.z - r.depth / 2, z1 = r.z + r.depth / 2;
    const T = WALL_T + 0.04;
    const horiz = (z: number, door: boolean) => {
      const zz = { minZ: z - T / 2, maxZ: z + T / 2 };
      if (!door) out.push({ minX: x0, maxX: x1, ...zz });
      else {
        out.push({ minX: x0, maxX: r.x - gap, ...zz });
        out.push({ minX: r.x + gap, maxX: x1, ...zz });
      }
    };
    const vert = (x: number, door: boolean) => {
      const xx = { minX: x - T / 2, maxX: x + T / 2 };
      if (!door) out.push({ minZ: z0, maxZ: z1, ...xx });
      else {
        out.push({ minZ: z0, maxZ: r.z - gap, ...xx });
        out.push({ minZ: r.z + gap, maxZ: z1, ...xx });
      }
    };
    const doors = doorSides(r);
    horiz(z0 + WALL_T / 2, doors.includes('n'));
    horiz(z1 - WALL_T / 2, doors.includes('s'));
    vert(x0 + WALL_T / 2, doors.includes('w'));
    vert(x1 - WALL_T / 2, doors.includes('e'));
  }
  return out;
}

export function circleHitsBox(x: number, z: number, radius: number, b: Box): boolean {
  const cx = Math.max(b.minX, Math.min(x, b.maxX));
  const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
  return (x - cx) ** 2 + (z - cz) ** 2 < radius * radius;
}

/** The room whose interior contains a world point, if any. */
export function roomAt(rooms: HQRoom[], x: number, z: number): HQRoom | undefined {
  return rooms.find(
    (r) => Math.abs(x - r.x) < r.width / 2 - WALL_T && Math.abs(z - r.z) < r.depth / 2 - WALL_T,
  );
}
