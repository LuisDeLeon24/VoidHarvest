import type {
  CkanPackage,
  CkanPortal,
  DataSourceId,
  GeoJsonGeometry,
  IngestResult,
} from "@/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CkanConnector, HdxConnector, WfsConnector } from "@/lib/connectors";
import {
  fetchHdxAgronomy,
  fetchIneAgronomy,
  fetchSenacytAgronomy,
} from "@/lib/services/agronomy-feed";
import { fetchAgriPrices, listPriceResources } from "@/lib/services/prices";

interface SyncOptions {
  hdxRows?: number;
  ckanRows?: number;
  ckanQuery?: string;
  wfsLayer?: string;
  wfsMaxFeatures?: number;
  wfsFilter?: string;
  all?: boolean;
}

const BATCH_SIZE = 250;
const MAX_SOURCE_RECORDS = 100;
const REPORT_WFS_LAYERS = [
  "fisico_natural:agri_granos_basicos",
  "fisico_natural:ganaderia_pasto_cultivado",
  "indicadores_cc:areas_agricolas_corredor_seco",
  "indicadores_cc:areas_agricolas_deslizamientos",
  "indicadores_cc:areas_agricolas_inundaciones",
] as const;
const REPORT_MUNICIPALITY_FILTER = "codigo_mun IN (302,401,501)";

export interface PipelineStorage {
  startRun(source: string): Promise<number>;
  finishRun(id: number, values: { status: string; records?: number; error?: string; finished_at: string }): Promise<void>;
  upsert(table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void>;
}

function fail(table: string, error: { message: string; code?: string; details?: string; hint?: string }): never {
  const context = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" | ");
  throw new Error(`Supabase HTTP write failed (${table}): ${context}`);
}

