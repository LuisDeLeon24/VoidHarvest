-- VoidHarvest ingestion schema (Supabase Postgres + PostGIS).
-- Run with: npm run migrate

create extension if not exists postgis;

-- HDX (Humanitarian Data Exchange) dataset metadata.
create table if not exists hdx_datasets (
  dataset_id text primary key,
  title text,
  organization text,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- CKAN packages from the national portal and INE.
create table if not exists ckan_packages (
  portal text not null,
  package_id text not null,
  title text,
  organization text,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (portal, package_id)
);

-- CKAN resources (files) attached to packages.
create table if not exists ckan_resources (
  resource_id text primary key,
  portal text not null,
  package_id text not null,
  name text,
  format text,
  url text,
  datastore_active boolean not null default false,
  updated_at timestamptz not null default now()
);

-- GeoJSON features ingested from OGC WFS layers (SRID 4326).
create table if not exists spatial_features (
  id bigserial primary key,
  source text not null,
  layer text not null,
  feature_id text,
  properties jsonb not null default '{}'::jsonb,
  geom geometry(Geometry, 4326),
  ingested_at timestamptz not null default now(),
  unique (source, layer, feature_id)
);

create index if not exists spatial_features_geom_idx
  on spatial_features using gist (geom);

-- Observability for every pipeline execution.
create table if not exists ingest_runs (
  id bigserial primary key,
  source text not null,
  status text not null default 'running',
  records integer not null default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Aggregated feature counts per ingested WFS layer (for the read-only view).
create or replace view spatial_layer_counts as
  select layer, count(*)::int as features
  from spatial_features
  group by layer;

-- Public read access for the Supabase `anon` role (PostgREST / supabase-js).
alter table hdx_datasets enable row level security;
alter table ckan_packages enable row level security;
alter table ckan_resources enable row level security;
alter table spatial_features enable row level security;
alter table ingest_runs enable row level security;

drop policy if exists "public read" on hdx_datasets;
drop policy if exists "public read" on ckan_packages;
drop policy if exists "public read" on ckan_resources;
drop policy if exists "public read" on spatial_features;
drop policy if exists "public read" on ingest_runs;

create policy "public read" on hdx_datasets for select using (true);
create policy "public read" on ckan_packages for select using (true);
create policy "public read" on ckan_resources for select using (true);
create policy "public read" on spatial_features for select using (true);
create policy "public read" on ingest_runs for select using (true);

grant select on hdx_datasets, ckan_packages, ckan_resources, spatial_features, ingest_runs
  to anon, authenticated;
grant select on spatial_layer_counts to anon, authenticated;

