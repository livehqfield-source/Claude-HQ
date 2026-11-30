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
    const x = side.length ? side.reduce((best, v) => (Math.abs(v - mid) < Math.abs(best - mid) ? v : best)) : mid;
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

export function fullRoute(from: P2, fromRoom: HQRoom | undefined, to: P2, toRoom: HQRoom, rooms: HQRoom[]): P2[] {
  if (!fromRoom || fromRoom.id === toRoom.id) return [from, to];
  const direct = directDoors(fromRoom, toRoom);
  if (direct) {
    const [sa, sb] = direct;
    return [from, doorInside(fromRoom, 1.1, sa), doorInside(toRoom, 1.1, sb), to];
  }
  return [from, doorInside(fromRoom), ...corridorRoute(fromRoom, toRoom, rooms), doorInside(toRoom), to];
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
