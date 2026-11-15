import { between, seeded } from "@/lib/random";
import { formatNumber, formatQ, round, sum } from "@/lib/utils";
import { farms } from "@/lib/mock/farms";
import { profitabilityRows, totals } from "@/lib/mock/finance";
import type { Kpi, MillKpi } from "@/types";

const caneRows = profitabilityRows.filter((r) => r.cropId.startsWith("cane"));
/** Lots in establishment have no harvest yet and are excluded from yield averages. */
const producingCane = caneRows.filter((r) => r.productionT > 0);
const ownCaneT = sum(producingCane.map((r) => r.productionT));
const ownCaneHa = sum(producingCane.map((r) => r.areaHa));

/** Own farms supply about one fifth of the mill's cane; the rest is contract growers. */
export const ownShare = 0.21;
export const millCaneT = Math.round(ownCaneT / ownShare);

export const supplySources = [
  { label: "Own farms", value: round(millCaneT * ownShare) },
  { label: "Contract growers", value: round(millCaneT * 0.54) },
  { label: "Associated cooperatives", value: round(millCaneT * 0.25) },
];

const weekShape = [0.55, 0.85, 0.96, 1.0, 0.98, 1.02, 0.94, 0.7, 1.01, 1.03, 1.0, 0.99, 1.04, 1.02, 0.96, 1.0, 1.03, 0.62, 0.9, 1.01, 1.0, 0.97, 0.93, 0.84, 0.66, 0.38];

const weekRand = seeded("weekly-crushing");
const shapeTotal = sum(weekShape);

const weekLabels = [
  "17 Nov", "24 Nov", "01 Dec", "08 Dec", "15 Dec", "22 Dec", "29 Dec", "05 Jan", "12 Jan",
  "19 Jan", "26 Jan", "02 Feb", "09 Feb", "16 Feb", "23 Feb", "02 Mar", "09 Mar", "16 Mar",
  "23 Mar", "30 Mar", "06 Apr", "13 Apr", "20 Apr", "27 Apr", "04 May", "11 May",
];

export const weeklyCrushing = weekShape.map((shape, i) => ({
  label: weekLabels[i],
  value: Math.round((millCaneT * shape) / shapeTotal * between(weekRand, 0.98, 1.02)),
}));

export const weeklyRecovery = weekShape.map((_, i) => {
  const curve = 9.7 + 1.4 * Math.sin((i / 25) * Math.PI) ** 0.8 - (i > 22 ? 0.2 : 0);
  return { label: weekLabels[i], value: round(curve + between(weekRand, -0.12, 0.12), 2) };
});

export const recoveryTarget = 10.6;

export const tchByFarm = farms
  .map((farm) => {
    const rows = producingCane.filter((r) => r.farmId === farm.id);
    if (rows.length === 0) return null;
    const t = sum(rows.map((r) => r.productionT));
    const ha = sum(rows.map((r) => r.areaHa));
    return { label: farm.name.replace("Finca ", ""), value: round(t / ha, 1) };
  })
  .filter((v): v is { label: string; value: number } => v !== null)
  .sort((a, b) => b.value - a.value);

export const downtimeCauses = [
  { label: "Rain delays", value: 58 },
  { label: "Mill tandem — mechanical", value: 62 },
  { label: "Cane supply gaps", value: 41 },
  { label: "Cleaning & sanitation", value: 30 },
  { label: "Boiler / power", value: 22 },
  { label: "Other", value: 14 },
];

export const seasonHistoryKpi = [
  { season: "2021/22", tch: 86.2, recovery: 10.1 },
  { season: "2022/23", tch: 90.4, recovery: 10.3 },
  { season: "2023/24", tch: 93.7, recovery: 10.4 },
  { season: "2024/25", tch: 95.9, recovery: 10.5 },
  { season: "2025/26", tch: round(ownCaneT / ownCaneHa, 1), recovery: 10.62 },
];

const recovery = 10.62;
const sugarT = Math.round((millCaneT * recovery) / 100);

