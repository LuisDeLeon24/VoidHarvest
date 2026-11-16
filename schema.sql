-- VoidHarvest ingestion schema (Supabase Postgres + PostGIS).
-- Apply through the Supabase SQL Editor. Table DDL is not exposed through PostgREST.

create schema if not exists public;
grant usage, create on schema public to postgres, service_role;
grant usage on schema public to anon, authenticated;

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

-- Called over Supabase PostgREST RPC so application code needs no TCP driver.
create or replace function compute_risk_exposure(
  p_hazard_layers text[],
  p_crop_layer text
)
returns table (
  codigo_mun text,
  municipio text,
  hazard text,
  exposure float8
)
language sql
stable
set search_path = public
as $$
  with crop as (
    select properties->>'codigo_mun' as codigo_mun,
           properties->>'municipio' as municipio,
           geom
    from public.spatial_features
    where layer = p_crop_layer
  ),
  base as (
    select codigo_mun,
           max(municipio) as municipio,
           sum(ST_Area(geom::geography)) as total_m2
    from crop
    group by codigo_mun
  )
  select b.codigo_mun,
         b.municipio,
         h.layer as hazard,
         coalesce(
           least(
             1.0,
             coalesce(sum(ST_Area(ST_Intersection(c.geom, h.geom)::geography)), 0)
               / nullif(b.total_m2, 0)
           ),
           0
         )::float8 as exposure
  from base b
  join crop c on c.codigo_mun = b.codigo_mun
  join public.spatial_features h on h.layer = any(p_hazard_layers)
  group by b.codigo_mun, b.municipio, b.total_m2, h.layer
  order by b.codigo_mun, h.layer;
$$;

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

-- Basic-grain wholesale prices from the SENACYT CKAN datastore.
create table if not exists agri_prices (
  id bigserial primary key,
  portal text not null,
  resource_id text not null,
  market text not null default '',
  actor text not null default '',
  product text not null,
  measure text not null default '',
  price numeric not null,
  currency text,
  periodicity text,
  observed_at date not null default '1900-01-01',
  ingested_at timestamptz not null default now()
);

-- Upgrade databases created before market/actor were part of a price row key.
update public.agri_prices set market = coalesce(market, ''), actor = coalesce(actor, '');
alter table public.agri_prices alter column market set default '';
alter table public.agri_prices alter column market set not null;
alter table public.agri_prices alter column actor set default '';
alter table public.agri_prices alter column actor set not null;
alter table public.agri_prices drop constraint if exists agri_prices_portal_resource_id_product_measure_observed_at_key;
create unique index if not exists agri_prices_natural_key
  on public.agri_prices (portal, resource_id, market, actor, product, measure, observed_at);

