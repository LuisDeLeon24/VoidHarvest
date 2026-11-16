import type { Pool } from "pg";

import type { PipelineStorage } from "@/lib/services/pipeline";

const TABLE_COLUMNS: Record<string, ReadonlySet<string>> = {
  hdx_datasets: new Set(["dataset_id", "title", "organization", "notes", "metadata", "updated_at"]),
  ckan_packages: new Set(["portal", "package_id", "title", "organization", "metadata", "updated_at"]),
  ckan_resources: new Set(["resource_id", "portal", "package_id", "name", "format", "url", "datastore_active", "updated_at"]),
  spatial_features: new Set(["source", "layer", "feature_id", "properties", "geom", "ingested_at"]),
  agri_prices: new Set(["portal", "resource_id", "market", "actor", "product", "measure", "price", "currency", "periodicity", "observed_at", "ingested_at"]),
};

const CONFLICT_COLUMNS: Record<string, ReadonlySet<string>> = {
  hdx_datasets: new Set(["dataset_id"]),
  ckan_packages: new Set(["portal", "package_id"]),
  ckan_resources: new Set(["resource_id"]),
  spatial_features: new Set(["source", "layer", "feature_id"]),
  agri_prices: new Set(["portal", "resource_id", "market", "actor", "product", "measure", "observed_at"]),
};

function quoteIdentifier(identifier: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(identifier)) throw new Error(`Invalid SQL identifier: ${identifier}`);
  return `"${identifier}"`;
}

/** PostgreSQL-backed store used by the local TypeScript migration command. */
export class PostgresPipelineStorage implements PipelineStorage {
  constructor(private readonly pool: Pool) {}

  async startRun(source: string): Promise<number> {
    const result = await this.pool.query<{ id: string }>(
      "insert into public.ingest_runs (source, status, started_at) values ($1, 'running', now()) returning id",
      [source],
    );
    return Number(result.rows[0].id);
  }

  async finishRun(id: number, values: { status: string; records?: number; error?: string; finished_at: string }): Promise<void> {
    const entries = Object.entries(values);
    const assignments = entries.map(([column], index) => `${quoteIdentifier(column)} = $${index + 1}`);
    await this.pool.query(
      `update public.ingest_runs set ${assignments.join(", ")} where id = $${entries.length + 1}`,
      [...entries.map(([, value]) => value), id],
    );
  }

  async upsert(table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void> {
    if (!rows.length) return;
    const allowedColumns = TABLE_COLUMNS[table];
    const allowedConflict = CONFLICT_COLUMNS[table];
    if (!allowedColumns || !allowedConflict) throw new Error(`Unsupported ingestion table: ${table}`);

    const columns = Object.keys(rows[0]);
    if (!columns.length || columns.some((column) => !allowedColumns.has(column))) {
      throw new Error(`Unsupported column in ${table} upsert.`);
    }
    if (rows.some((row) => columns.length !== Object.keys(row).length || columns.some((column) => !(column in row)))) {
      throw new Error(`Inconsistent row shape in ${table} upsert batch.`);
    }

    const conflictColumns = onConflict.split(",").map((column) => column.trim());
    if (conflictColumns.some((column) => !allowedConflict.has(column)) ||
        conflictColumns.length !== allowedConflict.size ||
        [...allowedConflict].some((column) => !conflictColumns.includes(column))) {
      throw new Error(`Invalid conflict key for ${table}: ${onConflict}`);
    }

    const values: unknown[] = [];
    const tuples = rows.map((row) => {
      const placeholders = columns.map((column) => {
        values.push(row[column]);
        const placeholder = `$${values.length}`;
        return table === "spatial_features" && column === "geom"
          ? `ST_GeomFromEWKT(${placeholder}::text)`
          : placeholder;
      });
      return `(${placeholders.join(", ")})`;
    });

    const conflict = conflictColumns.map(quoteIdentifier).join(", ");
    const updates = columns.filter((column) => !conflictColumns.includes(column));
    const action = updates.length
      ? `do update set ${updates.map((column) => `${quoteIdentifier(column)} = excluded.${quoteIdentifier(column)}`).join(", ")}`
      : "do nothing";
    const sql = `insert into public.${quoteIdentifier(table)} (${columns.map(quoteIdentifier).join(", ")}) values ${tuples.join(", ")} on conflict (${conflict}) ${action}`;
    await this.pool.query(sql, values);
  }
}
