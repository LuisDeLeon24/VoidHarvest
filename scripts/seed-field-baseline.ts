import { join } from "node:path";
import { Pool } from "pg";

import { FIELD_BASELINE, FIELD_BASELINE_QUADRANTS } from "../src/lib/field-measurements/baseline";

function loadEnv(): void {
  try {
    process.loadEnvFile(join(process.cwd(), ".env.local"));
  } catch {
    // Variables may already be available in the process environment.
  }
}

async function main(): Promise<void> {
  loadEnv();
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL is required to seed the field campaign.");

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 15_000,
    ssl: /localhost|127\.0\.0\.1/i.test(connectionString) ? undefined : { rejectUnauthorized: false },
  });

  try {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(
        `insert into public.field_campaigns
          (id,title,project,site,municipality,department,measured_on,report,updated_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,now())
         on conflict (id) do update set title=excluded.title, project=excluded.project,
           site=excluded.site, municipality=excluded.municipality, department=excluded.department,
           measured_on=excluded.measured_on, report=excluded.report, updated_at=now()`,
        [FIELD_BASELINE.id, FIELD_BASELINE.title, FIELD_BASELINE.project, FIELD_BASELINE.site,
          FIELD_BASELINE.municipality, FIELD_BASELINE.department, FIELD_BASELINE.measured_on,
          JSON.stringify(FIELD_BASELINE.report)],
      );

      for (const quadrant of FIELD_BASELINE_QUADRANTS) {
        await client.query(
          `insert into public.field_quadrant_measurements
            (campaign_id,quadrant_code,crop,neighboring_unmeasured_crop,soil_depth_cm,
             moisture_sensor_1_pct,moisture_sensor_2_pct,relative_moisture_avg_pct,
             soil_temperature_c,infiltration_seconds,tube_insertion_depth_cm,measured_on)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
           on conflict (campaign_id,quadrant_code) do update set
             crop=excluded.crop, neighboring_unmeasured_crop=excluded.neighboring_unmeasured_crop,
             soil_depth_cm=excluded.soil_depth_cm, moisture_sensor_1_pct=excluded.moisture_sensor_1_pct,
             moisture_sensor_2_pct=excluded.moisture_sensor_2_pct,
             relative_moisture_avg_pct=excluded.relative_moisture_avg_pct,
             soil_temperature_c=excluded.soil_temperature_c,
             infiltration_seconds=excluded.infiltration_seconds,
             tube_insertion_depth_cm=excluded.tube_insertion_depth_cm, measured_on=excluded.measured_on`,
          [FIELD_BASELINE.id, quadrant.quadrant_code, quadrant.crop,
            quadrant.neighboring_unmeasured_crop, quadrant.soil_depth_cm,
            quadrant.moisture_sensor_1_pct, quadrant.moisture_sensor_2_pct,
            quadrant.relative_moisture_avg_pct, quadrant.soil_temperature_c,
            quadrant.infiltration_seconds, quadrant.tube_insertion_depth_cm, quadrant.measured_on],
        );
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    console.log(`Seeded field campaign ${FIELD_BASELINE.id} with ${FIELD_BASELINE_QUADRANTS.length} quadrant records.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Field baseline seed failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
