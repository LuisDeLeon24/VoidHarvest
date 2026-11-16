import * as THREE from "three";
import { baseHeight, coverage, lerpRGB, rng, smoothstep, type RGB, type ZoneGeom } from "@/components/three/terrain";

/**
 * Conceptual NASA layer overlays for the farm scene.
 * Every overlay is drawn from the same demo zones and stress values as the scene itself. They show
 * what each product's pixel size and variable would look like over a farm: they are NOT retrieved
 * data and carry no measurement. Pixel size is deliberately exaggerated to match nominal resolution.
 */

export type LayerMode = "context" | "smap" | "gpm" | "power" | "hls" | "ecostress" | "srtm" | "erosion";

/** World-space footprint of the overlay (slightly larger than the cultivated soil). */
export const OVERLAY = { w: 17.4, d: 13.4 } as const;

export interface LayerKey {
  /** Short label for the legend. */
  label: string;
  low: string;
  high: string;
  /** CSS gradient for the legend bar. */
  gradient: string;
}

export const layerKeys: Record<LayerMode, LayerKey> = {
  context: { label: "Satellite footprint", low: "Wide area", high: "", gradient: "linear-gradient(90deg, rgba(91,127,224,0.15), rgba(91,127,224,0.15))" },
  smap: { label: "Soil moisture", low: "Dry", high: "Wet", gradient: "linear-gradient(90deg, #ead9a6, #7fb2c9, #2c68b3)" },
  gpm: { label: "Rainfall", low: "Light", high: "Heavy", gradient: "linear-gradient(90deg, #cfe0f7, #6f8fe8, #4b2fa0)" },
  power: { label: "Air temperature", low: "Cooler", high: "Hotter", gradient: "linear-gradient(90deg, #fbe9a8, #f2a33a, #d2492a)" },
  hls: { label: "Greenness", low: "Bare", high: "Dense", gradient: "linear-gradient(90deg, #8a5a2b, #d8c24a, #2f8f3a, #14602a)" },
  ecostress: { label: "Surface heat", low: "Cool", high: "Hot", gradient: "linear-gradient(90deg, #3b5bdb, #2fb5a8, #f4d03f, #c0392b)" },
  srtm: { label: "Elevation", low: "Low", high: "High", gradient: "linear-gradient(90deg, #5e8fbf, #9bb572, #c9b27a)" },
  erosion: { label: "Erosion risk", low: "Low", high: "High", gradient: "linear-gradient(90deg, #9bb572, #e8c84a, #d2492a)" },
};

/* --------------------------------- helpers -------------------------------- */

const hex = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function ramp(stops: string[], t: number): RGB {
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return lerpRGB(hex(stops[i]), hex(stops[i + 1]), x - i);
}

const css = (c: RGB, a: number) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

interface Ctx {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  geoms: ZoneGeom[];
  stress: number[];
  /** 0-1 crop cover per zone from the playback. Absent = the demo default for every zone. */
  cover?: number[];
}

const worldX = (px: number, W: number) => (px / W - 0.5) * OVERLAY.w;
const worldZ = (py: number, H: number) => (py / H - 0.5) * OVERLAY.d;

/** Blend of demo stress under a world point: how dry it is, and how much of it is cultivated. */
function fieldAt(geoms: ZoneGeom[], stress: number[], x: number, z: number, cover?: number[]) {
  let cov = 0;
  let s = 0;
  let cv = 0;
  let tot = 0;
  geoms.forEach((g, i) => {
    const c = coverage(g, x, z);
    if (c > 0.001) {
      s += c * (stress[i] ?? 0.4);
      cv += c * (cover?.[i] ?? 0.7);
      tot += c;
      cov = Math.max(cov, c);
    }
  });
  return { cov, stress: tot > 0 ? s / tot : 0.35, cover: tot > 0 ? cv / tot : 0 };
}

/** Smooth, deterministic low-frequency variation in 0-1. */
function wobble01(x: number, z: number, seed: number) {
  return 0.5 + 0.5 * Math.sin(x * 0.55 + seed) * Math.cos(z * 0.7 - seed * 1.7) * 0.7 + 0.15 * Math.sin(x * 1.3 + z * 0.9 + seed);
}

