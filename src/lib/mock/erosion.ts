import { classifyRisk } from "@/lib/erosion";
import { between, seeded } from "@/lib/random";
import { clamp, round, sum } from "@/lib/utils";
import { allZones, farms } from "@/lib/mock/farms";
import { plantById } from "@/lib/mock/plants";
import type { ErosionSeries, ErosionSuggestion, ErosionZone } from "@/types";

export const erosionZones: ErosionZone[] = allZones.map(({ farm, zone }) => {
  const rand = seeded(`erosion-${zone.id}`);
  const plant = plantById(zone.cropId)!;

  const rainfall30d = round((farm.annualRainfallMm / 12) * between(rand, 0.55, 1.3));
  const soilMoisture = round(clamp(0.1 + rainfall30d / 1150 + between(rand, -0.03, 0.04), 0.12, 0.42), 3);
  const rFactor = round(farm.annualRainfallMm * 2.1 * between(rand, 0.95, 1.05));
  const kFactor = round(between(rand, 0.018, 0.042), 3);
  const s = zone.slopePct;
  const lsFactor = round(0.065 + 0.0456 * s + 0.006541 * s * s, 2);
  const cFactor = round(
    zone.status === "Establishing" ? Math.min(plant.rusleC * 2.5, 0.6) : plant.rusleC,
    2,
  );
  const pFactor = round(between(rand, 0.55, 0.95), 2);
  const soilLoss = round(rFactor * kFactor * lsFactor * cFactor * pFactor, 1);

  return {
    zoneId: zone.id,
    farmId: farm.id,
    zoneName: zone.name,
    cropId: zone.cropId,
    areaHa: zone.areaHa,
    slopePct: zone.slopePct,
    soilMoisture,
    rainfall30d,
    rFactor,
    kFactor,
    lsFactor,
    cFactor,
    pFactor,
    soilLoss,
    risk: classifyRisk(soilLoss),
  };
});

export const erosionSeries: ErosionSeries[] = farms.map((farm) => {
  const rand = seeded(`series-${farm.id}`);
  const zones = erosionZones.filter((z) => z.farmId === farm.id);
  const avgMoisture = sum(zones.map((z) => z.soilMoisture)) / zones.length;
  const avgRain = sum(zones.map((z) => z.rainfall30d)) / zones.length;

  const moistureWeekly = Array.from({ length: 12 }, (_, i) =>
    round(
      clamp(avgMoisture + 0.05 - i * 0.006 + Math.sin(i * 0.9) * 0.025 + between(rand, -0.012, 0.012), 0.1, 0.45),
      3,
    ),
  );

  const raw = Array.from({ length: 30 }, () => (rand() < 0.45 ? 0 : -Math.log(1 - rand())));
  const total = sum(raw) || 1;
  const rainfallDaily = raw.map((v) => round((v / total) * avgRain, 1));

  return { farmId: farm.id, moistureWeekly, rainfallDaily };
});

export function farmErosionSummary(farmId: string) {
  const zones = erosionZones.filter((z) => z.farmId === farmId);
  const area = sum(zones.map((z) => z.areaHa));
  const weightedLoss = sum(zones.map((z) => z.soilLoss * z.areaHa)) / area;
  const worst = [...zones].sort((a, b) => b.soilLoss - a.soilLoss)[0];
  return {
    farmId,
    area: round(area, 1),
    meanSoilLoss: round(weightedLoss, 1),
    worst,
    risk: classifyRisk(weightedLoss),
    atRiskHa: round(
      sum(zones.filter((z) => z.risk === "High" || z.risk === "Severe").map((z) => z.areaHa)),
      1,
    ),
  };
}

export const farmErosionSummaries = farms.map((f) => farmErosionSummary(f.id));

function suggestionFor(zone: ErosionZone): Omit<ErosionSuggestion, "id" | "farmId"> {
  const plant = plantById(zone.cropId)!;
  const base = {
    priority: zone.risk === "Severe" || zone.risk === "High" ? ("High" as const) : zone.risk === "Moderate" ? ("Medium" as const) : ("Low" as const),
  };
  const slopeText = `${zone.slopePct}% slope, ${zone.soilLoss} t/ha/yr predicted loss`;

  if (zone.risk === "Low") {
    return {
      ...base,
      title: `${zone.zoneName}: maintain current ground cover`,
      detail: `${plant.commonName} on ${slopeText} is within tolerable limits. Keep trash blanket or canopy cover and re-run the model after any GPM event above 60 mm/day.`,
      expectedReductionPct: 5,
      estimatedCostQ: Math.round(zone.areaHa * 120),
    };
  }
  if (plant.category === "Grain" || plant.category === "Legume" || plant.category === "Oil crop") {
    return {
      ...base,
      title: `${zone.zoneName}: switch to no-till with residue retention`,
      detail: `${plant.commonName} leaves soil exposed (C = ${zone.cFactor}). On ${slopeText}, contour planting plus ≥ 60% residue cover is expected to cut loss substantially before the next rainy season.`,
      expectedReductionPct: 42,
      estimatedCostQ: Math.round(zone.areaHa * 950),
    };
  }
  if (plant.category === "Tree crop" || plant.category === "Fruit" || plant.category === "Industrial") {
    return {
      ...base,
      title: `${zone.zoneName}: contour hedgerows and living cover`,
      detail: `Establish vetiver barriers every 12 m of vertical drop and sow Arachis pintoi between rows. Target: ${slopeText}. Add sediment traps at the lower boundary.`,
      expectedReductionPct: 36,
      estimatedCostQ: Math.round(zone.areaHa * 2800),
    };
  }
  return {
    ...base,
    title: `${zone.zoneName}: green-cane harvest and contour furrows`,
    detail: `Keep a 6–8 t/ha trash blanket after harvest and re-align furrows to the contour. Target: ${slopeText}.`,
    expectedReductionPct: 28,
    estimatedCostQ: Math.round(zone.areaHa * 640),
  };
}

export const erosionSuggestions: ErosionSuggestion[] = farms.flatMap((farm) => {
  const zones = erosionZones
    .filter((z) => z.farmId === farm.id)
    .sort((a, b) => b.soilLoss - a.soilLoss);
  const picks = zones.filter((z) => z.risk !== "Low").slice(0, 3);
  const chosen = picks.length > 0 ? picks : zones.slice(0, 1);
  return chosen.map((zone, i) => ({
    id: `sug-${farm.id}-${i + 1}`,
    farmId: farm.id,
    ...suggestionFor(zone),
  }));
});
