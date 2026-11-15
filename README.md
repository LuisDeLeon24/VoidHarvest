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
NetCDF, or HDF5 product. The project does sample HLS Sentinel-2 NDVI and SRTM
terrain, and calculates the currently supported agronomic indicators through
`/api/formulas`. SMAP, IMERG, and ECOSTRESS files are not yet decoded into
analytical time series. Copernicus Sentinel-2 search and ERA5 job submission
are connected, but their imagery/NetCDF products are not yet processed by the
formula endpoint. See the [full project documentation](docs/VOIDHARVEST_DOCUMENTACION.md).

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
```

## Servicios conectados y fórmulas

- [Servicios y fórmulas](docs/VOIDHARVEST_DOCUMENTACION.md): fuentes conectadas, endpoints relacionados, diez fórmulas, credenciales y límites de los datos.
- [Colección Postman](VoidHarvest.postman_collection.json): importa las consultas actuales a Postman.



