import { createServerSupabaseClient } from "./server";
import type {
  StoredCkanPackage,
  StoredData,
  StoredHdxDataset,
  StoredIngestRun,
  StoredSpatialLayer,
} from "@/types";

function fail(context: string, message: string | undefined): never {
  throw new Error(`Supabase query failed (${context}): ${message ?? "unknown"}`);
}

/** Reads the agronomy datasets persisted by the ETL from Supabase. */
export async function getStoredData(): Promise<StoredData> {
  const supabase = createServerSupabaseClient();

  const [hdx, ckan, layers, runs, hdxCount, senacyt, ine, resources, features] =
    await Promise.all([
      supabase
        .from("hdx_datasets")
        .select("dataset_id,title,organization,updated_at")
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase
        .from("ckan_packages")
        .select("portal,package_id,title,organization,updated_at")
        .order("updated_at", { ascending: false })
        .limit(100),
      supabase
        .from("spatial_layer_counts")
        .select("layer,features")
        .order("features", { ascending: false }),
      supabase
        .from("ingest_runs")
        .select("id,source,status,records,started_at,finished_at")
        .order("started_at", { ascending: false })
        .limit(20),
      supabase.from("hdx_datasets").select("*", { count: "exact", head: true }),
      supabase
        .from("ckan_packages")
        .select("*", { count: "exact", head: true })
        .eq("portal", "senacyt"),
      supabase
        .from("ckan_packages")
        .select("*", { count: "exact", head: true })
        .eq("portal", "ine"),
      supabase
        .from("ckan_resources")
        .select("*", { count: "exact", head: true }),
      supabase
        .from("spatial_features")
        .select("*", { count: "exact", head: true }),
    ]);

  if (hdx.error) fail("hdx_datasets", hdx.error.message);
  if (ckan.error) fail("ckan_packages", ckan.error.message);
  if (layers.error) fail("spatial_layer_counts", layers.error.message);
  if (runs.error) fail("ingest_runs", runs.error.message);

  return {
    hdx: (hdx.data ?? []) as StoredHdxDataset[],
    ckan: (ckan.data ?? []) as StoredCkanPackage[],
    layers: (layers.data ?? []) as StoredSpatialLayer[],
    runs: (runs.data ?? []) as StoredIngestRun[],
    counts: {
      hdx: hdxCount.count ?? 0,
      senacyt: senacyt.count ?? 0,
      ine: ine.count ?? 0,
      resources: resources.count ?? 0,
      features: features.count ?? 0,
    },
  };
}
