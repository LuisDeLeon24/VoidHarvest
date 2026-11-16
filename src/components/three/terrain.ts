/**
 * Pure helpers for the schematic farm terrain (no React, no three).
 * Everything is deterministic so server, client and re-renders agree.
 *
 * Coordinates: the data layer describes zones on a 0-100 schematic canvas (NOT geographic).
 * We map that canvas to a ~15 x 11 world-unit field centred on the origin.
 */

export type Pt = [number, number];

export interface SceneZone {
  id?: string;
  /** Schematic polygon on the 0-100 canvas. */
  schematic: Pt[];
  /** Optional sampling points on the same canvas. Defaults to the five-point pattern. */
  points?: Array<{ id?: string; x: number; y: number }>;
}

export interface ZoneGeom {
  /** Polygon in world units [x, z]. */
  poly: Pt[];
  /** Furrow direction (radians). Different per parcel so the field never looks tiled. */
  angle: number;
  centroid: Pt;
  /** Sampling points in world units. */
  points: Pt[];
}

export const FIELD_SCALE_X = 0.15;
export const FIELD_SCALE_Z = 0.11;
/** Furrow wavelength (distance between crop rows) and ridge height, world units. */
export const FURROW_LAMBDA = 0.26;
export const FURROW_AMP = 0.03;
/** Soil sits this far above the grass so furrow troughs never dip below it. */
export const SOIL_LIFT = 0.04;

export const defaultZones: SceneZone[] = [
  { schematic: [[4, 6], [48, 4], [44, 34], [6, 38]] },
  { schematic: [[52, 4], [96, 8], [94, 36], [56, 34]] },
  { schematic: [[6, 42], [94, 40], [92, 64], [8, 66]] },
  { schematic: [[8, 70], [48, 68], [46, 96], [10, 94]] },
  { schematic: [[52, 68], [92, 70], [90, 94], [54, 96]] },
];

export const defaultStress = [0.62, 0.41, 0.28, 0.35, 0.17];

const rowAngles = [0.05, -0.09, 0.0, 0.2, -0.14];

const pattern: Pt[] = [
  [-0.28, -0.24],
  [0.28, -0.24],
  [0, 0],
  [-0.28, 0.24],
  [0.28, 0.24],
];

export function toWorld(p: Pt): Pt {
  return [(p[0] - 50) * FIELD_SCALE_X, (p[1] - 50) * FIELD_SCALE_Z];
}

export function buildZoneGeoms(zones: SceneZone[]): ZoneGeom[] {
  return zones.map((z, i) => {
    const poly = z.schematic.map(toWorld);
    const xs = z.schematic.map((p) => p[0]);
    const ys = z.schematic.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const pts: Pt[] = (z.points ?? pattern.map(([dx, dy]) => ({ x: cx + dx * (maxX - minX), y: cy + dy * (maxY - minY) }))).map(
      (p) => toWorld([p.x, p.y]),
    );
    const centroid: Pt = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
    return { poly, angle: rowAngles[i % rowAngles.length], centroid, points: pts };
  });
}

/* ----------------------------- math helpers ----------------------------- */

export function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rolling ground: a gentle slope from the upper (back) zones down to the front, plus soft swells. */
export function baseHeight(x: number, z: number) {
  const slope = -z * 0.055;
  const swell =
    0.1 * Math.sin(x * 0.42 + 1.1) * Math.cos(z * 0.55 - 0.4) +
    0.05 * Math.sin(x * 0.95 - z * 0.8 + 2.0) +
    0.022 * Math.sin(x * 2.1 + z * 1.7);
  const r = Math.hypot(x / 9.5, z / 7.5);
  const rim = Math.max(0, r - 0.85);
  // Soft-capped bowl: the ground still rises around the field, but far away it becomes gentle hills
  // (a hard quadratic would turn the wide landscape used by the panorama into a wall).
  const bowl = 0.9 * Math.tanh((rim * rim * 2.4) / 0.9) + 0.12 * Math.max(0, rim - 0.6);
  return slope + swell + bowl;
}

