import { between, pick, seeded } from "@/lib/random";
import { round } from "@/lib/utils";
import { farms } from "@/lib/mock/farms";
import { lots } from "@/lib/mock/lots";
import type { QualitySample, SampleStatus, SampleType } from "@/types";

interface Template {
  type: SampleType;
  analyte: string;
  unit: string;
  min: number | null;
  max: number | null;
  center: number;
  spread: number;
  decimals: number;
  method: string;
  lab: string;
}

const templates: Template[] = [
  { type: "Cane juice", analyte: "Brix", unit: "°Bx", min: 17, max: null, center: 19.6, spread: 2.3, decimals: 1, method: "ICUMSA GS 4/3-13", lab: "Mill Lab — Santa Lucía" },
  { type: "Cane juice", analyte: "Pol % cane", unit: "%", min: 12, max: null, center: 13.9, spread: 1.5, decimals: 2, method: "ICUMSA GS 1/3/4/7/8-13", lab: "Mill Lab — Santa Lucía" },
  { type: "Cane juice", analyte: "Purity", unit: "%", min: 82, max: null, center: 86.4, spread: 3.5, decimals: 1, method: "ICUMSA GS 2/3-1", lab: "Mill Lab — Santa Lucía" },
  { type: "Soil", analyte: "pH (H₂O)", unit: "pH", min: 5.5, max: 7.2, center: 6.3, spread: 0.9, decimals: 1, method: "NOM-021 / potentiometric", lab: "CENGICAÑA Soil Lab" },
  { type: "Soil", analyte: "Organic matter", unit: "%", min: 2.5, max: null, center: 3.6, spread: 1.4, decimals: 1, method: "Walkley–Black", lab: "CENGICAÑA Soil Lab" },
  { type: "Soil", analyte: "Phosphorus (Olsen)", unit: "ppm", min: 12, max: null, center: 17, spread: 8, decimals: 0, method: "Olsen", lab: "CENGICAÑA Soil Lab" },
  { type: "Irrigation water", analyte: "Electrical conductivity", unit: "dS/m", min: null, max: 1.5, center: 0.7, spread: 0.9, decimals: 2, method: "SM 2510 B", lab: "Laboratorio Ambiental USAC" },
  { type: "Irrigation water", analyte: "Nitrate", unit: "mg/L", min: null, max: 50, center: 24, spread: 30, decimals: 1, method: "SM 4500-NO3", lab: "Laboratorio Ambiental USAC" },
  { type: "Irrigation water", analyte: "Fecal coliforms", unit: "MPN/100 mL", min: null, max: 1000, center: 480, spread: 800, decimals: 0, method: "SM 9221 E", lab: "Laboratorio Ambiental USAC" },
  { type: "Residue screening", analyte: "Glyphosate", unit: "mg/kg", min: null, max: 0.05, center: 0.02, spread: 0.04, decimals: 3, method: "LC-MS/MS QuPPe", lab: "AgroLab Guatemala (ISO 17025)" },
  { type: "Residue screening", analyte: "Chlorpyrifos", unit: "mg/kg", min: null, max: 0.01, center: 0.004, spread: 0.01, decimals: 3, method: "GC-MS/MS QuEChERS", lab: "AgroLab Guatemala (ISO 17025)" },
  { type: "Residue screening", analyte: "Cadmium", unit: "mg/kg", min: null, max: 0.8, center: 0.35, spread: 0.7, decimals: 2, method: "ICP-MS", lab: "AgroLab Guatemala (ISO 17025)" },
  { type: "Raw sugar", analyte: "Polarization", unit: "°Z", min: 99.3, max: null, center: 99.55, spread: 0.35, decimals: 2, method: "ICUMSA GS 2/3-1", lab: "Mill Lab — Santa Lucía" },
  { type: "Raw sugar", analyte: "Moisture", unit: "%", min: null, max: 0.15, center: 0.09, spread: 0.1, decimals: 3, method: "ICUMSA GS 2/1/3-15", lab: "Mill Lab — Santa Lucía" },
  { type: "Raw sugar", analyte: "Color (ICUMSA)", unit: "IU", min: null, max: 1200, center: 880, spread: 450, decimals: 0, method: "ICUMSA GS 2/3-10", lab: "Mill Lab — Santa Lucía" },
];

function evaluate(value: number, t: Template): SampleStatus {
  const below = t.min !== null && value < t.min;
  const above = t.max !== null && value > t.max;
  if (below || above) return "Fail";
  const span = Math.abs((t.max ?? t.min ?? 1) * 0.05);
  const nearMax = t.max !== null && value > t.max - span;
  const nearMin = t.min !== null && value < t.min + span;
  return nearMax || nearMin ? "Warning" : "Pass";
}

const cropLots = lots.filter((l) => l.status !== "Harvested");

export const samples: QualitySample[] = Array.from({ length: 60 }, (_, i) => {
  const rand = seeded(`quality-${i}`);
  const t = templates[i % templates.length];
  const farm = pick(rand, farms);
  const lot = t.type === "Cane juice" || t.type === "Residue screening" || t.type === "Raw sugar" ? pick(rand, cropLots) : null;
  const day = Math.floor(between(rand, 0, 120));
  const collectedOn = new Date(Date.UTC(2026, 6, 1) + day * 86_400_000).toISOString().slice(0, 10);

  const pending = i % 13 === 4;
  let raw = t.center + (rand() - 0.5) * t.spread;
  const limit = t.max ?? t.min;
  if (limit !== null) {
    // Seed a realistic share of out-of-spec and borderline results.
    if (i % 11 === 7) {
      raw = t.max !== null ? limit * between(rand, 1.06, 1.3) : limit * between(rand, 0.85, 0.96);
    } else if (i % 7 === 2) {
      raw = t.max !== null ? limit * between(rand, 0.96, 0.99) : limit * between(rand, 1.01, 1.04);
    }
  }
  const value = pending ? null : round(raw, t.decimals);
  const status: SampleStatus = value === null ? "Pending" : evaluate(value, t);

  return {
    id: `QS-${String(2601 + i)}`,
    type: t.type,
    farmId: lot ? lot.farmId : farm.id,
    lotId: lot ? lot.id : null,
    collectedOn,
    lab: t.lab,
    method: t.method,
    analyte: t.analyte,
    value,
    unit: t.unit,
    limitMin: t.min,
    limitMax: t.max,
    decimals: t.decimals,
    status,
  };
}).sort((a, b) => b.collectedOn.localeCompare(a.collectedOn));

export const sampleTypes: SampleType[] = [
  "Cane juice",
  "Soil",
  "Irrigation water",
  "Residue screening",
  "Raw sugar",
];

export const qualitySummary = {
  total: samples.length,
  pass: samples.filter((s) => s.status === "Pass").length,
  warning: samples.filter((s) => s.status === "Warning").length,
  fail: samples.filter((s) => s.status === "Fail").length,
  pending: samples.filter((s) => s.status === "Pending").length,
};
