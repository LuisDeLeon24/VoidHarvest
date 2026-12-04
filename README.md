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

## Technical background

### From a soil pit in Jocotenango to a number you can check

VoidHarvest keeps two kinds of evidence apart. One is what the team measures in the orchard. The other is what NASA, Copernicus, FAO and Guatemalan open data say about the same place. A custom model predicts soil moisture for the 9 km pixel, in the same units as SMAP. When a source fails, the screen says so.

### 01 / 08

#### One point, on purpose

The case-study farm is in Jocotenango, Sacatepéquez, near Antigua. NASA and FAO routes accept a latitude and longitude, and fall back to 14.5861, −90.8031 when both are omitted.

That point is a grid cell, not the outline of the parcel. A 9 km SMAP value and a 30 m slope answer different questions.

**The field**

Jocotenango, Sacatepéquez. Queries default to 14.5861, −90.8031.

*Map route toward a pin near Antigua Guatemala and Sacatepéquez, about an hour and a half from the city.*

### 02 / 08

#### The measurement satellites cannot take

The station sits in a dug pit with probes and a tape, so depth is part of the reading. Surface moisture is what a satellite can approach. Roots live further down.

Decision screens still plan a second reading at 30 cm so the ground can confirm what satellites cannot see.

**Below the surface**

Probes in the pit. Satellites stop at the top of the soil.

*Soil pit with moisture probes, a measuring tape, and a laptop on the leaf litter.*

### 03 / 08

#### The visit is the case study

On the morning of 15 November 2026, Pablo Polanco (Kiwi), Benjamín Cardona and Luis De León measured three quadrants: milpa, avocado and lemon. One hole each, next to the roots of that crop.

**The visit**

Pablo, Benjamín and Luis, the morning of 15 November 2026.

*Pablo Polanco (Kiwi), Benjamín Cardona and Luis De León in an orchard beside an open soil pit, a laptop, and a field station.*

### 04 / 08

#### A station, not a dashboard

A microcontroller next to the pit streams soil moisture and temperature to a laptop. The log is the ground check: a percent and a degree, taken where the hole is.

Those rows are local evidence. They are not copied from SMAP, and SMAP is not copied from them.

**The station**

Moisture and temperature logged next to the hole they came from.

*Laptop serial monitor showing soil moisture and temperature, wired to a microcontroller beside the pit.*

### 05 / 08

#### Record the place with the value

Someone writes the reading down beside the pit. Later it can be compared with the satellite window for the same dates. Disagreement is a result, not a bug to hide.

**Write it down**

A reading only counts if someone records where it was taken.

*A person typing on a laptop beside an open soil pit and the field station.*

### 06 / 08

#### How the pH screen is read

Each cup is a composite from one quadrant. There is no pH meter. Two reagents decide the band: a sodium bicarbonate solution, and acetic acid from vinegar.

Bicarbonate that fizzes means the soil is acidic enough to release carbon dioxide. Vinegar that fizzes means carbonates are present, the alkaline side of the screen. Silence on both sides, or only a weak foam at the edge, is read as near neutral. A clear fizz on one side and none on the other picks that side.

The rule turns a reaction into a band. It does not return a decimal. The band for each cup is further down.

**The pH screen**

One composite cup per quadrant. Bicarbonate and vinegar, not a meter.

*Three labeled cups of soil — milpa, avocado and lemon — in front of a laptop open on the VoidHarvest landing page.*

### 07 / 08

#### What the sketch is pointing at

NASA, ESA, local catalogs and other public sets enter the backend. A database holds the Guatemalan ingest. AquaCrop projects about twenty seasons. Next.js is the seam to the screens.

The custom model on that sketch predicts soil moisture, not a crop score. It learns five POWER inputs and is checked against SMAP. AquaCrop remains the twenty-season crop projection.

**How it connects**

Feeds, database, soil-moisture model, station, Next.js, AquaCrop.

*Hand-drawn sketch: NASA, ESA and local data enter a backend, with a database, an AI model, a hardware station, Next.js, the frontend and AquaCrop.*

### 08 / 08

#### A picture is not a statistic

NASA GIBS returns a PNG, here an NDVI snapshot around the point. It is for looking. Pixel means, trends and quality flags come from MODIS, HLS or Sentinel Hub.

