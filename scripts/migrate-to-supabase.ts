import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "pg";

import { PostgresPipelineStorage } from "../src/lib/db/postgres-pipeline-storage";
import { PipelineService } from "../src/lib/services/pipeline";
import type { DataSourceId } from "../src/types";

const SOURCES: DataSourceId[] = ["hdx", "ckan", "wfs", "prices"];
const TABLES = ["hdx_datasets", "ckan_packages", "ckan_resources", "spatial_features", "agri_prices"] as const;

function loadEnv(): void {
  try {
    process.loadEnvFile(join(process.cwd(), ".env.local"));
  } catch {
    // Optional; values may already be present in the process environment.
  }
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function rowCounts(pool: Pool): Promise<Record<string, number>> {
  const counts = await Promise.all(TABLES.map(async (table) => {
    const result = await pool.query<{ count: string }>(`select count(*)::text as count from public."${table}"`);
    return [table, Number(result.rows[0].count)] as const;
  }));
  return Object.fromEntries(counts);
}

async function enforceRowCaps(pool: Pool): Promise<void> {
  const statements = [
    `delete from public.hdx_datasets where dataset_id not in (select dataset_id from public.hdx_datasets order by updated_at desc, dataset_id limit 100)`,
    `delete from public.ckan_packages where (portal, package_id) not in (select portal, package_id from public.ckan_packages order by updated_at desc, portal, package_id limit 100)`,
    `delete from public.ckan_resources where resource_id not in (select resource_id from public.ckan_resources order by updated_at desc, resource_id limit 100)`,
    `delete from public.spatial_features where id not in (
      select id from public.spatial_features
      order by case when properties->>'codigo_mun' in ('302','401','501') then 0 else 1 end,
        case when layer in ('fisico_natural:agri_granos_basicos','fisico_natural:ganaderia_pasto_cultivado') then 0
          when layer like 'indicadores_cc:areas_agricolas_%' then 1 else 2 end,
        id limit 100
    )`,
    `delete from public.agri_prices where id not in (select id from public.agri_prices order by id desc limit 100)`,
    `delete from public.ingest_runs where id not in (select id from public.ingest_runs order by id desc limit 100)`,
  ];
  for (const statement of statements) await pool.query(statement);
}

async function main(): Promise<void> {
  loadEnv();
  const sourceArgument = process.argv.find((argument) => argument.startsWith("--source="))?.slice("--source=".length);
  const requestedSources = sourceArgument ? sourceArgument.split(",").map((source) => source.trim() as DataSourceId) : SOURCES;
  const unknownSources = requestedSources.filter((source) => !SOURCES.includes(source));
  if (!requestedSources.length || unknownSources.length) {
    throw new Error(`Unknown migration source(s): ${unknownSources.join(", ") || sourceArgument}. Use hdx,ckan,wfs,prices.`);
  }
  const wfsLayer = process.argv.find((argument) => argument.startsWith("--wfs-layer="))?.slice("--wfs-layer=".length);
  const connectionString = requireEnv("DATABASE_URL");
  const pool = new Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 15_000,
    options: "-c statement_timeout=600000",
    ssl: /localhost|127\.0\.0\.1/i.test(connectionString) ? undefined : { rejectUnauthorized: false },
  });

  try {
    const schemaPath = join(process.cwd(), "src", "lib", "db", "schema.sql");
    await pool.query(await readFile(schemaPath, "utf8"));
    const before = await rowCounts(pool);
    console.log("Supabase PostgreSQL connection and target tables verified.");
    console.log("Current rows:", JSON.stringify(before));

    if (process.argv.includes("--dry-run")) {
      console.log("Dry run complete; no source fetches or data writes were made.");
      console.log("Planned source feeds:", requestedSources.join(", "));
      return;
    }

    const pipeline = new PipelineService(new PostgresPipelineStorage(pool));
    const failures: string[] = [];
    for (const source of requestedSources) {
      console.log(`Migrating ${source} from source APIs...`);
      const jobs = source === "ckan"
        ? [
            () => pipeline.syncCkanPortal("senacyt"),
            () => pipeline.syncCkanPortal("ine"),
          ]
        : source === "wfs" && wfsLayer
          ? [() => pipeline.ingestWfsLayer(wfsLayer)]
          : [() => pipeline.run(source).then((results) => results)];

      for (const job of jobs) {
        try {
          const result = await job();
          const results = Array.isArray(result) ? result : [result];
          for (const item of results) {
            console.log(`${item.source}: ${item.records} records in ${item.durationMs} ms`);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          failures.push(`${source}: ${message}`);
          console.error(`${source} feed failed; continuing with remaining feeds: ${message}`);
        }
      }
    }

    await enforceRowCaps(pool);
    const finalCounts = await rowCounts(pool);
    console.log("Final row counts (capped at 100 per table):", JSON.stringify(finalCounts));
    if (Object.values(finalCounts).some((count) => count > 100)) {
      throw new Error("At least one migrated table exceeds the 100-row cap.");
    }
    if (failures.length) {
      throw new Error(`Migration finished with ${failures.length} unavailable feed(s): ${failures.join("; ")}`);
    }
    console.log("Migration completed.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Supabase migration failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