/** Draws a cols x rows block grid; `fn` returns an rgb colour and alpha for each cell. */
function cells(c: Ctx, cols: number, rows: number, gap: number, fn: (x: number, z: number, i: number, j: number) => [RGB, number]) {
  const cw = c.W / cols;
  const ch = c.H / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [col, a] = fn(worldX((i + 0.5) * cw, c.W), worldZ((j + 0.5) * ch, c.H), i, j);
      if (a <= 0.01) continue;
      c.ctx.fillStyle = css(col, a);
      c.ctx.fillRect(i * cw + gap, j * ch + gap, cw - gap * 2, ch - gap * 2);
    }
  }
}

/* --------------------------------- layers --------------------------------- */

function drawContext(c: Ctx) {
  const cols = 4;
  const rows = 3;
  cells(c, cols, rows, 0, () => [[91, 127, 224], 0.1]);
  c.ctx.strokeStyle = "rgba(60, 92, 190, 0.85)";
  c.ctx.lineWidth = 3;
  c.ctx.setLineDash([14, 10]);
  for (let i = 0; i <= cols; i++) {
    c.ctx.beginPath();
    c.ctx.moveTo((i * c.W) / cols, 0);
    c.ctx.lineTo((i * c.W) / cols, c.H);
    c.ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    c.ctx.beginPath();
    c.ctx.moveTo(0, (j * c.H) / rows);
    c.ctx.lineTo(c.W, (j * c.H) / rows);
    c.ctx.stroke();
  }
}

function drawSmap(c: Ctx) {
  // ~9 km pixels: 4 x 3 big cells. Each averages the demo moisture under it.
  const stops = ["#ead9a6", "#7fb2c9", "#2c68b3"];
  cells(c, 4, 3, 3, (x, z, i, j) => {
    let wet = 0;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const f = fieldAt(c.geoms, c.stress, x + a * 1.3, z + b * 1.0);
        wet += 1 - f.stress + (wobble01(x, z, 2 + i + j) - 0.5) * 0.25;
      }
    }
    return [ramp(stops, (wet / 9 - 0.2) * 1.35), 0.8];
  });
}

function drawGpm(c: Ctx) {
  // ~10 km pixels: 5 x 4. Two storm cells, one heavy and one light.
  const stops = ["#cfe0f7", "#6f8fe8", "#4b2fa0"];
  cells(c, 5, 4, 3, (x, z) => {
    const a = Math.exp(-(((x + 2.6) / 4.2) ** 2 + ((z + 1.4) / 3.2) ** 2));
    const b = 0.45 * Math.exp(-(((x - 5.2) / 3) ** 2 + ((z - 3) / 2.6) ** 2));
    const v = a + b;
    return [ramp(stops, v), 0.18 + 0.7 * smoothstep(0.02, 0.5, v)];
  });
}

function drawPower(c: Ctx) {
  // ~50 km grid: far coarser than the farm, so the whole field sits in 2 x 2 cells.
  const stops = ["#fbe9a8", "#f2a33a", "#d2492a"];
  cells(c, 2, 2, 4, (_x, _z, i, j) => [ramp(stops, 0.2 + 0.2 * i + 0.3 * j), 0.62]);
  const g = c.ctx.createRadialGradient(c.W * 0.14, c.H * 0.1, 0, c.W * 0.14, c.H * 0.1, c.W * 0.5);
  g.addColorStop(0, "rgba(255, 214, 120, 0.7)");
  g.addColorStop(1, "rgba(255, 214, 120, 0)");
  c.ctx.fillStyle = g;
  c.ctx.fillRect(0, 0, c.W, c.H);
}

function drawHls(c: Ctx) {
  // 30 m pixels: fine mosaic. Greenness falls where the demo stress is higher.
  const stops = ["#8a5a2b", "#d8c24a", "#2f8f3a", "#14602a"];
  const r = rng(31);
  cells(c, 58, 44, 0.6, (x, z) => {
    const f = fieldAt(c.geoms, c.stress, x, z, c.cover);
    // With a playback, greenness also follows how much of the parcel the crop covers (bare soil reads brown).
    const greenCap = c.cover ? 0.25 + 0.75 * f.cover : 1;
    const field = (0.92 - 0.75 * f.stress) * greenCap + (r() - 0.5) * 0.12;
    const wild = 0.5 + (wobble01(x, z, 5) - 0.5) * 0.3 + (r() - 0.5) * 0.08;
    // Stretch 0.3-0.95 over the ramp so a stressed parcel reads clearly different from a healthy one.
    return [ramp(stops, (field * f.cov + wild * (1 - f.cov) - 0.3) / 0.65), 0.86];
  });
}

