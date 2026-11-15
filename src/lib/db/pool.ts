import { Pool } from "pg";

const globalForPg = globalThis as unknown as { __voidHarvestPool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and add your Supabase connection string.",
    );
  }

  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  return new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}

/** Returns a shared Postgres pool (reused across HMR in development). */
export function getPool(): Pool {
  if (!globalForPg.__voidHarvestPool) {
    globalForPg.__voidHarvestPool = createPool();
  }
  return globalForPg.__voidHarvestPool;
}

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