async function upsertBatches(storage: PipelineStorage, table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void> {
  if (rows.length === 0) return;
  const batchSize = table === "spatial_features" ? 25 : BATCH_SIZE;
  for (let start = 0; start < rows.length; start += batchSize) {
    await storage.upsert(table, rows.slice(start, start + batchSize), onConflict);
  }
}

class SupabasePipelineStorage implements PipelineStorage {
  constructor(private readonly supabase: SupabaseClient) {}

  async startRun(source: string): Promise<number> {
    const result = await this.supabase.from("ingest_runs")
      .insert({ source, status: "running", started_at: new Date().toISOString() })
      .select("id").single();
    if (result.error) fail("ingest_runs", result.error);
    return result.data.id;
  }

  async finishRun(id: number, values: { status: string; records?: number; error?: string; finished_at: string }): Promise<void> {
    const result = await this.supabase.from("ingest_runs").update(values).eq("id", id);
    if (result.error) fail("ingest_runs", result.error);
  }

  async upsert(table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void> {
    const result = await this.supabase.from(table).upsert(rows, { onConflict });
    if (result.error) fail(table, result.error);
  }
}

function coordinate(value: unknown): string {
  if (!Array.isArray(value) || value.length < 2 ||
    typeof value[0] !== "number" || typeof value[1] !== "number" ||
    !Number.isFinite(value[0]) || !Number.isFinite(value[1])) {
    throw new Error("WFS geometry has an invalid coordinate tuple.");
  }
  return value.map((part) => {
    if (typeof part !== "number" || !Number.isFinite(part)) throw new Error("WFS geometry contains a non-numeric coordinate.");
    return String(part);
  }).join(" ");
}

function coordinateList(value: unknown): string {
  if (!Array.isArray(value)) throw new Error("WFS geometry has invalid coordinates.");
  return value.map(coordinate).join(", ");
}

function ringList(value: unknown): string {
  if (!Array.isArray(value)) throw new Error("WFS geometry has invalid ring nesting.");
  return value.map((ring) => `(${coordinateList(ring)})`).join(", ");
}

/** Converts GeoJSON coordinates to EWKT accepted by PostGIS via PostgREST. */
export function geometryToEwkt(geometry: GeoJsonGeometry | null): string | null {
  if (!geometry) return null;
  const coordinates = geometry.coordinates;
  let wkt: string;
  switch (geometry.type) {
    case "Point": wkt = `POINT (${coordinate(coordinates)})`; break;
    case "MultiPoint":
      if (!Array.isArray(coordinates)) throw new Error("Invalid MultiPoint coordinates.");
      wkt = `MULTIPOINT (${coordinates.map((point) => `(${coordinate(point)})`).join(", ")})`;
      break;
    case "LineString": wkt = `LINESTRING (${coordinateList(coordinates)})`; break;
    case "MultiLineString":
      if (!Array.isArray(coordinates)) throw new Error("Invalid MultiLineString coordinates.");
      wkt = `MULTILINESTRING (${coordinates.map((line) => `(${coordinateList(line)})`).join(", ")})`;
      break;
    case "Polygon": wkt = `POLYGON (${ringList(coordinates)})`; break;
    case "MultiPolygon":
      if (!Array.isArray(coordinates)) throw new Error("Invalid MultiPolygon coordinates.");
      wkt = `MULTIPOLYGON (${coordinates.map((polygon) => `(${ringList(polygon)})`).join(", ")})`;
      break;
    default: throw new Error(`Unsupported WFS geometry type: ${geometry.type}`);
  }
  return `SRID=4326;${wkt}`;
}

/** TypeScript ingestion pipeline. Feed data is fetched from the source APIs. */
export class PipelineService {
  private readonly hdx = new HdxConnector();
  private readonly wfs = new WfsConnector();
  private readonly storage: PipelineStorage;

  constructor(storage: SupabaseClient | PipelineStorage) {
    this.storage = "from" in storage ? new SupabasePipelineStorage(storage) : storage;
  }

  private async recordRun<T extends IngestResult>(source: string, run: () => Promise<T>): Promise<T> {
    const runId = await this.storage.startRun(source);
    try {
      const result = await run();
      await this.storage.finishRun(runId, { status: "success", records: result.records, finished_at: new Date().toISOString() });
      return result;
    } catch (error) {
      try {
        await this.storage.finishRun(runId, {
          status: "error",
          error: error instanceof Error ? error.message : String(error),
          finished_at: new Date().toISOString(),
        });
      } catch (updateError) {
        console.error("Could not update ingest_runs status:", updateError instanceof Error ? updateError.message : String(updateError));
      }
      throw error;
    }
  }

  async syncHdxMetadata(rows = 20, all = false): Promise<IngestResult> {
    return this.recordRun("hdx", async () => {
      const started = Date.now();
      const requestRows = Math.min(rows, MAX_SOURCE_RECORDS);
      const datasets = (all ? await this.hdx.searchGuatemalaDatasets(requestRows) : await fetchHdxAgronomy(requestRows))
        .slice(0, MAX_SOURCE_RECORDS);
      await upsertBatches(this.storage, "hdx_datasets", datasets.map((dataset) => ({
        dataset_id: dataset.id,
        title: dataset.title,
        organization: dataset.organization?.title ?? null,
        notes: dataset.notes ?? null,
        metadata: dataset,
        updated_at: new Date().toISOString(),
      })), "dataset_id");
      return { source: "hdx", records: datasets.length, durationMs: Date.now() - started };
    });
  }

  async syncCkanPortal(portal: CkanPortal, options: { rows?: number; query?: string; all?: boolean } = {}): Promise<IngestResult> {
    return this.recordRun(`ckan:${portal}`, async () => {
      const started = Date.now();
      const connector = CkanConnector.forPortal(portal);
      const rows = Math.min(options.rows ?? 50, MAX_SOURCE_RECORDS);
      let packages: CkanPackage[];
      if (options.query || options.all) packages = (await connector.searchPackages(options.query ?? "", rows)).results;
      else if (portal === "senacyt") packages = await fetchSenacytAgronomy(rows);
      else packages = await fetchIneAgronomy();

      const now = new Date().toISOString();
      await upsertBatches(this.storage, "ckan_packages", packages.map((pkg) => ({
        portal,
        package_id: pkg.id,
        title: pkg.title,
        organization: pkg.organization?.title ?? null,
        metadata: pkg,
        updated_at: now,
      })), "portal,package_id");

      const resources = packages.flatMap((pkg) => (pkg.resources ?? []).map((resource) => ({
        resource_id: resource.id,
        portal,
        package_id: pkg.id,
        name: resource.name ?? null,
        format: resource.format ?? null,
        url: resource.url ?? null,
        datastore_active: resource.datastore_active ?? false,
        updated_at: now,
      }))).slice(0, MAX_SOURCE_RECORDS);
      await upsertBatches(this.storage, "ckan_resources", resources, "resource_id");
      return { source: `ckan:${portal}`, records: packages.length, durationMs: Date.now() - started };
    });
  }

  async ingestWfsLayer(typeName: string, maxFeatures = MAX_SOURCE_RECORDS, cqlFilter?: string): Promise<IngestResult> {
    return this.recordRun(`wfs:${typeName}`, async () => {
      const started = Date.now();
      const pageSize = 500;
      const recordLimit = Math.min(maxFeatures > 0 ? maxFeatures : MAX_SOURCE_RECORDS, MAX_SOURCE_RECORDS);
      let offset = 0;
      let records = 0;
      let previousSignature: string | null = null;

      while (records < recordLimit) {
        const pageLimit = Math.min(pageSize, recordLimit - records);
        const collection = await this.wfs.fetchGeoJsonLayer(typeName, {
          maxFeatures: pageLimit,
          startIndex: offset,
          cqlFilter,
        });
        const features = collection.features ?? [];
        if (features.length === 0) break;

        const signature = JSON.stringify(features.slice(0, 3).map((feature) => ({
          id: feature.id,
          properties: feature.id === undefined ? feature.properties : undefined,
          geometry: feature.id === undefined ? feature.geometry : undefined,
        })));
        if (offset > 0 && signature === previousSignature) {
          throw new Error(`WFS layer ${typeName} ignored startIndex=${offset}; stopped to avoid duplicating the first page.`);
        }
        previousSignature = signature;

        const rows = features.map((feature, index) => ({
          source: "ideg",
          layer: typeName,
          feature_id: String(feature.id ?? offset + index),
          properties: feature.properties ?? {},
          geom: geometryToEwkt(feature.geometry),
          ingested_at: new Date().toISOString(),
        }));
        await upsertBatches(this.storage, "spatial_features", rows, "source,layer,feature_id");
        records += rows.length;
        offset += features.length;
        if (features.length < pageLimit) break;
      }

      return { source: `wfs:${typeName}`, records, durationMs: Date.now() - started };
    });
  }

  async syncPrices(): Promise<IngestResult> {
    return this.recordRun("prices", async () => {
      const started = Date.now();
      const fetchedPrices = await fetchAgriPrices(await listPriceResources());
      const uniquePrices = [...new Map(fetchedPrices.map((price) => [
        [price.resourceId, price.market ?? "", price.actor ?? "", price.product, price.measure, price.observedAt].join("\u0000"),
        price,
      ])).values()];
      const prices = uniquePrices.slice(0, MAX_SOURCE_RECORDS);
      const rows = prices.map((price) => ({
        portal: "senacyt",
        resource_id: price.resourceId,
        market: price.market ?? "",
        actor: price.actor ?? "",
        product: price.product,
        measure: price.measure,
        price: price.price,
        currency: price.currency,
        periodicity: price.periodicity,
        observed_at: price.observedAt,
        ingested_at: new Date().toISOString(),
      }));
      await upsertBatches(this.storage, "agri_prices", rows, "portal,resource_id,market,actor,product,measure,observed_at");
      return { source: "prices", records: rows.length, durationMs: Date.now() - started };
    });
  }

  async run(source: DataSourceId, options: SyncOptions = {}): Promise<IngestResult[]> {
    switch (source) {
      case "hdx": return [await this.syncHdxMetadata(options.hdxRows ?? 20, options.all)];
      case "ckan": return [
        await this.syncCkanPortal("senacyt", { rows: options.ckanRows, query: options.ckanQuery, all: options.all }),
        await this.syncCkanPortal("ine", { rows: options.ckanRows, query: options.ckanQuery, all: options.all }),
      ];
      case "wfs": {
        const layers = options.wfsLayer
          ? [{ name: options.wfsLayer }]
          : options.all
            ? (await this.wfs.listLayers()).filter((layer) => REPORT_WFS_LAYERS.includes(layer.name as typeof REPORT_WFS_LAYERS[number]))
            : REPORT_WFS_LAYERS.map((name) => ({ name }));
        const cqlFilter = options.wfsFilter ?? REPORT_MUNICIPALITY_FILTER;
        return mapWithConcurrency(layers, 2, (layer) => this.ingestWfsLayer(layer.name, Math.min(options.wfsMaxFeatures ?? MAX_SOURCE_RECORDS, MAX_SOURCE_RECORDS), cqlFilter));
      }
      case "prices": return [await this.syncPrices()];
    }
  }
}

/** Runs work over a collection with bounded parallelism. */
export async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  });
  const settled = await Promise.allSettled(workers);
  const failure = settled.find((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failure) throw failure.reason;
  return results;
}
