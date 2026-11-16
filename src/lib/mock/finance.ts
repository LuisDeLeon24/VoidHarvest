import { between, seeded } from "@/lib/random";
import { round, sum } from "@/lib/utils";
import { allZones } from "@/lib/mock/farms";
import { plantById } from "@/lib/mock/plants";
import type {
  CostCategory,
  MonthlyCashflow,
  ProfitabilityRow,
  SeasonSummary,
} from "@/types";

export const costCategories: CostCategory[] = [
  "Land preparation",
  "Planting material",
  "Fertilization",
  "Crop protection",
  "Irrigation",
  "Labor",
  "Harvest & transport",
  "Overhead",
];

const baseWeights: Record<CostCategory, number> = {
  "Land preparation": 0.08,
  "Planting material": 0.1,
  Fertilization: 0.2,
  "Crop protection": 0.12,
  Irrigation: 0,
  Labor: 0.2,
  "Harvest & transport": 0.18,
  Overhead: 0.08,
};

const irrigationWeight = { High: 0.16, Medium: 0.09, Low: 0.03 } as const;

export const reportingSeason = "2025/26";

function buildRows(): ProfitabilityRow[] {
  return allZones.map(({ farm, zone }) => {
    const plant = plantById(zone.cropId)!;
    const rand = seeded(`finance-${zone.id}`);

    const methodFactor = farm.irrigation === "Rain-fed" ? 0 : 1;
    const weights: Record<CostCategory, number> = {
      ...baseWeights,
      Irrigation: irrigationWeight[plant.irrigationDemand] * methodFactor,
    };
    const weightTotal = sum(Object.values(weights));
    const costPerHa = plant.costQPerHa * between(rand, 0.93, 1.1);
    const establishing = zone.status === "Establishing";

    const costs = {} as Record<CostCategory, number>;
    for (const category of costCategories) {
      const share = weights[category] / weightTotal;
      // Establishing blocks carry heavier land prep and planting cost.
      const boost =
        establishing && (category === "Land preparation" || category === "Planting material") ? 1.8 : 1;
      costs[category] = round(zone.areaHa * costPerHa * share * boost);
    }
    const totalCost = sum(Object.values(costs));

    const yieldTPerHa = establishing
      ? 0
      : round(plant.yieldTPerHa * between(rand, 0.86, 1.1), 2);
    const productionT = round(yieldTPerHa * zone.areaHa, 1);
    const priceQPerT = round(plant.priceQPerT * between(rand, 0.97, 1.04), 0);
    const revenue = round(productionT * priceQPerT);
    const margin = revenue - totalCost;

    return {
      id: zone.id,
      farmId: farm.id,
      zoneId: zone.id,
      zoneName: zone.name,
      cropId: zone.cropId,
      areaHa: zone.areaHa,
      yieldTPerHa,
      productionT,
      priceQPerT,
      revenue,
      costs,
      totalCost,
      margin,
      marginPct: revenue === 0 ? -100 : round((margin / revenue) * 100, 1),
    };
  });
}

export const profitabilityRows: ProfitabilityRow[] = buildRows();

export const totals = {
  areaHa: round(sum(profitabilityRows.map((r) => r.areaHa)), 1),
  productionT: round(sum(profitabilityRows.map((r) => r.productionT)), 0),
  revenue: sum(profitabilityRows.map((r) => r.revenue)),
  cost: sum(profitabilityRows.map((r) => r.totalCost)),
  irrigationCost: sum(profitabilityRows.map((r) => r.costs.Irrigation)),
  get margin() {
    return this.revenue - this.cost;
  },
  get marginPct() {
    return round((this.margin / this.revenue) * 100, 1);
  },
};

export const costByCategory = costCategories.map((category) => ({
  category,
  value: sum(profitabilityRows.map((r) => r.costs[category])),
}));

export function summarizeByFarm() {
  const farmIds = Array.from(new Set(profitabilityRows.map((r) => r.farmId)));
  return farmIds.map((farmId) => {
    const rows = profitabilityRows.filter((r) => r.farmId === farmId);
    const revenue = sum(rows.map((r) => r.revenue));
    const cost = sum(rows.map((r) => r.totalCost));
    const areaHa = sum(rows.map((r) => r.areaHa));
    return {
      farmId,
      areaHa: round(areaHa, 1),
      revenue,
      cost,
      irrigationCost: sum(rows.map((r) => r.costs.Irrigation)),
      margin: revenue - cost,
      marginPct: revenue === 0 ? -100 : round(((revenue - cost) / revenue) * 100, 1),
      marginPerHa: round((revenue - cost) / areaHa),
    };
  });
}

