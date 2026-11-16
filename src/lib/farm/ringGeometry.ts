import { SCHEMATIC_SIZE, TWIN_LIMITS, type SchematicPoint, type TwinPoint } from "@/types/farm-twin";

/** Pure helpers for parcel rings on the 0-100 schematic canvas. No React, no three. */

export function clampPoint([x, y]: SchematicPoint): SchematicPoint {
  const c = (v: number) => Math.min(SCHEMATIC_SIZE, Math.max(0, Math.round(v * 10) / 10));
  return [c(x), c(y)];
}

export function ringBounds(ring: SchematicPoint[]) {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

export function ringCentroid(ring: SchematicPoint[]): SchematicPoint {
  const n = ring.length;
  return [ring.reduce((a, p) => a + p[0], 0) / n, ring.reduce((a, p) => a + p[1], 0) / n];
}

/** Absolute polygon area (shoelace). */
export function ringArea(ring: SchematicPoint[]) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i++) {
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(a / 2);
}

function orient(a: SchematicPoint, b: SchematicPoint, c: SchematicPoint) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function segmentsCross(a: SchematicPoint, b: SchematicPoint, c: SchematicPoint, d: SchematicPoint) {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** True when two non-adjacent edges cross (a "bow-tie"), which would break the 3D soil mask. */
export function ringSelfIntersects(ring: SchematicPoint[]) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // Skip edges that share a vertex.
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
      if (segmentsCross(a, b, ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

export type RingProblem = "too-few-vertices" | "too-many-vertices" | "too-small" | "self-intersecting";

export const ringProblemText: Record<RingProblem, string> = {
  "too-few-vertices": "A parcel needs at least 3 corners.",
  "too-many-vertices": `A parcel can have at most ${TWIN_LIMITS.maxVertices} corners.`,
  "too-small": "That shape is too small. Make the parcel larger.",
  "self-intersecting": "Edges cross each other. Move a corner so the outline does not twist.",
};

export function validateRing(ring: SchematicPoint[]): RingProblem | null {
  if (ring.length < TWIN_LIMITS.minVertices) return "too-few-vertices";
  if (ring.length > TWIN_LIMITS.maxVertices) return "too-many-vertices";
  if (ringArea(ring) < TWIN_LIMITS.minArea) return "too-small";
  if (ringSelfIntersects(ring)) return "self-intersecting";
  return null;
}

/** Re-fit sampling points from the old ring's bounding box into the new one so pins follow the parcel. */
export function remapPoints(points: TwinPoint[], from: SchematicPoint[], to: SchematicPoint[]): TwinPoint[] {
  const a = ringBounds(from);
  const b = ringBounds(to);
  const w = a.maxX - a.minX || 1;
  const h = a.maxY - a.minY || 1;
  return points.map((p) => ({
    ...p,
    x: Math.round((b.minX + ((p.x - a.minX) / w) * (b.maxX - b.minX)) * 10) / 10,
    y: Math.round((b.minY + ((p.y - a.minY) / h) * (b.maxY - b.minY)) * 10) / 10,
  }));
}

/** Five sampling points in the fixed pattern used by the demo farm (relative to the bounding box). */
const PATTERN: Array<[number, number]> = [
  [-0.28, -0.24],
  [0.28, -0.24],
  [0, 0],
  [-0.28, 0.24],
  [0.28, 0.24],
];

export function defaultPoints(parcelId: string, ring: SchematicPoint[]): TwinPoint[] {
  const b = ringBounds(ring);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return PATTERN.map(([dx, dy], i) => ({
    id: `${parcelId}-p${i + 1}`,
    x: Math.round(cx + dx * (b.maxX - b.minX)),
    y: Math.round(cy + dy * (b.maxY - b.minY)),
  }));
}

/** Stable text key for a ring. Used to memoise the 3D geometry: same ring, same key, no rebuild. */
export function ringKey(ring: SchematicPoint[]) {
  return ring.map((p) => `${p[0]},${p[1]}`).join(";");
}

/** 32-bit FNV-1a hash of a string, as a short base-36 token (for compact memo keys). */
export function hashString(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Axis-aligned rectangle ring. */
export function rectRing(x: number, y: number, w: number, h: number): SchematicPoint[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

/** Point-in-polygon (even-odd), used to find free space for a new parcel. */
export function pointInRing(p: SchematicPoint, ring: SchematicPoint[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Finds a free rectangle for a new parcel by scanning the canvas on a coarse grid. Returns null when the
 * canvas is full. Deterministic: the same parcels always give the same spot.
 */
export function findFreeRect(rings: SchematicPoint[][], w = 22, h = 18): SchematicPoint[] | null {
  const step = 4;
  for (let y = 2; y + h <= 98; y += step) {
    for (let x = 2; x + w <= 98; x += step) {
      const rect = rectRing(x, y, w, h);
      const probes: SchematicPoint[] = [...rect, [x + w / 2, y + h / 2], [x + w / 2, y], [x + w / 2, y + h], [x, y + h / 2], [x + w, y + h / 2]];
      const clear = rings.every((ring) => {
        const b = ringBounds(ring);
        // Keep a 2-unit gutter between parcels.
        if (x + w < b.minX - 2 || x > b.maxX + 2 || y + h < b.minY - 2 || y > b.maxY + 2) return true;
        return !probes.some((p) => pointInRing(p, ring)) && !ring.some((q) => pointInRing(q, rect));
      });
      if (clear) return rect;
    }
  }
  return null;
}