export const kpis: Kpi[] = [
  {
    id: "cane",
    label: "Cane crushed",
    value: formatNumber(millCaneT / 1000, 0),
    unit: "kt",
    delta: "+4.1% vs 2024/25",
    trend: "up",
    good: true,
    spark: [78, 81, 84, 88, 90, 93, 96, 100],
  },
  {
    id: "tch",
    label: "Cane yield (own farms)",
    value: formatNumber(ownCaneT / ownCaneHa, 1),
    unit: "t/ha",
    delta: "+2.8%",
    trend: "up",
    good: true,
    spark: [86, 90, 93, 96, 95, 97, 99, 100],
  },
  {
    id: "sugar",
    label: "Raw sugar produced",
    value: formatNumber(sugarT / 1000, 1),
    unit: "kt",
    delta: "+5.0%",
    trend: "up",
    good: true,
    spark: [74, 79, 83, 86, 90, 93, 96, 100],
  },
  {
    id: "recovery",
    label: "Overall recovery",
    value: recovery.toFixed(2),
    unit: "%",
    delta: "+0.12 pts",
    trend: "up",
    good: true,
    spark: [97, 98, 98, 99, 99, 100, 99, 100],
  },
  {
    id: "cost",
    label: "Own-farm cost per tonne cane",
    value: formatQ(Math.round(sum(caneRows.map((r) => r.totalCost)) / ownCaneT)),
    unit: "/ t",
    delta: "+1.9%",
    trend: "up",
    good: false,
    spark: [92, 94, 95, 96, 97, 98, 99, 100],
  },
  {
    id: "margin",
    label: "Portfolio margin",
    value: `${totals.marginPct}`,
    unit: "%",
    delta: "+1.4 pts",
    trend: "up",
    good: true,
    spark: [84, 88, 93, 91, 95, 97, 99, 100],
  },
  {
    id: "water",
    label: "Water per tonne cane",
    value: "108",
    unit: "m³/t",
    delta: "-3.5%",
    trend: "down",
    good: true,
    spark: [118, 116, 114, 113, 112, 111, 109, 108],
  },
  {
    id: "safety",
    label: "Lost-time injury rate",
    value: "0.82",
    unit: "/200k h",
    delta: "-0.21",
    trend: "down",
    good: true,
    spark: [1.4, 1.3, 1.25, 1.1, 1.05, 0.98, 0.9, 0.82],
  },
];

export const millKpis: MillKpi[] = [
  { id: "m1", area: "Milling", label: "Crushing rate", unit: "t cane/h", actual: 772, target: 790, higherIsBetter: true, decimals: 0 },
  { id: "m2", area: "Milling", label: "Time efficiency", unit: "%", actual: 91.2, target: 92, higherIsBetter: true, decimals: 1 },
  { id: "m3", area: "Milling", label: "Lost time", unit: "%", actual: 8.8, target: 8, higherIsBetter: false, decimals: 1 },
  { id: "m4", area: "Milling", label: "Pol extraction", unit: "%", actual: 96.1, target: 96.5, higherIsBetter: true, decimals: 1 },
  { id: "m5", area: "Cane quality", label: "Pol % cane", unit: "%", actual: 13.31, target: 13.2, higherIsBetter: true, decimals: 2 },
  { id: "m6", area: "Cane quality", label: "Fiber % cane", unit: "%", actual: 14.4, target: 14, higherIsBetter: false, decimals: 1 },
  { id: "m7", area: "Cane quality", label: "Trash % cane", unit: "%", actual: 6.1, target: 5, higherIsBetter: false, decimals: 1 },
  { id: "m8", area: "Cane quality", label: "Cut-to-crush time", unit: "h", actual: 24.5, target: 24, higherIsBetter: false, decimals: 1 },
  { id: "m9", area: "Fabrication", label: "Overall recovery", unit: "%", actual: 10.62, target: 10.6, higherIsBetter: true, decimals: 2 },
  { id: "m10", area: "Fabrication", label: "ATR", unit: "kg/t", actual: 117.4, target: 115, higherIsBetter: true, decimals: 1 },
  { id: "m11", area: "Energy", label: "Steam per tonne cane", unit: "kg/t", actual: 480, target: 470, higherIsBetter: false, decimals: 0 },
  { id: "m12", area: "Energy", label: "Boiler efficiency", unit: "%", actual: 86.3, target: 87, higherIsBetter: true, decimals: 1 },
  { id: "m13", area: "Energy", label: "Electricity exported", unit: "kWh/t cane", actual: 38.4, target: 36, higherIsBetter: true, decimals: 1 },
  { id: "m14", area: "Environment", label: "Mill water use", unit: "m³/t cane", actual: 0.9, target: 1.0, higherIsBetter: false, decimals: 2 },
];
