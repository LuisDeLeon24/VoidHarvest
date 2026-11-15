import type {
  CkanPackage,
  CkanPortal,
  DataSourceId,
  IngestResult,
} from "@/types";
import { CkanConnector, HdxConnector, WfsConnector } from "@/lib/connectors";
import { getPool } from "@/lib/db/pool";
import {
  fetchHdxAgronomy,
  fetchIneAgronomy,
  fetchSenacytAgronomy,
  listAgronomyLayers,
} from "@/lib/services/agronomy-feed";
import { fetchAgriPrices, listPriceResources } from "@/lib/services/prices";

interface SyncOptions {
  hdxRows?: number;
  ckanRows?: number;
  ckanQuery?: string;
  wfsLayer?: string;
  wfsMaxFeatures?: number;
  all?: boolean;
}

/** Orchestrates extraction, transformation and loading into Postgres. */
export class PipelineService {
  private readonly hdx = new HdxConnector();
  private readonly wfs = new WfsConnector();

  private async recordRun<T extends IngestResult>(
    source: string,
    run: () => Promise<T>,
  ): Promise<T> {
    const pool = getPool();
    const { rows } = await pool.query<{ id: string }>(
      "insert into ingest_runs (source) values ($1) returning id",
      [source],
    );
    const runId = rows[0].id;

    try {
      const result = await run();
      await pool.query(
        "update ingest_runs set status = 'success', records = $2, finished_at = now() where id = $1",
        [runId, result.records],
      );
      return result;
    } catch (error) {
      await pool.query(
        "update ingest_runs set status = 'error', error = $2, finished_at = now() where id = $1",
        [runId, error instanceof Error ? error.message : String(error)],
      );
      throw error;
    }
  }

  async syncHdxMetadata(rows = 20, all = false): Promise<IngestResult> {
    return this.recordRun("hdx", async () => {
      const started = Date.now();
      const datasets = all
        ? await this.hdx.searchGuatemalaDatasets(rows)
        : await fetchHdxAgronomy(rows);
      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query("begin");
        for (const dataset of datasets) {
          await client.query(
            `insert into hdx_datasets (dataset_id, title, organization, notes, metadata, updated_at)
             values ($1, $2, $3, $4, $5, now())
             on conflict (dataset_id) do update set
               title = excluded.title,
               organization = excluded.organization,
               notes = excluded.notes,
               metadata = excluded.metadata,
               updated_at = now()`,
            [
              dataset.id,
              dataset.title,
              dataset.organization?.title ?? null,
              dataset.notes ?? null,
              JSON.stringify(dataset),
            ],
          );
        }
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
      return {
        source: "hdx",
        records: datasets.length,
        durationMs: Date.now() - started,
      };
    });
  }

  async syncCkanPortal(
    portal: CkanPortal,
    options: { rows?: number; query?: string; all?: boolean } = {},
  ): Promise<IngestResult> {
    const source = `ckan:${portal}`;
    return this.recordRun(source, async () => {
      const started = Date.now();
      const connector = CkanConnector.forPortal(portal);
      const rows = options.rows ?? 50;

      let packages: CkanPackage[];
      if (options.query) {
        packages = (await connector.searchPackages(options.query, rows)).results;
      } else if (options.all) {
        packages = (await connector.searchPackages("", rows)).results;
      } else if (portal === "senacyt") {
        packages = await fetchSenacytAgronomy(rows);
      } else {
        packages = await fetchIneAgronomy();
      }

      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query("begin");
        for (const pkg of packages) {
          await client.query(
            `insert into ckan_packages (portal, package_id, title, organization, metadata, updated_at)
             values ($1, $2, $3, $4, $5, now())
             on conflict (portal, package_id) do update set
               title = excluded.title,
               organization = excluded.organization,
               metadata = excluded.metadata,
               updated_at = now()`,
            [
              portal,
              pkg.id,
              pkg.title,
              pkg.organization?.title ?? null,
              JSON.stringify(pkg),
            ],
          );

          for (const resource of pkg.resources ?? []) {
            await client.query(
              `insert into ckan_resources
                 (resource_id, portal, package_id, name, format, url, datastore_active, updated_at)
               values ($1, $2, $3, $4, $5, $6, $7, now())
               on conflict (resource_id) do update set
                 name = excluded.name,
                 format = excluded.format,
                 url = excluded.url,
                 datastore_active = excluded.datastore_active,
                 updated_at = now()`,
              [
                resource.id,
                portal,
                pkg.id,
                resource.name ?? null,
                resource.format ?? null,
                resource.url ?? null,
                resource.datastore_active ?? false,
              ],
            );
          }
        }
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
      return {
        source,
        records: packages.length,
        durationMs: Date.now() - started,
      };
    });
  }