-- First-party VoidHarvest field campaign data (measured at the project farm).
create table if not exists field_campaigns (
  id text primary key,
  title text not null,
  project text not null,
  site text not null,
  municipality text not null,
  department text not null,
  measured_on date not null,
  report jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists field_quadrant_measurements (
  id bigserial primary key,
  campaign_id text not null references public.field_campaigns(id) on delete cascade,
  quadrant_code text not null,
  crop text not null,
  neighboring_unmeasured_crop text,
  soil_depth_cm double precision not null check (soil_depth_cm > 0),
  moisture_sensor_1_pct double precision not null check (moisture_sensor_1_pct between 0 and 100),
  moisture_sensor_2_pct double precision not null check (moisture_sensor_2_pct between 0 and 100),
  relative_moisture_avg_pct double precision not null check (relative_moisture_avg_pct between 0 and 100),
  soil_temperature_c double precision not null,
  infiltration_seconds double precision not null check (infiltration_seconds > 0),
  tube_insertion_depth_cm double precision not null check (tube_insertion_depth_cm > 0),
  measured_on date not null,
  unique (campaign_id, quadrant_code)
);

create index if not exists field_quadrant_campaign_idx
  on public.field_quadrant_measurements (campaign_id, quadrant_code);

-- Regional agronomy aggregates per municipality (basic grains, pasture, etc.).
create or replace view region_agri_summary as
  select
    coalesce(properties->>'cod_dep', '') as cod_dep,
    coalesce(properties->>'departamen', '') as departamen,
    coalesce(properties->>'codigo_mun', '') as codigo_mun,
    coalesce(properties->>'municipio', '') as municipio,
    sum(case when layer = 'fisico_natural:agri_granos_basicos'
              and (properties->>'area_ha') ~ '^[0-9.]+$'
             then (properties->>'area_ha')::numeric else 0 end)::float8 as basic_grains_ha,
    sum(case when layer = 'fisico_natural:ganaderia_pasto_cultivado'
              and (properties->>'area_ha') ~ '^[0-9.]+$'
             then (properties->>'area_ha')::numeric else 0 end)::float8 as pasture_ha,
    sum(case when layer = 'indicadores_cc:areas_agricolas_corredor_seco'
              and (properties->>'area_ha') ~ '^[0-9.]+$'
             then (properties->>'area_ha')::numeric else 0 end)::float8 as dry_corridor_ha,
    sum(case when layer = 'indicadores_cc:potencial_forestal_con_bosque'
              and (properties->>'area_ha') ~ '^[0-9.]+$'
             then (properties->>'area_ha')::numeric else 0 end)::float8 as forest_potential_ha
  from spatial_features
  where properties ? 'codigo_mun'
  group by 1, 2, 3, 4;

-- Regional hazard exposure per municipality (drought/flood/landslide area).
create or replace view region_hazard_summary as
  select
    coalesce(properties->>'cod_dep', '') as cod_dep,
    coalesce(properties->>'departamen', '') as departamen,
    coalesce(properties->>'codigo_mun', '') as codigo_mun,
    coalesce(properties->>'municipio', '') as municipio,
    layer as hazard,
    sum(case when (properties->>'area_ha') ~ '^[0-9.]+$'
             then (properties->>'area_ha')::numeric else 0 end)::float8 as hazard_ha
  from spatial_features
  where properties ? 'codigo_mun'
    and layer like 'indicadores_cc:areas_%'
  group by 1, 2, 3, 4, 5;

-- Public read access for the Supabase `anon` role (PostgREST / supabase-js).
alter table hdx_datasets enable row level security;
alter table ckan_packages enable row level security;
alter table ckan_resources enable row level security;
alter table spatial_features enable row level security;
alter table ingest_runs enable row level security;
alter table agri_prices enable row level security;
alter table field_campaigns enable row level security;
alter table field_quadrant_measurements enable row level security;

drop policy if exists "public read" on hdx_datasets;
drop policy if exists "public read" on ckan_packages;
drop policy if exists "public read" on ckan_resources;
drop policy if exists "public read" on spatial_features;
drop policy if exists "public read" on ingest_runs;
drop policy if exists "public read" on agri_prices;
drop policy if exists "public read" on field_campaigns;
drop policy if exists "public read" on field_quadrant_measurements;

create policy "public read" on hdx_datasets for select using (true);
create policy "public read" on ckan_packages for select using (true);
create policy "public read" on ckan_resources for select using (true);
create policy "public read" on spatial_features for select using (true);
create policy "public read" on ingest_runs for select using (true);
create policy "public read" on agri_prices for select using (true);
create policy "public read" on field_campaigns for select to anon, authenticated using (true);
create policy "public read" on field_quadrant_measurements for select to anon, authenticated using (true);

grant select on hdx_datasets, ckan_packages, ckan_resources, spatial_features, ingest_runs, agri_prices
  to anon, authenticated;
grant select on field_campaigns, field_quadrant_measurements to anon, authenticated;
grant select on spatial_layer_counts to anon, authenticated;
grant select on region_agri_summary, region_hazard_summary to anon, authenticated;
grant execute on function compute_risk_exposure(text[], text) to anon, authenticated, service_role;

-- The ingestion pipeline writes through PostgREST with the server-only
-- service_role key. RLS bypass alone does not grant SQL table/sequence rights.
grant select, insert, update on hdx_datasets, ckan_packages, ckan_resources,
  spatial_features, ingest_runs, agri_prices to service_role;
grant select, insert, update, delete on field_campaigns, field_quadrant_measurements to service_role;
grant usage, select on all sequences in schema public to service_role;

