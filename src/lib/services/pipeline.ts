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
    maxFeatures = 25,
  ): Promise<IngestResult> {
    const source = `wfs:${typeName}`;
    return this.recordRun(source, async () => {
      const started = Date.now();
      const collection = await this.wfs.fetchGeoJsonLayer(typeName, {
        maxFeatures,
      });

      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query("begin");
        let count = 0;
        for (const [index, feature] of collection.features.entries()) {
          const featureId = String(feature.id ?? index);
          const geometry = feature.geometry
            ? JSON.stringify(feature.geometry)
            : null;
          await client.query(
            `insert into spatial_features (source, layer, feature_id, properties, geom)
             values ($1, $2, $3, $4,
               case when $5::text is null then null
                    else ST_SetSRID(ST_GeomFromGeoJSON($5), 4326) end)
             on conflict (source, layer, feature_id) do update set
               properties = excluded.properties,
               geom = excluded.geom,
               ingested_at = now()`,
            [
              "ideg",
              typeName,
              featureId,
              JSON.stringify(feature.properties ?? {}),
              geometry,
            ],
          );
          count += 1;
        }
        await client.query("commit");
        return {
          source,
          records: count,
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
        const maxFeatures = options.wfsMaxFeatures ?? 25;
        return mapWithConcurrency(layers, 5, (layer) =>
          this.ingestWfsLayer(layer.name, maxFeatures),
        );
      }
    }
  }
}

/** Runs `fn` over `items` with a bounded number of concurrent workers. */
async function mapWithConcurrency<T, R>(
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
