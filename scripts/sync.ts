import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { DataSourceId } from "../src/types";
import { PipelineService } from "../src/lib/services/pipeline";

const SOURCES: DataSourceId[] = ["hdx", "ckan", "wfs", "prices"];

function loadEnv() {
  try {
    process.loadEnvFile(join(process.cwd(), ".env.local"));
  } catch {
    // .env.local is optional; fall back to real environment variables.
  }
}

async function main() {
  loadEnv();

  const requested = (process.argv[2] ?? "all").toLowerCase();
  const targets: DataSourceId[] =
    requested === "all"
      ? SOURCES
      : SOURCES.includes(requested as DataSourceId)
        ? [requested as DataSourceId]
        : [];

  if (targets.length === 0) {
    console.error(`Unknown source "${requested}". Use one of: all, ${SOURCES.join(", ")}`);
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for HTTP ingestion.");
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const pipeline = new PipelineService(supabase);
  for (const source of targets) {
    console.log(`\n> Syncing ${source} ...`);
    const results = await pipeline.run(source);
    for (const result of results) {
      console.log(
        `  ${result.source}: ${result.records} records in ${result.durationMs}ms`,
      );
    }
  }
  console.log("\nSync complete.");
}

main().catch((error) => {
  console.error("Sync failed:", error);
  process.exit(1);
});
