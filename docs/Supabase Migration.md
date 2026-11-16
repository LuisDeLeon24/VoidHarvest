# Supabase migration and persistence

Supabase Postgres + PostGIS stores regional records imported from HDX,
SENACYT/INE, and IDEG. These records remain separate from ECOSTRESS and GAEZ.

## Configuration

The migration scripts load `.env.local` first, then `.env`, or use environment
variables already present in the process:

- `DATABASE_URL`: PostgreSQL connection string. Use the Supabase Session Pooler
  URL on IPv4-only networks; copy the URL from the project's Connect dialog.
- `NEXT_PUBLIC_SUPABASE_URL`: project API URL, used by application reads.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: public read-only API key.
- `SUPABASE_SECRET_KEY` or legacy `SUPABASE_SERVICE_ROLE_KEY`: required only by
  the operational `POST /api/sync/[source]` endpoint. Never expose this key in
  browser code or a `NEXT_PUBLIC_` variable.

## Commands

```bash
# Apply the idempotent schema in src/lib/db/schema.sql
npm run migrate

# Check the connection and schema without fetching or importing data
npm run migrate:all -- --dry-run

# Fetch the source APIs and import HDX, CKAN, WFS, and SENACYT prices
npm run migrate:all
```

`migrate:all` applies the schema, reads data from the existing source APIs, and
writes batches to Postgres through the local TypeScript `pg` driver. WFS layers
are read in pages to keep memory bounded. Upserts use the unique keys in the
schema, so reruns do not create duplicate records. Each source or WFS layer is
recorded in `ingest_runs`; the command prints row counts at the end.

The runtime endpoint `POST /api/sync/[source]` continues to use Supabase
PostgREST and requires `Authorization: Bearer <SYNC_API_TOKEN>`. Its server-side
client uses `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` for writes.

## Tables and views

| Object | Contents |
|---|---|
| `hdx_datasets` | HDX dataset metadata. |
| `ckan_packages` | SENACYT and INE package metadata. |
| `ckan_resources` | Resources attached to CKAN packages. |
| `spatial_features` | WFS properties and PostGIS geometry in EPSG:4326. |
| `agri_prices` | Basic-grain prices from the SENACYT datastore. |
| `ingest_runs` | Import status, duration, row count, and errors. |
| `spatial_layer_counts` | Feature count per WFS layer. |
| `region_agri_summary`, `region_hazard_summary` | Municipality aggregates over `spatial_features`. |

Application tables have RLS enabled and public read policies for the current
frontend. The service key is not sent to the browser. The stored-data routes
read these tables through `src/lib/supabase/queries.ts`.

## Verification

After a migration, check `GET /api/data/stored` and
`GET /api/reports/regions`. The migration command also reports counts for
`hdx_datasets`, `ckan_packages`, `ckan_resources`, `spatial_features`, and
`agri_prices`.
