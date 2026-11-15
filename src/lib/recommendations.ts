import { departmentById } from "@/lib/mock/departments";
import { plants } from "@/lib/mock/plants";
import { clamp } from "@/lib/utils";
import type { CropRecommendation, Plant } from "@/types";

/**
 * 1 at the centre of the envelope, 0.7 at its edges, decaying to 0 once the
 * value is further outside the envelope than `tolerance`.
 */
function rangeFit(value: number, [min, max]: [number, number], tolerance: number) {
  if (value >= min && value <= max) {
    const half = (max - min) / 2 || 1;
    const offset = Math.abs(value - (min + max) / 2) / half;
    return 1 - 0.3 * offset;
  }
  const distance = value < min ? min - value : value - max;
  return clamp(0.7 - (0.7 * distance) / tolerance, 0, 0.7);
}

/**
 * Rank catalog plants for a department + municipality using altitude and
 * rainfall envelopes, boosted when the crop is curated for the department
 * or has guaranteed offtake at the mill.
 */
export function recommendCrops(
  departmentId: string,
  municipalityName: string,
): CropRecommendation[] {
  const department = departmentById(departmentId);
  const municipality = department?.municipalities.find((m) => m.name === municipalityName);
  if (!department || !municipality) return [];

  const results: CropRecommendation[] = plants.map((plant: Plant) => {
    const alt = rangeFit(municipality.altitudeM, plant.altitudeM, 400);
    const rain = rangeFit(municipality.rainfallMm, plant.rainfallMm, 900);
    const curated = department.curatedCropIds.includes(plant.id);
    const offtake = plant.category === "Sugar";
    const score = clamp(
      Math.round(100 * (0.55 * alt + 0.45 * rain)) + (curated ? 6 : 0) + (offtake ? 5 : 0),
      0,
      99,
    );

    const inAlt = municipality.altitudeM >= plant.altitudeM[0] && municipality.altitudeM <= plant.altitudeM[1];
    const inRain = municipality.rainfallMm >= plant.rainfallMm[0] && municipality.rainfallMm <= plant.rainfallMm[1];
    const reasons = [
      inAlt
        ? `${municipality.altitudeM} m is inside the ${plant.altitudeM[0]}–${plant.altitudeM[1]} m envelope`
        : `${municipality.altitudeM} m is outside the ${plant.altitudeM[0]}–${plant.altitudeM[1]} m envelope`,
      inRain
        ? `rainfall ${municipality.rainfallMm} mm/yr is inside ${plant.rainfallMm[0]}–${plant.rainfallMm[1]} mm`
        : `rainfall ${municipality.rainfallMm} mm/yr is outside ${plant.rainfallMm[0]}–${plant.rainfallMm[1]} mm`,
    ];
    if (curated) reasons.push(`curated for ${department.name}`);
    if (offtake) reasons.push("guaranteed offtake at the own mill");

    return { plant, score, reason: reasons.join("; ") };
  });

  return results.sort((a, b) => b.score - a.score);
}