function drawEcostress(c: Ctx) {
  // ~70 m pixels: medium mosaic. Hotter where the demo stress is higher (plants cool by transpiring).
  const stops = ["#3b5bdb", "#2fb5a8", "#f4d03f", "#c0392b"];
  const r = rng(47);
  cells(c, 30, 23, 1, (x, z) => {
    const f = fieldAt(c.geoms, c.stress, x, z);
    const heat = 0.3 + 0.62 * f.stress * f.cov + 0.1 * (1 - f.cov) + (r() - 0.5) * 0.1;
    return [ramp(stops, heat), 0.84];
  });
}

function drawSrtm(c: Ctx) {
  // Elevation tint plus contour lines from the same ground the scene is built on.
  const { ctx, W, H } = c;
  const img = ctx.createImageData(W, H);
  const step = 0.09;
  const stops = ["#5e8fbf", "#9bb572", "#c9b27a"];
  const eps = 0.06;
  for (let py = 0; py < H; py++) {
    const z = worldZ(py + 0.5, H);
    for (let px = 0; px < W; px++) {
      const x = worldX(px + 0.5, W);
      const h = baseHeight(x, z);
      const gx = (baseHeight(x + eps, z) - baseHeight(x - eps, z)) / (2 * eps);
      const gz = (baseHeight(x, z + eps) - baseHeight(x, z - eps)) / (2 * eps);
      const grad = Math.max(0.02, Math.hypot(gx, gz));
      const f = (((h / step) % 1) + 1) % 1;
      const dist = (Math.min(f, 1 - f) * step) / grad;
      const line = 1 - smoothstep(0.02, 0.065, dist);
      const tint = ramp(stops, (h + 0.45) / 1.0);
      const edge = Math.min(x + OVERLAY.w / 2, OVERLAY.w / 2 - x, z + OVERLAY.d / 2, OVERLAY.d / 2 - z);
      const feather = smoothstep(0, 0.9, edge);
      const o = (py * W + px) * 4;
      const t = line * 0.9;
      img.data[o] = tint[0] * (1 - t) + 70 * t;
      img.data[o + 1] = tint[1] * (1 - t) + 50 * t;
      img.data[o + 2] = tint[2] * (1 - t) + 30 * t;
      img.data[o + 3] = 255 * Math.min(1, (0.62 + 0.38 * line) * feather);
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawErosion(c: Ctx) {
  // Runoff risk rises with the local slope and falls with ground cover. Same terrain and demo parcels as the scene.
  const stops = ["#9bb572", "#e8c84a", "#d2492a"];
  const eps = 0.2;
  cells(c, 58, 44, 0.5, (x, z) => {
    const gx = (baseHeight(x + eps, z) - baseHeight(x - eps, z)) / (2 * eps);
    const gz = (baseHeight(x, z + eps) - baseHeight(x, z - eps)) / (2 * eps);
    const slope = smoothstep(0.02, 0.32, Math.hypot(gx, gz));
    const f = fieldAt(c.geoms, c.stress, x, z, c.cover);
    const bare = 1 - Math.min(1, f.cover * 1.05);
    const risk = f.cov > 0.05 ? 0.12 + 0.55 * slope * (0.35 + 0.65 * bare) + 0.3 * bare * f.cov : 0.1 + 0.25 * slope;
    const edge = Math.min(x + OVERLAY.w / 2, OVERLAY.w / 2 - x, z + OVERLAY.d / 2, OVERLAY.d / 2 - z);
    return [ramp(stops, risk), (f.cov > 0.05 ? 0.82 : 0.42) * smoothstep(0, 0.9, edge)];
  });
}

const painters: Record<LayerMode, (c: Ctx) => void> = {
  context: drawContext,
  smap: drawSmap,
  gpm: drawGpm,
  power: drawPower,
  hls: drawHls,
  ecostress: drawEcostress,
  srtm: drawSrtm,
  erosion: drawErosion,
};

/** Paints one overlay to a canvas texture. Client only (uses document). */
export function createLayerTexture(mode: LayerMode, geoms: ZoneGeom[], stress: number[], cover?: number[]) {
  const W = 640;
  const H = Math.round((W * OVERLAY.d) / OVERLAY.w);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  painters[mode]({ ctx, W, H, geoms, stress, cover });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