export function summarizeByCrop() {
  const cropIds = Array.from(new Set(profitabilityRows.map((r) => r.cropId)));
  return cropIds
    .map((cropId) => {
      const rows = profitabilityRows.filter((r) => r.cropId === cropId);
      const revenue = sum(rows.map((r) => r.revenue));
      const cost = sum(rows.map((r) => r.totalCost));
      const areaHa = sum(rows.map((r) => r.areaHa));
      return {
        cropId,
        areaHa: round(areaHa, 1),
        productionT: round(sum(rows.map((r) => r.productionT)), 0),
        revenue,
        cost,
        margin: revenue - cost,
        marginPct: revenue === 0 ? -100 : round(((revenue - cost) / revenue) * 100, 1),
        marginPerHa: round((revenue - cost) / areaHa),
      };
    })
    .sort((a, b) => b.margin - a.margin);
}

const history: Array<{
  season: string;
  area: number;
  prod: number;
  rev: number;
  cost: number;
  irr: number;
  forecast?: boolean;
}> = [
  { season: "2021/22", area: 0.88, prod: 0.81, rev: 0.74, cost: 0.8, irr: 0.78 },
  { season: "2022/23", area: 0.91, prod: 0.88, rev: 0.86, cost: 0.88, irr: 0.9 },
  { season: "2023/24", area: 0.94, prod: 0.93, rev: 0.97, cost: 0.93, irr: 1.04 },
  { season: "2024/25", area: 0.97, prod: 0.97, rev: 1.04, cost: 0.99, irr: 0.96 },
  { season: "2025/26", area: 1, prod: 1, rev: 1, cost: 1, irr: 1 },
  { season: "2026/27", area: 1.03, prod: 1.05, rev: 1.09, cost: 1.05, irr: 1.08, forecast: true },
];

export const seasons: SeasonSummary[] = history.map((h) => {
  const revenue = round(totals.revenue * h.rev);
  const cost = round(totals.cost * h.cost);
  const margin = revenue - cost;
  return {
    season: h.season,
    areaHa: round(totals.areaHa * h.area, 1),
    productionT: round(totals.productionT * h.prod),
    revenue,
    cost,
    irrigationCost: round(totals.irrigationCost * h.irr),
    margin,
    marginPct: round((margin / revenue) * 100, 1),
    forecast: h.forecast,
  };
});

const months = ["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr"];
const revenueShape = [0.02, 0.02, 0.03, 0.03, 0.04, 0.05, 0.12, 0.18, 0.2, 0.17, 0.1, 0.04];
const costShape = [0.1, 0.11, 0.11, 0.1, 0.09, 0.09, 0.08, 0.07, 0.07, 0.07, 0.06, 0.05];

export const cashflow: MonthlyCashflow[] = months.map((month, i) => ({
  month,
  revenue: round(totals.revenue * revenueShape[i]),
  cost: round(totals.cost * costShape[i]),
}));

export const priceAssumptions = [
  { item: "Sugarcane (delivered at mill)", unit: "Q / t cane", value: 285, change: "+3.6%" },
  { item: "Raw sugar export reference", unit: "USD / lb", value: 0.215, change: "+1.9%" },
  { item: "Diesel (industrial)", unit: "Q / gal", value: 31.4, change: "-2.1%" },
  { item: "Urea 46%", unit: "Q / 100 lb", value: 345, change: "-6.8%" },
  { item: "Field labor (daily wage + benefits)", unit: "Q / day", value: 138, change: "+5.0%" },
  { item: "Irrigation power tariff", unit: "Q / kWh", value: 1.12, change: "+2.4%" },
];

export const profitabilityInsights = [
  {
    id: "i1",
    title: "Irrigation is the fastest-growing cost line",
    body: "Irrigation spend rose 4% above the 2024/25 baseline while production grew 3%. Furrow-irrigated blocks on Finca El Naranjo and Finca La Esperanza use roughly 1.6× the water per tonne of drip-irrigated blocks. Converting 120 ha to drip could save an estimated Q 410K per season.",
  },
  {
    id: "i2",
    title: "Rotation crops are margin-neutral, not margin-positive",
    body: "Sorghum and soybean blocks break even at current prices, but they lower fertilizer demand in the following cane cycle by 14–18%. Credit that saving to the rotation when reviewing block-level profitability.",
  },
  {
    id: "i3",
    title: "Establishing blocks distort the season margin",
    body: "Blocks still in establishment (cane replant, avocado, pineapple) carry full cost with no revenue this season. Excluding them, the portfolio margin is approximately 3.2 points higher.",
  },
];
