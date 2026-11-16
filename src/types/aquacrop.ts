/** Types mirroring the FastAPI responses from voidharvest-api. */

export type AquacropHealth = {
  status: string;
  model: string;
  version: string;
};

export type AquacropPresetSummary = {
  slug: string;
  name: string;
  description: string | null;
  seasons: number | null;
  years: number | null;
  updated_at: string | null;
  computed: boolean;
  computed_at: string | null;
  mean_dry_yield_tonne_ha: number | null;
  mean_fresh_yield_tonne_ha: number | null;
  status?: string;
};

export type AquacropFinalStats = Record<string, string | number | null>;

export type AquacropRotationSeason = {
  index: number;
  crop: string;
  sim_start_time: string;
  sim_end_time: string;
  execution_time_seconds: number;
  final_stats: AquacropFinalStats[];
};

export type AquacropRotationSummary = {
  n_seasons: number;
  mean_dry_yield_tonne_ha: number | null;
  mean_fresh_yield_tonne_ha: number | null;
  total_seasonal_irrigation_mm: number;
  carry_water_between_seasons: boolean;
};

export type AquacropRotationResult = {
  success: boolean;
  seasons: AquacropRotationSeason[];
  summary: AquacropRotationSummary;
};

export type AquacropPresetDetail = {
  slug: string;
  name: string;
  definition: Record<string, unknown>;
  source: "supabase" | "local";
  years: number | null;
  model_version: string | null;
  computed_at: string | null;
  computed: boolean;
  mean_dry_yield_tonne_ha: number | null;
  mean_fresh_yield_tonne_ha: number | null;
  result: AquacropRotationResult | null;
};

export type AquacropPresetList = {
  presets: AquacropPresetSummary[];
};



