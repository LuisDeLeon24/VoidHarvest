export interface FieldQuadrantMeasurement {
  quadrant_code: string;
  crop: string;
  neighboring_unmeasured_crop: string | null;
  soil_depth_cm: number;
  moisture_sensor_1_pct: number;
  moisture_sensor_2_pct: number;
  relative_moisture_avg_pct: number;
  soil_temperature_c: number;
  infiltration_seconds: number;
  tube_insertion_depth_cm: number;
  measured_on: string;
}

export interface FieldCampaignReport {
  method: {
    equipment: string[];
    moisture_calibration: string;
    sensor_installation_depth_cm: { min: number; max: number };
    infiltration_tube_diameter_cm: number;
    points_per_quadrant: number;
    measurement_days: number;
  };
  observations: {
    soil_temperature_range_c: { min: number; max: number };
    soil_appearance: string;
    unmeasured: string[];
  };
  comparisons: Array<{
    variable: string;
    comparison: string;
    reference_error: string;
    interpretation: string;
  }>;
  supported_claims: Array<{
    statement: string;
    evidence: string;
    strength: string;
  }>;
  not_claimed: string[];
  rotations: Array<{
    name: string;
    objective: string;
    supporting_data: string;
    risk_or_limitation: string;
    status: string;
  }>;
  rotation_scoring: {
    scale: string;
    criteria: string[];
    proposed_validation_sources: string[];
  };
  nasa_context: {
    source: string;
    product: string;
    grid_point: { latitude: number; longitude: number; resolution: string };
    period: { start: string; end: string; delayed_days: string[] };
    rainfall_total_mm: number;
    rainfall_mean_mm_per_day: number;
    rainfall_last_7_days_mm: number;
    air_temperature_mean_c: number;
    air_temperature_range_c: { min: number; max: number };
    surface_soil_moisture_range: { min: number; max: number };
    root_zone_soil_moisture_range: { min: number; max: number };
    interpretation: string[];
  };
  qualitative_ph: Array<{
    quadrant_code: string;
    bicarbonate_reaction: string;
    vinegar_reaction: string;
    reported_interpretations: string[];
  }>;
  data_quality_notes: string[];
  summary: string;
}

export interface FieldCampaign {
  id: string;
  title: string;
  project: string;
  site: string;
  municipality: string;
  department: string;
  measured_on: string;
  report: FieldCampaignReport;
  created_at: string;
  updated_at: string;
}

export interface FieldCampaignResponse {
  campaign: FieldCampaign;
  quadrants: FieldQuadrantMeasurement[];
}
