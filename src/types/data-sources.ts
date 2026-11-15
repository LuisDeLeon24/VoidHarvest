/** Shared types for the public-data ingestion pipeline. */

export type CkanPortal = "senacyt" | "ine";

export type DataSourceId = "hdx" | "ckan" | "wfs" | "prices";

export interface HdxDatasetResource {
  id: string;
  name?: string | null;
  format?: string | null;
  url?: string | null;
  mimetype?: string | null;
}

export interface HdxDatasetTag {
  name: string;
}

export interface HdxDataset {
  id: string;
  name?: string | null;
  title: string;
  notes?: string | null;
  organization?: { title?: string | null; name?: string | null } | null;
  tags?: HdxDatasetTag[];
  resources?: HdxDatasetResource[];
  metadata_modified?: string | null;
}

export interface CkanResource {
  id: string;
  name?: string | null;
  format?: string | null;
  url?: string | null;
  mimetype?: string | null;
  datastore_active?: boolean;
}

export interface CkanPackage {
  id: string;
  name?: string | null;
  title: string;
  notes?: string | null;
  organization?: { title?: string | null; name?: string | null } | null;
  resources?: CkanResource[];
  metadata_modified?: string | null;
}

export interface CkanSearchResult {
  count: number;
  results: CkanPackage[];
}

export interface GeoJsonGeometry {
  type: string;
  coordinates?: unknown;
}

export interface GeoJsonFeature<Properties = Record<string, unknown>> {
  type: "Feature";
  id?: string | number;
  geometry: GeoJsonGeometry | null;
  properties: Properties | null;
}

export interface GeoJsonFeatureCollection<
  Properties = Record<string, unknown>,
> {
  type: "FeatureCollection";
  crs?: { type: string; properties: { name: string } };
  features: GeoJsonFeature<Properties>[];
  totalFeatures?: number;
}

export interface WfsLayer {
  name: string;
}

/** A tabular preview of records read from a CKAN datastore or a CSV file. */
export interface TabularPreview {
  resourceId: string;
  resourceName: string | null;
  format: string | null;
  fields: string[];
  records: Record<string, unknown>[];
  total: number | null;
}

export interface IngestResult {
  source: string;
  records: number;
  durationMs: number;
}

/** Rows persisted in Supabase and read back through PostgREST. */
export interface StoredHdxDataset {
  dataset_id: string;
  title: string | null;
  organization: string | null;
  updated_at: string | null;
}

export interface StoredCkanPackage {
  portal: string;
  package_id: string;
  title: string | null;
  organization: string | null;
  updated_at: string | null;
}

export interface StoredSpatialLayer {
  layer: string;
  features: number;
}

export interface StoredIngestRun {
  id: number;
  source: string;
  status: string;
  records: number;
  started_at: string | null;
  finished_at: string | null;
}

export interface StoredData {
  hdx: StoredHdxDataset[];
  ckan: StoredCkanPackage[];
  layers: StoredSpatialLayer[];
  runs: StoredIngestRun[];
  counts: {
    hdx: number;
    senacyt: number;
    ine: number;
    resources: number;
    features: number;
  };
}

/** Regional agronomy aggregates read from `region_agri_summary`. */
export interface RegionAgriSummary {
  cod_dep: string;
  departamen: string;
  codigo_mun: string;
  municipio: string;
  basic_grains_ha: number;
  pasture_ha: number;
  dry_corridor_ha: number;
  forest_potential_ha: number;
}

/** Regional hazard exposure read from `region_hazard_summary`. */
export interface RegionHazardSummary {
  cod_dep: string;
  departamen: string;
  codigo_mun: string;
  municipio: string;
  hazard: string;
  hazard_ha: number;
}

/** A basic-grain wholesale price read from `agri_prices`. */
export interface StoredAgriPrice {
  product: string;
  measure: string | null;
  price: number;
  currency: string | null;
  observed_at: string | null;
  market: string | null;
}

/** A municipality's climate-risk exposure (from `computeRiskExposure`). */
export interface RegionRisk {
  codigo_mun: string;
  hazard: string;
  exposure: number;
}

/** Everything the /informes report needs, in one payload. */
export interface RegionReport {
  regions: RegionAgriSummary[];
  hazards: RegionHazardSummary[];
  prices: StoredAgriPrice[];
  risk: RegionRisk[];
  generatedAt: string;
}
