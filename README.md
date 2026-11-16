# VoidHarvest

Next.js app for the NASA Space Apps Challenge.

## Stack

- Next.js 16 (App Router, Cache Components, Turbopack)
- React 19
- TypeScript
- Tailwind CSS 4

## Structure

```text
src/
  app/            Routes, layouts, and global styles
  components/     Shared UI
  lib/            Helpers and shared logic
  types/          Shared TypeScript types
public/           Static files
```

`src/app` is only for routing. Shared code lives next to it and is imported with the `@/` alias, for example `@/components` or `@/lib/utils`.

## Setup

Node.js 20.9 or newer. `.nvmrc` pins Node 22.

Copy `.env.example` to `.env.local`, then:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### NASA Earthdata downloads

`GET /api/nasa/assets` searches NASA CMR for science files at a point. It returns
granule metadata and a same-origin `downloadPath` for each supported file
(HDF5, NetCDF, GeoTIFF, or SRTM ZIP). Discovery works without credentials.

To download protected granules, create an Earthdata Login bearer token and set
`EARTHDATA_TOKEN` in `.env.local` (see `.env.example`). The token stays on the
server; the browser only calls `/api/nasa/assets/download` with the dataset,
granule id, and filename returned by the asset search. Do not use a
`NEXT_PUBLIC_` variable for the token.

The download route streams original files; it does not decode every raster,
NetCDF, or HDF5 product. NASA ECOSTRESS V003 is sampled separately through
`/api/nasa/ecostress` for point time series of land-surface temperature and
evapotranspiration; the ET response can optionally include RWSI. These satellite
results do not feed the local operational frontend datasets.

### Global agronomy layer

FAO/IIASA GAEZ v5 is available through `GET /api/agronomy/gaez`. It samples
official global rasters for crop suitability, attainable yield, and crop-cycle
water deficit. The current integration uses the historical 2001–2020 baseline
and supports point queries around Guatemala, including Jocotenango,
Chimaltenango, and Escuintla. It provides context at roughly 1 km resolution;
it does not represent a parcel survey or replace local farm records. Optional
YBI compares a caller-supplied actual yield with GAEZ attainable yield, so both
values must use a matching crop/product basis. This module is isolated from
local / regional data routes and the NASA ECOSTRESS adapter.

Copernicus Sentinel-2 search and ERA5 job submission are connected, but their
imagery/NetCDF products are not yet processed by the formula endpoint. See the
[full project documentation](docs/VOIDHARVEST_DOCUMENTACION.md),
[data source register](docs/Data%20sources.md), and
[endpoint reference](docs/Endpoints.md).

### First-party field measurements

The project's soil baseline is stored as first-party records in Supabase:
campaign metadata and structured findings in `field_campaigns`, with one
normalized measurement row per quadrant in `field_quadrant_measurements`.
The `/campo` view fetches the typed `GET /api/field-measurements` endpoint;
the campaign preserves the supplied methods, comparisons, caveats, proposed
rotations, pH field reactions, and NASA POWER context. The sensor percentages
remain labeled as relative calibration values, not physical soil moisture.

To reapply the idempotent local seed with `DATABASE_URL` from `.env.local`, run
`npm run seed:field-baseline`. See [field measurement documentation](docs/Field%20measurements.md)
and [endpoint details](docs/Endpoints.md#field-measurements).

## Working together

- Keep `main` runnable. One branch per task (`feat/mapa`) and a short pull request.
- One person at a time owns `src/app`, `src/lib`, `src/components`, or `src/types`.
- Put shared data shapes in `src/types` so UI and API work can proceed in parallel.
- Team conventions for Cursor live in `.cursor/rules/voidharvest.mdc`.

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm test
```

## Servicios conectados y fórmulas

- [Servicios y fórmulas](docs/VOIDHARVEST_DOCUMENTACION.md): fuentes conectadas, endpoints relacionados, diez fórmulas, credenciales y límites de los datos.
- [Colección Postman](VoidHarvest.postman_collection.json): importa las consultas actuales a Postman.