/** Hand-drawn feel: boundaries wander a little instead of running ruler-straight. */
function wobble(x: number, z: number): Pt {
  return [
    x + 0.09 * Math.sin(z * 1.7 + x * 0.6) + 0.05 * Math.sin(z * 3.9),
    z + 0.08 * Math.sin(x * 1.3 - z * 0.4) + 0.04 * Math.sin(x * 3.3),
  ];
}

/** Signed distance to a polygon (negative inside). */
function sdPolygon(v: Pt[], px: number, pz: number) {
  let d = (px - v[0][0]) ** 2 + (pz - v[0][1]) ** 2;
  let s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i, i++) {
    const ex = v[j][0] - v[i][0];
    const ez = v[j][1] - v[i][1];
    const wx = px - v[i][0];
    const wz = pz - v[i][1];
    const t = Math.min(1, Math.max(0, (wx * ex + wz * ez) / (ex * ex + ez * ez)));
    const bx = wx - ex * t;
    const bz = wz - ez * t;
    d = Math.min(d, bx * bx + bz * bz);
    const c1 = pz >= v[i][1];
    const c2 = pz < v[j][1];
    const c3 = ex * wz > ez * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

/** Soft 0-1 parcel coverage with rounded, slightly irregular edges. */
export function coverage(g: ZoneGeom, x: number, z: number) {
  const [wx, wz] = wobble(x, z);
  const sd = sdPolygon(g.poly, wx, wz) - 0.1;
  return 1 - smoothstep(-0.12, 0.12, sd);
}

export function furrow(g: ZoneGeom, x: number, z: number) {
  const c = Math.cos(g.angle);
  const s = Math.sin(g.angle);
  const along = x * c + z * s;
  const across = -x * s + z * c + 0.06 * Math.sin(along * 0.55 + g.angle * 9);
  return FURROW_AMP * Math.sin((2 * Math.PI * across) / FURROW_LAMBDA);
}

/** Height of the cultivated soil surface (falls back to the grass when outside every parcel). */
export function surfaceY(geoms: ZoneGeom[], x: number, z: number) {
  let lift = 0;
  let fur = 0;
  let total = 0;
  for (const g of geoms) {
    const c = coverage(g, x, z);
    if (c > 0.001) {
      lift = Math.max(lift, c * SOIL_LIFT);
      fur += c * furrow(g, x, z);
      total += c;
    }
  }
  return baseHeight(x, z) + lift + (total > 0 ? fur / Math.max(1, total) : 0);
}

/** Index of the zone containing a world point, or -1. */
export function zoneAt(geoms: ZoneGeom[], x: number, z: number) {
  let best = -1;
  let bestC = 0.45;
  geoms.forEach((g, i) => {
    const c = coverage(g, x, z);
    if (c > bestC) {
      bestC = c;
      best = i;
    }
  });
  return best;
}

/** Points around a parcel outline, for the selection ring. */
export function outline(g: ZoneGeom, perEdge = 18): Pt[] {
  const out: Pt[] = [];
  const n = g.poly.length;
  for (let i = 0; i < n; i++) {
    const a = g.poly[i];
    const b = g.poly[(i + 1) % n];
    for (let k = 0; k < perEdge; k++) {
      const t = k / perEdge;
      const [wx, wz] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      // Same wander as the soil edge, inverted so the ring hugs the visible boundary.
      const [ox, oz] = wobble(wx, wz);
      out.push([wx - (ox - wx), wz - (oz - wz)]);
    }
  }
  return out;
}

/* ------------------------------ colour helpers --------------------------- */

export type RGB = [number, number, number];

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Soil multiplier: moist = darker and cooler, dry = lighter and warmer. Multiplies the CC0 mud map. */
export const soilMoist: RGB = [0.72, 0.74, 0.7];
export const soilDry: RGB = [1.5, 1.32, 1.02];
/** Crop colours (linear-ish): lush leaf green to dry straw. */
export const cropLush: RGB = [0.3, 0.52, 0.17];
export const cropDry: RGB = [0.68, 0.57, 0.25];
