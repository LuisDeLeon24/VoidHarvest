import type {
  RegionAgriSummary,
  RegionHazardSummary,
  RegionReport,
  RegionRisk,
  StoredAgriPrice,
} from "@/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { computeRiskExposure } from "@/lib/services/risk";

function fail(context: string, message: string | undefined): never {
  throw new Error(`Report query failed (${context}): ${message ?? "unknown"}`);
}

/**
 * Assembles the regional research report: agronomy areas, hazard exposure,
 * basic-grain prices and spatial risk, all read from Supabase (PostgREST) plus
 * one PostGIS aggregation for risk.
 */
export async function getRegionReport(): Promise<RegionReport> {
  const supabase = createServerSupabaseClient();

  const [regions, hazards, prices] = await Promise.all([
    supabase.from("region_agri_summary").select("*"),
    supabase.from("region_hazard_summary").select("*"),
    supabase
      .from("agri_prices")
      .select("product,measure,price,currency,observed_at,market")
      .order("observed_at", { ascending: false })
      .limit(500),
  ]);

  if (regions.error) fail("region_agri_summary", regions.error.message);
  if (hazards.error) fail("region_hazard_summary", hazards.error.message);
  if (prices.error) fail("agri_prices", prices.error.message);

  let risk: RegionRisk[] = [];
  try {
    const exposures = await computeRiskExposure();
    risk = exposures.map((row) => ({
      codigo_mun: row.codigo_mun,
      hazard: row.hazard,
      exposure: row.exposure,
    }));
  } catch {
    // Risk is optional: the report still renders without the PostGIS layer.
    risk = [];
  }

  return {
    regions: (regions.data ?? []) as RegionAgriSummary[],
    hazards: (hazards.data ?? []) as RegionHazardSummary[],
    prices: (prices.data ?? []) as StoredAgriPrice[],
    risk,
    generatedAt: new Date().toISOString(),
  };
}