  async ingestWfsLayer(
    typeName: string,
    maxFeatures = 0,
  ): Promise<IngestResult> {
    const source = `wfs:${typeName}`;
    return this.recordRun(source, async () => {
      const started = Date.now();
      const collection = await this.wfs.fetchGeoJsonLayer(typeName, {
        maxFeatures,
      });

      const featureIds: string[] = [];
      const properties: string[] = [];
      const geometries: (string | null)[] = [];
      collection.features.forEach((feature, index) => {
        featureIds.push(String(feature.id ?? index));
        properties.push(JSON.stringify(feature.properties ?? {}));
        geometries.push(
          feature.geometry ? JSON.stringify(feature.geometry) : null,
        );
      });

      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query("begin");
        const chunkSize = 500;
        for (let start = 0; start < featureIds.length; start += chunkSize) {
          const end = Math.min(start + chunkSize, featureIds.length);
          await client.query(
            `insert into spatial_features (source, layer, feature_id, properties, geom)
             select $1, $2, f.feature_id, f.properties::jsonb,
               case when f.geometry is null then null
                    else ST_SetSRID(ST_GeomFromGeoJSON(f.geometry), 4326) end
             from unnest($3::text[], $4::text[], $5::text[])
               as f(feature_id, properties, geometry)
             on conflict (source, layer, feature_id) do update set
               properties = excluded.properties,
               geom = excluded.geom,
               ingested_at = now()`,
            [
              "ideg",
              typeName,
              featureIds.slice(start, end),
              properties.slice(start, end),
              geometries.slice(start, end),
            ],
          );
        }
        await client.query("commit");
        return {
          source,
          records: featureIds.length,
          durationMs: Date.now() - started,
        };
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    });
  }

  /**
   * Ingests basic-grain wholesale prices from the SENACYT CKAN datastore.
   * Requires `ckan` to have been synced first so resource ids are known.
   */
  async syncPrices(options: { maxResources?: number } = {}): Promise<IngestResult> {
    return this.recordRun("prices", async () => {
      const started = Date.now();
      const resources = await listPriceResources();
      const selected = options.maxResources
        ? resources.slice(0, options.maxResources)
        : resources;
      const prices = await fetchAgriPrices(selected);

      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query("begin");
        for (const price of prices) {
          await client.query(
            `insert into agri_prices
               (portal, resource_id, market, actor, product, measure, price, currency, periodicity, observed_at)
             values ('senacyt', $1, $2, $3, $4, $5, $6, $7, $8, $9)
             on conflict (portal, resource_id, product, measure, observed_at) do update set
               market = excluded.market,
               actor = excluded.actor,
               price = excluded.price,
               currency = excluded.currency,
               periodicity = excluded.periodicity,
               ingested_at = now()`,
            [
              price.resourceId,
              price.market,
              price.actor,
              price.product,
              price.measure,
              price.price,
              price.currency,
              price.periodicity,
              price.observedAt,
            ],
          );
        }
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }

      return {
        source: "prices",
        records: prices.length,
        durationMs: Date.now() - started,
      };
    });
  }

  async run(source: DataSourceId, options: SyncOptions = {}): Promise<IngestResult[]> {
    switch (source) {
      case "hdx":
        return [
          await this.syncHdxMetadata(options.hdxRows ?? 20, options.all),
        ];
      case "ckan":
        return [
          await this.syncCkanPortal("senacyt", {
            rows: options.ckanRows,
            query: options.ckanQuery,
            all: options.all,
          }),
          await this.syncCkanPortal("ine", {
            rows: options.ckanRows,
            query: options.ckanQuery,
            all: options.all,
          }),
        ];
      case "wfs": {
        const layers = options.wfsLayer
          ? [{ name: options.wfsLayer }]
          : options.all
            ? (await new WfsConnector().listLayers())
            : await listAgronomyLayers();
        const maxFeatures = options.wfsMaxFeatures ?? 0;
        return mapWithConcurrency(layers, 5, (layer) =>
          this.ingestWfsLayer(layer.name, maxFeatures),
        );
      }
      case "prices":
        return [await this.syncPrices()];
    }
  }
}

/** Runs `fn` over `items` with a bounded number of concurrent workers. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}
