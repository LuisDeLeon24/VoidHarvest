import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getPool } from "../src/lib/db/pool";

function loadEnv() {
  try {
    process.loadEnvFile(join(process.cwd(), ".env.local"));
  } catch {
    // .env.local is optional; fall back to real environment variables.
  }
}

async function main() {
  loadEnv();
  const schemaPath = join(process.cwd(), "src", "lib", "db", "schema.sql");
  const sql = readFileSync(schemaPath, "utf8");
  const pool = getPool();

  console.log("Applying schema from", schemaPath);
  await pool.query(sql);
  console.log("Migration complete.");
  await pool.end();
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
