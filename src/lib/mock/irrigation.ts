import { round } from "@/lib/utils";
import { farms } from "@/lib/mock/farms";
import { profitabilityRows } from "@/lib/mock/finance";
import type { IrrigationMethod, IrrigationRecord, MonthlyWater } from "@/types";

const methodProfile: Record<
  Exclude<IrrigationMethod, "Rain-fed">,
  { costPerM3: number; efficiency: number; kwhPerM3: number }
> = {
  Drip: { costPerM3: 0.32, efficiency: 90, kwhPerM3: 0.35 },
  "Center pivot": { costPerM3: 0.27, efficiency: 82, kwhPerM3: 0.3 },
  Sprinkler: { costPerM3: 0.35, efficiency: 75, kwhPerM3: 0.42 },
  Furrow: { costPerM3: 0.12, efficiency: 55, kwhPerM3: 0.05 },
};

const profile: Record<string, { source: string; licence: string; targetUsage: number }> = {
  "1": { source: "Río Coyolate (surface intake)", licence: "MARN-AG-0412/2021", targetUsage: 0.78 },
  "2": { source: "Río Sis + 2 deep wells", licence: "MARN-AG-0188/2019", targetUsage: 0.88 },
  "3": { source: "Río Madre Vieja canal", licence: "MARN-AG-0097/2017", targetUsage: 1.04 },
  "4": { source: "Río Ocosito (surface intake)", licence: "MARN-AG-0533/2022", targetUsage: 0.69 },
  "5": { source: "4 wells — Chiquimulilla aquifer", licence: "MARN-AG-0275/2020", targetUsage: 0.93 },
  "8": { source: "Río Michatoya canal", licence: "MARN-AG-0351/2021", targetUsage: 0.82 },
  "10": { source: "Río Nahualate (surface intake)", licence: "MARN-AG-0064/2016", targetUsage: 0.91 },
};

export const irrigationRecords: IrrigationRecord[] = farms
  .filter((farm) => farm.irrigation !== "Rain-fed")
  .map((farm) => {
    const method = farm.irrigation as Exclude<IrrigationMethod, "Rain-fed">;
    const rows = profitabilityRows.filter((r) => r.farmId === farm.id);
    const totalCost = rows.reduce((n, r) => n + r.costs.Irrigation, 0);
    const p = methodProfile[method];
    const meta = profile[farm.id];
    const usedM3 = Math.round(totalCost / p.costPerM3);
    const allocatedM3 = Math.round(usedM3 / meta.targetUsage);
    const usagePct = round((usedM3 / allocatedM3) * 100, 1);
    const irrigatedHa = round(
      rows.filter((r) => r.costs.Irrigation > 0).reduce((n, r) => n + r.areaHa, 0),
      1,
    );
    return {
      farmId: farm.id,
      method,
      source: meta.source,
      irrigatedHa,
      allocatedM3,
      usedM3,
      costPerM3: p.costPerM3,
      totalCost,
      energyKwh: Math.round(usedM3 * p.kwhPerM3),
      efficiencyPct: p.efficiency,
      licence: meta.licence,
      usagePct,
      compliance: usagePct > 100 ? "Exceeded" : usagePct >= 85 ? "Near limit" : "Within limit",
    };
  });

const months = ["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr"];
const usageShape = [0.03, 0.02, 0.02, 0.02, 0.02, 0.03, 0.09, 0.15, 0.18, 0.18, 0.17, 0.09];
const quotaShape = [0.05, 0.04, 0.04, 0.04, 0.04, 0.05, 0.09, 0.14, 0.16, 0.16, 0.15, 0.04];
const rainfall = [380, 420, 340, 360, 450, 330, 120, 25, 10, 15, 40, 120];

const totalUsed = irrigationRecords.reduce((n, r) => n + r.usedM3, 0);
const totalAllocated = irrigationRecords.reduce((n, r) => n + r.allocatedM3, 0);

export const monthlyWater: MonthlyWater[] = months.map((month, i) => ({
  month,
  usedM3: Math.round(totalUsed * usageShape[i]),
  limitM3: Math.round(totalAllocated * quotaShape[i]),
  rainfallMm: rainfall[i],
}));

export const irrigationTotals = {
  usedM3: totalUsed,
  allocatedM3: totalAllocated,
  cost: irrigationRecords.reduce((n, r) => n + r.totalCost, 0),
  energyKwh: irrigationRecords.reduce((n, r) => n + r.energyKwh, 0),
  irrigatedHa: round(irrigationRecords.reduce((n, r) => n + r.irrigatedHa, 0), 1),
};

export const rainFedFarmIds = farms.filter((f) => f.irrigation === "Rain-fed").map((f) => f.id);

export const complianceLimits = [
  { id: "l1", rule: "Surface-water abstraction licence (annual volume)", authority: "MARN", basis: "Per-farm licence allocation", status: "Tracked" },
  { id: "l2", rule: "Minimum ecological flow downstream of intake", authority: "MARN / municipal", basis: "≥ 20% of dry-season mean flow", status: "Tracked" },
  { id: "l3", rule: "Wastewater reuse in fertigation (vinasse)", authority: "MSPAS / MARN", basis: "Max 100 m³/ha/yr, no application within 50 m of water body", status: "Tracked" },
  { id: "l4", rule: "Internal efficiency target (volume per tonne of cane)", authority: "Ingenio del Pacífico", basis: "≤ 120 m³/t cane equivalent", status: "Tracked" },
];