Successful image responses can still be empty if that layer has no pixels for the date.

**The picture from orbit**

A GIBS snapshot is for the eye. The numbers come from the other services.

*Monitor showing a NASA GIBS NDVI image request returning a green and yellow vegetation snapshot.*

### Field pH

#### What each cup did

One composite per quadrant, 15 November 2026. The bands come from the bicarbonate and vinegar rule above. They are a field screen, not a laboratory pH.

#### C1 · Milpa

**Slightly acid to neutral**

`about 6.5–7.0`

Bicarbonate stayed quiet. Vinegar made a small foam at the edges, without a strong fizz.

#### C2 · Avocado

**Slightly acid**

`below 6.0`

Bicarbonate bubbled clearly. Vinegar did not react.

#### C3 · Lemon

**Neutral**

`around 7.0`

Bicarbonate stayed quiet. Vinegar made a surface foam, not a violent fizz. That can sit from neutral toward slightly alkaline.

### Request path

#### One client, then a fallback

The landing and the farm screens read through `src/lib/data/client.ts`. Environment, planting windows, elevation and rotation yields ask the live bundle first. Zones, the written case study and the explanations stay local, because no service covers them.

The live read is cached for about an hour so the public pages can prerender. It asks POWER, the SMAP sample, MODIS, SRTM, ECOSTRESS, GAEZ and AquaCrop together. A failed theme keeps its card. A null is left null. It is not turned into zero.

API answers use `ok`, `meta`, `sources` and `data`. Partial failures land in `layerErrors`. Tokens never ship to the browser.

### Formulas

#### Eight indicators you can recompute

