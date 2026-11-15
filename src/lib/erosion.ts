import { clamp } from "@/lib/utils";
import type { RiskClass } from "@/types";

export const riskClasses: RiskClass[] = ["Low", "Moderate", "High", "Severe"];

/** Soil loss thresholds in t/ha/yr. */
export function classifyRisk(soilLoss: number): RiskClass {
  if (soilLoss < 5) return "Low";
  if (soilLoss < 15) return "Moderate";
  if (soilLoss < 40) return "High";
  return "Severe";
}

export const riskStyle: Record<RiskClass, { fill: string; stroke: string; text: string; range: string }> = {
  Low: { fill: "#CFE3C8", stroke: "#4F7A4A", text: "text-leaf", range: "< 5 t/ha/yr" },
  Moderate: { fill: "#F5E3A8", stroke: "#B8912A", text: "text-amber-700", range: "5–15 t/ha/yr" },
  High: { fill: "#F3BE8A", stroke: "#C2610F", text: "text-harvest", range: "15–40 t/ha/yr" },
  Severe: { fill: "#EFA0A0", stroke: "#A12B3A", text: "text-crimson", range: "> 40 t/ha/yr" },
};

/** Interpolate between two hex colors. */
function mix(a: [number, number, number], b: [number, number, number], t: number) {
  const k = clamp(t, 0, 1);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function moistureFill(value: number) {
  // 0.12 (dry, sand) -> 0.42 (wet, blue)
  return mix([236, 222, 180], [112, 150, 214], (value - 0.12) / 0.3);
}

export function slopeFill(slopePct: number) {
  return mix([222, 232, 200], [176, 120, 90], slopePct / 28);
}

export function rainfallFill(mm: number) {
  return mix([232, 238, 244], [74, 120, 196], mm / 380);
}

export type ErosionLayer = "risk" | "moisture" | "slope" | "rainfall";

export const erosionLayers: Array<{
  id: ErosionLayer;
  label: string;
  source: string;
  unit: string;
}> = [
  { id: "risk", label: "RUSLE risk", source: "Computed from R·K·LS·C·P", unit: "t/ha/yr" },
  { id: "moisture", label: "Soil moisture", source: "NASA SMAP L4", unit: "m³/m³" },
  { id: "slope", label: "Slope", source: "NASA SRTM 30 m", unit: "%" },
  { id: "rainfall", label: "Rainfall (30 d)", source: "NASA GPM IMERG", unit: "mm" },
];
