import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "pg";

function loadEnv(): void {
  try {
    process.loadEnvFile(join(process.cwd(), ".env.local"));
  } catch {
    // Environment variables may already be provided by the shell.
  }
}

async function main(): Promise<void> {
  loadEnv();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is missing. Add the Supabase PostgreSQL connection string to .env.local.");
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 15_000,
    options: "-c statement_timeout=600000",
    ssl: /localhost|127\.0\.0\.1/i.test(connectionString) ? undefined : { rejectUnauthorized: false },
  });

  try {
    const schemaPath = join(process.cwd(), "src", "lib", "db", "schema.sql");
    const sql = await readFile(schemaPath, "utf8");
    await pool.query(sql);

    const result = await pool.query<{ table_name: string }>(
      `select table_name
       from information_schema.tables
       where table_schema = 'public'
         and table_name = any($1::text[])
       order by table_name`,
      [["hdx_datasets", "ckan_packages", "ckan_resources", "spatial_features", "ingest_runs", "agri_prices", "field_campaigns", "field_quadrant_measurements"]],
    );
    const found = new Set(result.rows.map((row) => row.table_name));
    const expected = ["hdx_datasets", "ckan_packages", "ckan_resources", "spatial_features", "ingest_runs", "agri_prices", "field_campaigns", "field_quadrant_measurements"];
    const missing = expected.filter((table) => !found.has(table));
    if (missing.length) throw new Error(`Schema applied but required tables are missing: ${missing.join(", ")}`);

    console.log(`Schema applied from ${schemaPath}. Verified tables: ${expected.join(", ")}.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Supabase migration failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
