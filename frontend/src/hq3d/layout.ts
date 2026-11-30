/** Floor-plan geometry helpers: door points, seat positions and corridor routing. */
import type { DoorSide, HQRoom, HQWorkstation } from './types';

export type P2 = [number, number]; // world x, z

export const WALL_H = 3.0;
export const WALL_T = 0.14;
export const DOOR_W = 1.9;
export const SEAT_OFFSET = 0.78; // agent distance from desk centre

const inward: Record<DoorSide, P2> = { s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0] };

export function doorCenter(r: HQRoom): P2 {
  switch (r.door_side) {
    case 's': return [r.x, r.z + r.depth / 2];
    case 'n': return [r.x, r.z - r.depth / 2];
    case 'e': return [r.x + r.width / 2, r.z];
    default: return [r.x - r.width / 2, r.z];
  }
}

export function doorInside(r: HQRoom, dist = 1.1): P2 {
  const [cx, cz] = doorCenter(r);
  const [ix, iz] = inward[r.door_side];
  return [cx + ix * dist, cz + iz * dist];
}

export function doorOutside(r: HQRoom, dist = 0.5): P2 {
  const [cx, cz] = doorCenter(r);
  const [ix, iz] = inward[r.door_side];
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
    return [a, [a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2], b];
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

export function fullRoute(from: P2, fromRoom: HQRoom | undefined, to: P2, toRoom: HQRoom, rooms: HQRoom[]): P2[] {
  if (!fromRoom || fromRoom.id === toRoom.id) return [from, to];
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
