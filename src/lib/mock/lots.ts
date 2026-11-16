import { between, pick, seeded } from "@/lib/random";
import { round } from "@/lib/utils";
import { allZones } from "@/lib/mock/farms";
import { plantById } from "@/lib/mock/plants";
import type { Lot, LotStatus, TraceEvent } from "@/types";

const destinations: Record<string, { name: string; type: Lot["destinationType"]; location: string }> = {
  cane: { name: "Planta Santa Lucía (own mill)", type: "Mill", location: "Santa Lucía Cotzumalguapa" },
  banana: { name: "Puerto Quetzal Export Terminal", type: "Export", location: "Puerto Quetzal" },
  plantain: { name: "Mercado Mayorista CENMA", type: "Domestic", location: "Guatemala City" },
  pineapple: { name: "Fresh Export Packhouse — Santo Tomás", type: "Export", location: "Puerto Santo Tomás" },
  lemon: { name: "Procesadora Cítricos del Sur", type: "Processor", location: "Tiquisate" },
  avocado: { name: "Packhouse Sacatepéquez", type: "Export", location: "Alotenango" },
  coffee: { name: "Beneficio Santa Rita (wet mill)", type: "Processor", location: "Antigua Guatemala" },
  cacao: { name: "Cooperativa Cacao del Sur", type: "Processor", location: "Mazatenango" },
  macadamia: { name: "Planta Macadamia Occidente", type: "Processor", location: "Chicacao" },
  rubber: { name: "Hulera Pacífico Processing Plant", type: "Processor", location: "Retalhuleu" },
  "oil-palm": { name: "Extractora del Sur", type: "Processor", location: "La Gomera" },
  corn: { name: "Silo Cooperativa Jutiapa", type: "Domestic", location: "Jutiapa" },
  sorghum: { name: "Agroindustria de Concentrados", type: "Domestic", location: "Escuintla" },
  soybean: { name: "Agroindustria de Concentrados", type: "Domestic", location: "Escuintla" },
  sesame: { name: "Exportadora de Ajonjolí SA", type: "Export", location: "Puerto Quetzal" },
};

function destinationFor(cropId: string) {
  const key = cropId.startsWith("cane") ? "cane" : cropId;
  return destinations[key] ?? destinations.corn;
}

const carriers = [
  "Transportes Cañeros del Sur",
  "Transportes La Costeña",
  "Logística Pacífico",
  "Fletes Hernández e Hijos",
  "Transportes Santa Rosalía",
];

const plateLetters = "BCDFGHJKLMNPRSTVWXYZ";

function plate(rand: () => number) {
  const digits = String(Math.floor(100 + rand() * 899));
  const letters = [0, 1, 2].map(() => plateLetters[Math.floor(rand() * plateLetters.length)]).join("");
  return `C-${digits}${letters}`;
}

function stamp(baseIso: string, addHours: number) {
  const date = new Date(Date.parse(`${baseIso}T05:30:00Z`) + addHours * 3_600_000);
  return date.toISOString().slice(0, 16).replace("T", " ");
}

function addDays(startUtc: number, days: number) {
  return new Date(startUtc + days * 86_400_000).toISOString().slice(0, 10);
}

const stepFlow: Array<{ status: LotStatus; step: string }> = [
  { status: "Harvested", step: "Harvested and tagged" },
  { status: "In transit", step: "Dispatched from farm gate" },
  { status: "Received", step: "Received and weighed" },
  { status: "Processed", step: "Processed / graded" },
  { status: "Dispatched", step: "Released to customer" },
];

function buildEvents(
  status: LotStatus,
  harvestDate: string,
  farmName: string,
  dest: { name: string; location: string },
  carrier: string,
  manager: string,
): TraceEvent[] {
  const events: TraceEvent[] = [];
  const reachedIndex = status === "On hold" ? 2 : stepFlow.findIndex((s) => s.status === status);
  const offsets = [0, 2, 8, 20, 44];
  const locations = [farmName, "Highway CA-2 / CA-9", dest.location, dest.name, dest.location];
  const actors = [manager, carrier, "Receiving weighbridge", "Quality lab", "Logistics desk"];
  for (let i = 0; i <= reachedIndex; i++) {
    events.push({
      at: stamp(harvestDate, offsets[i]),
      step: stepFlow[i].step,
      location: locations[i],
      actor: actors[i],
    });
  }
  if (status === "On hold") {
    events.push({
      at: stamp(harvestDate, 14),
      step: "Placed on hold — residue screening pending",
      location: dest.name,
      actor: "Quality lab",
    });
  }
  return events;
}

const candidates = allZones.filter(({ zone }) => zone.status !== "Establishing");

const rawLots = candidates.flatMap(({ farm, zone }) => {
  const plant = plantById(zone.cropId)!;
  return plant.category === "Sugar" ? [1, 2].map((n) => ({ farm, zone, plant, n })) : [{ farm, zone, plant, n: 1 }];
});

const caneStart = Date.UTC(2025, 10, 20);
const otherStart = Date.UTC(2026, 4, 5);

export const lots: Lot[] = rawLots
  .map(({ farm, zone, plant, n }, index) => {
    const rand = seeded(`lot-${zone.id}-${n}`);
    const isCane = plant.category === "Sugar";
    const harvestDate = isCane
      ? addDays(caneStart, Math.floor(between(rand, 0, 150)))
      : addDays(otherStart, Math.floor(between(rand, 0, 170)));
    const fraction = isCane ? between(rand, 0.16, 0.3) : between(rand, 0.1, 0.35);
    const weightT = Math.max(2.5, round(plant.yieldTPerHa * zone.areaHa * fraction, 1));
    const dest = destinationFor(zone.cropId);
    const carrier = pick(rand, carriers);

    let status: LotStatus = isCane ? "Processed" : "Dispatched";
    let date = harvestDate;
    const marker = index % 17;
    if (marker === 3 || marker === 11) {
      status = "On hold";
      date = "2026-11-" + (marker === 3 ? "09" : "12");
    } else if (marker === 5) {
      status = "In transit";
      date = "2026-11-13";
    } else if (marker === 8) {
      status = "Received";
      date = "2026-11-12";
    } else if (marker === 14) {
      status = "Harvested";
      date = "2026-11-14";
    }

    const r = rand();
    const grade: Lot["grade"] = r < 0.62 ? "A" : r < 0.9 ? "B" : "C";

    return {
      id: "",
      farmId: farm.id,
      zoneId: zone.id,
      cropId: zone.cropId,
      harvestDate: date,
      weightT,
      grade,
      destination: dest.name,
      destinationType: dest.type,
      carrier,
      vehicle: plate(rand),
      status,
      certifications: farm.certifications,
      events: buildEvents(status, date, farm.name, dest, carrier, farm.manager),
    } satisfies Lot;
  })
  .sort((a, b) => a.harvestDate.localeCompare(b.harvestDate))
  .map((lot, i) => ({ ...lot, id: `LT-2526-${String(101 + i).padStart(4, "0")}` }));

export const lotStatusCounts = (["Harvested", "In transit", "Received", "Processed", "Dispatched", "On hold"] as LotStatus[]).map(
  (status) => ({ status, count: lots.filter((l) => l.status === status).length }),
);
