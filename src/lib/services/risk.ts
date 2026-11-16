import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Reads the PostGIS risk aggregation through Supabase HTTP RPC. The function is
 * defined in `src/lib/db/schema.sql`; report rendering treats this enrichment
 * as optional while an existing project applies the schema update.
 */

export const DEFAULT_HAZARD_LAYERS = [
  "indicadores_cc:areas_agricolas_deslizamientos",
  "indicadores_cc:areas_agricolas_inundaciones",
] as const;

export const DEFAULT_CROP_LAYER = "fisico_natural:agri_granos_basicos";

export interface RiskExposure {
  codigo_mun: string;
  municipio: string | null;
  hazard: string;
  exposure: number;
}

export async function computeRiskExposure(
  hazardLayers: readonly string[] = DEFAULT_HAZARD_LAYERS,
  cropLayer: string = DEFAULT_CROP_LAYER,
): Promise<RiskExposure[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.rpc("compute_risk_exposure", {
    p_hazard_layers: [...hazardLayers],
    p_crop_layer: cropLayer,
  });
  if (error) throw new Error(`Supabase RPC failed (compute_risk_exposure): ${error.message}`);
  return (data ?? []) as RiskExposure[];
}
