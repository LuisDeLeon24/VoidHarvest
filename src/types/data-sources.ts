/** Shared types for the public-data ingestion pipeline. */

export type CkanPortal = "senacyt" | "ine";

export type DataSourceId = "hdx" | "ckan" | "wfs";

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