`GET /api/formulas` builds these for a window of up to 366 days. ET0 is Hargreaves–Samani from POWER temperature, latitude and extraterrestrial radiation, as set out for limited climate data in [FAO Irrigation and Drainage Paper 56](https://www.fao.org/3/x0490e/x0490e00.htm). Status is calculated, estimate, partial, or unavailable.

| Symbol | Name | Equation | Note | Sources |
| --- | --- | --- | --- | --- |
| `D_clim` | Climate water balance | `Σ(P − ET0)` | mm. More negative means more climate pressure. It is not water in the soil and not irrigation. Crop evapotranspiration is ETc = Kc × ET0. | [FAO, Crop evapotranspiration, Irrigation and Drainage Paper 56](https://www.fao.org/3/x0490e/x0490e00.htm) · [FAO AQUASTAT, irrigation water requirements](https://www.fao.org/aquastat/en/data-analysis/irrig-water-use/irrig-water-requirement/) |
| `AI` | Aridity index | `ΣP / ΣET0` | Lower means a drier climate. It does not, by itself, pick a crop. | [FAO, Crop evapotranspiration, Irrigation and Drainage Paper 56](https://www.fao.org/3/x0490e/x0490e00.htm) |
| `CDD_max` | Longest dry spell | `days with P < 1 mm` | A missing day breaks the spell. It is not treated as a dry day. The 1 mm threshold is conventional. | |
| `R_heavy` | Heavy-rain days | `count(P ≥ 25 mm)` | A storm signal. It is not observed erosion and it is not the RUSLE rainfall factor R. | [Renard et al. (1997), USDA Agriculture Handbook 703](https://agris.fao.org/search/en/records/647396d5e01106880098030a) · [7 CFR 610.12, equations for soil loss by water](https://www.law.cornell.edu/cfr/text/7/610.12) |
| `GDD` | Growing degree days | `Σ max(0, T* − 10°C)` | Temperatures clipped between 10°C and 30°C. Thresholds are generic until a variety is named. | |
| `PAWC` | Available water | `texture → mm/m` | SoilGrids estimate, about 250 m. A map prediction, not a sample from the pit. | [ISRIC SoilGrids documentation](https://docs.isric.org/globaldata/soilgrids/) · [SoilGrids FAQ: layers, units and depths](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html) |
| `SOC` | Organic carbon, 0–30 cm | `thickness × density × SOC` | t/ha from the 0–5, 5–15 and 15–30 cm layers. Needs a local check. | [ISRIC SoilGrids documentation](https://docs.isric.org/globaldata/soilgrids/) · [SoilGrids FAQ: layers, units and depths](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html) |
| `ΔNDVI` | Greenness anomaly | `last − mean of the window` | MODIS at 250 m, HLS at 30 m if MODIS fails and an Earthdata token is set. Greenness is not yield. | [ORNL DAAC, MODIS and VIIRS land-product subsets](https://modis.ornl.gov/data/modis_webservice.html) · [NASA Harmonized Landsat Sentinel-2](https://www.earthdata.nasa.gov/data/projects/hls) |

A rotation index can weight water, soil, greenness and erosion across scenarios the caller sends. It does not invent the scenarios. The weighted min-max form follows [Bouroncle et al. (2016)](https://doi.org/10.1007/s10584-016-1792-0). The weights are a VoidHarvest proposal. RUSLE, A = R × K × LS × C × P, is written down and not computed. The equation is [Renard et al. (1997)](https://agris.fao.org/search/en/records/647396d5e01106880098030a) and [7 CFR 610.12](https://www.law.cornell.edu/cfr/text/7/610.12). [SRTM](https://data.nasa.gov/dataset/nasa-shuttle-radar-topography-mission-global-1-arc-second-v003-e47e1) slope is only the start of LS.

#### Sources

1. [FAO, Crop evapotranspiration, Irrigation and Drainage Paper 56](https://www.fao.org/3/x0490e/x0490e00.htm)
2. [FAO AQUASTAT, irrigation water requirements](https://www.fao.org/aquastat/en/data-analysis/irrig-water-use/irrig-water-requirement/)
3. [ISRIC SoilGrids documentation](https://docs.isric.org/globaldata/soilgrids/)
4. [SoilGrids FAQ: layers, units and depths](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html)
5. [Renard et al. (1997), USDA Agriculture Handbook 703](https://agris.fao.org/search/en/records/647396d5e01106880098030a)
6. [7 CFR 610.12, equations for soil loss by water](https://www.law.cornell.edu/cfr/text/7/610.12)
7. [ORNL DAAC, MODIS and VIIRS land-product subsets](https://modis.ornl.gov/data/modis_webservice.html)
8. [NASA Harmonized Landsat Sentinel-2](https://www.earthdata.nasa.gov/data/projects/hls)
9. [NASA SRTM Global 1 arc second V003](https://data.nasa.gov/dataset/nasa-shuttle-radar-topography-mission-global-1-arc-second-v003-e47e1)
10. [Bouroncle et al. (2016), Climatic Change 141, adaptive capacity in Central America](https://doi.org/10.1007/s10584-016-1792-0)

Longest dry spell and growing degree days use the thresholds written on the cards. Those cutoffs stay conventional until a variety and a local guide name them.

### Custom model

#### Soil moisture, in SMAP units

The custom model predicts volumetric soil moisture: cubic metres of water per cubic metre of soil. That is the same measure SMAP reports. It does not rank crops and it does not project a yield.

Training used one pixel about 9 km across, centered on Jocotenango at 14.58, −90.74, with daily rows from 2023 through November 2026. The label is the real SMAP moisture. The five inputs are built from NASA POWER daily climate: 7-day rain, 30-day rain, temperature, reference evapotranspiration and the day of the year.

The last 102 days were held out of training. Mean error there was 0.070 m³/m³ and R² was 0.29. It is a first version, and it is not precise. The simulation page asks it for the latest POWER day. AquaCrop, on that same page, is still the twenty-season crop projection.

**Features in the matrix**

- 7-day rain
- 30-day rain
- Temperature
- Reference ET0
- Day of year

`moisture = model(rain 7d, rain 30d, temperature, ET0, day of year)`

Held-out error 0.070 m³/m³, R² 0.29. The service also asks for NDVI and slope; this model does not use them, so the call sends zero.

### Satellite and models

#### What each service is allowed to claim

| Service | Detail |
| --- | --- |
| NASA POWER | Rain, temperature and the Hargreaves ET0 behind formulas 1–5. About a 0.5° cell. No token. |
| MODIS via ORNL | NDVI and EVI every 16 days at 250 m. The direct route can time out. Formulas then try HLS. |
| NASA HLS | 30 m NDVI from Sentinel-2 harmonized reflectance. Needs EARTHDATA_TOKEN. Clouds can leave few clear pixels. |
| SoilGrids | Clay, sand, silt, carbon, pH and bulk density. Not a NASA product and not a field sample. |
| SMAP L4 sample | Bundled AppEEARS point for Jocotenango, January–March 2025, every 3 hours. 9 km, m³/m³. It does not feed the formulas. |
| SRTM | Elevation and a neighbor-pixel slope at about 30 m. Needs Earthdata. Slope alone is not RUSLE. |
| ECOSTRESS | Land-surface temperature and daily ET from Collection 3. Targeted instrument, so an empty window is normal. Optional water-stress index uses POWER ET0. |
| FAO GAEZ v5 | Suitability, attainable yield and crop water deficit for maize, bean, coffee, sugarcane, cassava and banana. Historical 2001–2020, about 1 km. |
| AquaCrop | Twenty seasons, 2004–2023, for the maize preset. Avocado and lime are annual proxies, not validated tree models. |
| Soil-moisture model | Predicts m³/m³ for one 9 km Jocotenango pixel from five POWER inputs. Hold-out error 0.070, R² 0.29. Not a yield projection. |
| Copernicus | Sentinel-2 scene search is public. NDVI statistics need a Sentinel Hub client. ERA5 is an async climate job at 0.25° and needs a CDS key. |
| NASA GIBS | A PNG for looking, including NDVI and IMERG rain pictures. A 200 response can still be an empty image. |
| CMR catalog | Finds granules for SMAP, GPM, GLDAS, GEDI and others. Listing a file is not the same as reading its variables. |

### Guatemala

#### Open records, then the money math

HDX, SENACYT, INE and IDEG stay out of the NASA adapters. They feed the data explorer and the regional report. Prices are deflated to 2024 quetzales with the INE CPI.

- **HDX.** Guatemala agriculture metadata and price or production file links.
- **SENACYT / MAGA.** Wholesale prices, costs, land-use zoning and organic-operator lists.
- **INE.** Reference prices, CPI, food balance sheets, land access and the 2019 agricultural survey.
- **IDEG / SEGEPLAN.** WFS layers for basic grains, soils, land cover and climate-hazard overlap. Municipal, not a single parcel.
- **Supabase.** Postgres and PostGIS store the ingest. Public read. Sync writes stay on the server.

| Name | Equation | Note | Sources |
| --- | --- | --- | --- |
| Gross margin | `Σ (yield × price × area − cost)` | Real 2024 quetzales. Quintales and manzanas are converted before multiplying. | |
| NPV, BCR, IRR, EAA | `discounted inflows and outflows` | Compares a short grain cycle with a longer perennial one. IRR can have more than one root, so NPV and the annual equivalent lead. | |
| Risk-adjusted margin | `expected margin − λ × volatility` | Exposure is the share of crop land overlapping drought, flood or landslide polygons. Loss rates are assumptions, not layers. | |
| Sustainability score | `weighted, min-max indicators in [0, 1]` | Soil, forest, inputs, climate exposure, and food access. A high income term can hide soil damage. Water is omitted because those layers are not ingested. The same weighted form is used for municipal adaptive capacity in Central America. | [Bouroncle et al. (2016), Climatic Change 141, adaptive capacity in Central America](https://doi.org/10.1007/s10584-016-1792-0) |

[Data explorer](https://void-harvest-rho.vercel.app/datos) · [Regional report](https://void-harvest-rho.vercel.app/informes) · [AquaCrop](https://void-harvest-rho.vercel.app/simulacion) · [GAEZ and ECOSTRESS check](https://void-harvest-rho.vercel.app/validacion-global) · [Case study](https://void-harvest-rho.vercel.app/case-study)

### Limits

#### Catalogued is not calculated

- GLDAS, GEDI and GRACE are catalogued in CMR. Their files are not decoded.
- Live SMAP, GPM and VIIRS values are not extracted. The soil-moisture card uses the bundled 2025 sample.
- RUSLE erosion stays uncalculated until local rain, soil and cover factors exist.
- GAEZ future climates, municipal summaries and extra crops are outside this route.
- ERA5 returns a job and, when it finishes, a point series. It is not a field forecast.


## Servicios conectados y fórmulas

- [Servicios y fórmulas](docs/VOIDHARVEST_DOCUMENTACION.md): fuentes conectadas, endpoints relacionados, diez fórmulas, credenciales y límites de los datos.
- [Colección Postman](VoidHarvest.postman_collection.json): importa las consultas actuales a Postman.



