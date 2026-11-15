# VoidHarvest — Data Sources and Economic Calculations

This document describes:

1. What public agronomy data VoidHarvest ingests, from where, and how it is filtered.
2. Where it is stored and how to read it.
3. Which economic calculations we can build on top of it (profitability per rotation,
   benefit/cost, NPV/IRR, risk analysis, and a sustainability score).
4. A ready-to-use prompt for researching the formulas, with a mandatory citation format.

All data comes from official Guatemalan / humanitarian open-data portals. The pipeline
keeps **only agronomy-relevant records** (strict allowlists — see `src/lib/domain/agronomy.ts`).

---

## 1. What we ingest

The ingestion pipeline (`src/lib/services/pipeline.ts`) reads four sources and writes to
Supabase Postgres + PostGIS. Every run is logged in `ingest_runs`.

### 1.1 HDX — Humanitarian Data Exchange

- Endpoint: `https://data.humdata.org/api/3/action`
- Filter: server query `guatemala agriculture` plus keyword matching on title / notes / tags.
- Table: `hdx_datasets` (metadata only; resources keep their URLs).
- Examples ingested (20): *Central America – Basic Food Prices in USD*, *Guatemala – Food
  Prices*, *Guatemala – Real Time Prices*, *Anomaly Hotspots of Agricultural Production*,
  *Central America – Classification of Municipal Agricultural Productivity*, *Central America
  – Coffee, Sugar and Banana Prices per Pound*, *Guatemala: Copernicus Vegetation Index
  Anomaly (FAPAR)*, *FAO DIEM*, *Guatemala – Agriculture and Rural Development*.
- Key field: `resources[].url` (CSV/XLSX) → price and production time series.

### 1.2 SENACYT — National Open Data Portal (MAGA)

- Endpoint: `https://catalogo.senacyt.gob.gt/api/3/action`
- Filter: organization `ministerio-de-agricultura-ganaderia-y-alimentacion` (MAGA).
- Tables: `ckan_packages` + `ckan_resources` (metadata + file links).
- Examples ingested (32): *Precios al mayorista de productos agropecuarios e
  hidrobiológicos*, *Precios Promedio Mensual de Productos Agrícolas, Pecuarios e
  Hidrobiológicos*, *Capacidad de uso de la tierra*, *Órdenes de suelo*, *Zonificación de
  uso de la tierra*, *Cobertura Vegetal y Uso de la Tierra*, *Desembolsos/Proyectos
  FONAGRO*, *Listado de agricultores familiares registrados en MAGA*, *Operadores orgánicos
  agrícolas/pecuarios*.
- Key fields: `ckan_resources.url` (the actual price/production files), `format`,
  `datastore_active`.

### 1.3 INE — National Statistics Institute

- Endpoint: `https://datos.ine.gob.gt/api/3/action`
- Filter: explicit slug allowlist (`INE_AGRONOMY_SLUGS`), resolved one by one via
  `package_show` (the portal is intermittently slow).
- Tables: `ckan_packages` + `ckan_resources`.
- Packages ingested (14):
  | Slug | What it gives us |
  | --- | --- |
  | `precios-de-referencia` | Reference prices (inputs/outputs) |
  | `precios-promedio-canasta-basica-alimentaria` | Average food-basket prices |
  | `indice-de-precios-al-por-mayor` | Wholesale price index (IPM) |
  | `ipc-por-producto-ano-2024-100-0` | CPI by product |
  | `hoja-de-balance-de-alimentos-hba` (+ `...-actualizacion-2024`) | Food balance sheet: production, imports, exports, availability |
  | `destace` | Livestock slaughter (meat production) |
  | `exportaciones-ano-2022`, `importaciones-ano-2022` | Trade volumes/values |
  | `8-acceso-a-la-tierra` (+ `-2024`) | Land access |
  | `costos-de-la-cba-urbana-y-rural` | Food-basket costs |
  | `encasba-2019` | Agricultural survey |
  | `base-de-datos-de-incentivos-inab` | Forest/agro incentives (INAB) |

### 1.4 IDEG / SEGEPLAN — OGC WFS (spatial)

- Endpoint: `https://ideg.segeplan.gob.gt/geoserver/ows` (WFS 1.1.0, forced `EPSG:4326`).
- Filter: layer-name patterns for crops, soils, land use and livestock.
- Table: `spatial_features` (GeoJSON geometry in SRID 4326 + `properties` JSONB).
- Layers ingested (20), with feature counts. Representative properties:
  - `fisico_natural:agri_granos_basicos` → `usot`, `area_ha`, `area_km`, `cod_dep`,
    `municipio`, `codigo_mun`, `departamen` (basic grains area, maize + beans, per municipality).
  - `fisico_natural:ganaderia_pasto_cultivado` (cultivated pasture).
  - `fisico_natural:clasificacion_tierras_capacidad_uso_{guatemala,chimaltenango}` (land
    capability).
  - `fisico_natural:suelo_nivel_orden_{guatemala,chimaltenango}` (soil orders).
  - `fisico_natural:cobertura_vegetal_uso_tierra_{2010,2020}` (land cover/use).
  - `fisico_natural:zonificacion_tierras_guatemala`, `fisico_natural:bosques_uso_tierra_2012`.
  - `indicadores_cc:agricultura_2010`, `areas_agricolas_*`, `areas_ganaderas_*`,
    `agri_10_*`, `potencial_forestal_con_bosque` (climate-change indicators).
  - `pder_chixoy:uso_suelo` (land use, Chixoy basin).

> Note: the `agrip` namespace is hazard/risk (landslides, floods), not agronomy, and is
> intentionally excluded.

---

## 2. Storage and API

### Tables (Supabase Postgres + PostGIS)

| Table | Content |
| --- | --- |
| `hdx_datasets` | HDX dataset metadata (`dataset_id`, `title`, `organization`, `notes`, `metadata`) |
| `ckan_packages` | CKAN packages (`portal`, `package_id`, `title`, `organization`, `metadata`) |
| `ckan_resources` | Files attached to packages (`resource_id`, `url`, `format`, `datastore_active`) |
| `spatial_features` | WFS features (`source`, `layer`, `feature_id`, `properties`, `geom`) |
| `ingest_runs` | One row per pipeline execution (status, record count, timing) |
| `spatial_layer_counts` (view) | Feature count per ingested layer |

RLS is enabled with a permissive **public read** policy and `SELECT` granted to the
`anon` / `authenticated` roles, so the front end reads with the publishable key.

### Endpoints

| Route | Purpose |
| --- | --- |
| `GET /api/data/hdx?rows=12` | Live HDX (agronomy-filtered) |
| `GET /api/data/ckan?portal=senacyt\|ine` | Live CKAN (agronomy-filtered) |
| `GET /api/data/wfs?list=1` | Live agronomy WFS layer list |
| `GET /api/data/wfs?layer=<name>` | Live features of one layer |
| `GET /api/data/stored` | Everything persisted in Supabase (read-only) |
| `POST /api/sync/hdx\|ckan\|wfs` | Runs the ETL for a source |

Append `?all=1` (GET) or `{ "all": true }` (POST) to **bypass** the agronomy filter.

### CLI

```bash
npm run migrate        # create tables, view, RLS policies, grants
npm run sync hdx       # ingest HDX
npm run sync ckan      # ingest SENACYT + INE
npm run sync wfs       # ingest all agronomy WFS layers
```

---

## 3. Calculations we can build

All formulas below are **candidates to be validated and cited** (see section 4). Values in
brackets map to our tables/fields.

### 3.1 Profitability per rotation (income − costs)

A *rotation* is a sequence of crops/fallow on the same plot (e.g. maize → beans → fallow).
Profitability is computed per cycle and then for the whole rotation.

**Gross income per crop**

```
I_c = Y_c * P_c * A
```

| Symbol | Meaning | Unit | Source in our data |
| --- | --- | --- | --- |
| `Y_c` | Yield of crop c | t/ha | MAGA / ICTA / INE `hoja-de-balance-de-alimentos-hba` |
| `P_c` | Farm-gate or wholesale price | Q/t | MAGA *Precios al mayorista/promedio mensual*; INE *precios-de-referencia*, IPM |
| `A` | Sown area | ha | `agri_granos_basicos.area_ha`; INE *8-acceso-a-la-tierra* |

**Total production cost**

```
C = C_seed + C_fertilizer + C_pesticide + C_labor + C_machinery + C_land + C_other
```

Sources: MAGA production-cost datasets, INE *costos-de-la-cba-urbana-y-rural*, ENCASBA.

**Gross margin and benefit/cost ratio**

```
GM = I - C
BCR = I / C
```

**Rotation-level profitability** (sum over the crops in the rotation, discounted if
multi-year):

```
GM_rotation = Σ_c (I_c - C_c)
```

**Multi-period indicators** — Net Present Value (NPV) and Internal Rate of Return (IRR),
using the rotation's net cash flows `CF_t` over horizon `T`:

```
NPV = Σ_{t=0}^{T} CF_t / (1 + r)^t
IRR = r such that NPV(r) = 0
```

where `r` is the discount rate (opportunity cost of capital). For annualized comparison
across crops of different cycle lengths, use the *equivalent annual annuity* of the NPV.

> Caveat: yield and price are often monthly/seasonal series; align them on the same
> time base and units (Q/quintal vs Q/tonne; 1 quintal = 100 lb ≈ 45.36 kg).

### 3.2 Risk analysis

Overlay the plot/layer geometry with climate-risk layers to get risk-weighted income:

- `indicadores_cc:areas_agricolas_sequia`, `areas_agricolas_deslizamientos`,
  `areas_agricolas_inundaciones`, `areas_ganaderas_{deslizamiento,inundaciones,sequia}`.

```
E[I] = Σ_s prob(s) * I(s)      # expected income over risk states s
```

Candidate indicators: expected value of income, downside deviation, Value-at-Risk of the
margin, and a risk-adjusted margin (`GM - λ * σ_GM`).

### 3.3 Sustainability score

A normalized weighted composite `S ∈ [0, 1]`:

```
S = Σ_i w_i * x_i_norm ,   Σ_i w_i = 1
x_i_norm = (x_i - min) / (max - min)      # min–max normalization
```

| Dimension | Indicator | Our data |
| --- | --- | --- |
| Soil | Land capability / soil order / erosion | `clasificacion_tierras_capacidad_uso_*`, `suelo_nivel_orden_*` |
| Water | Irrigation efficiency, water stress | *recursos hídricos* (INE), WFS hydrography |
| Biodiversity / cover | Vegetation cover, forest potential | `cobertura_vegetal_uso_tierra_*`, `potencial_forestal_con_bosque` |
| Inputs | Agrochemical vs organic use | MAGA *Operadores orgánicos*, *Insumos de uso permitido* |
| Climate risk | Drought / flood / landslide exposure | `indicadores_cc:areas_*` |
| Socio-economic | Land access, food security | INE *8-acceso-a-la-tierra*, HBA, SAN |

Weights `w_i` come either from equal weighting, expert elicitation, or AHP
(Analytic Hierarchy Process). Methodologies to cite: FAO **SAFA**, agricultural
sustainability index literature, CIMMYT/IICA technical notes.

---

## 4. Instructions: prompt to research the formulas

Use the template below to obtain each formula **with citations**. Never invent numbers: if
a value has no source, mark it as an assumption.

### 4.1 Copy-paste prompt template

```
You are an agricultural economist and agronomist. I need rigorously sourced formulas to
estimate (a) profitability per crop rotation = income - costs, using yields and prices
from MAGA, ICTA and INE (Guatemala), and (b) a sustainability score for smallholder
rotations in Guatemala/Central America.

For EACH formula return:
1. Name and purpose (one line).
2. The expression in LaTeX, with every variable defined and its unit.
3. How to map each variable to public Guatemalan data:
   - yields: MAGA / ICTA / INE "Hoja de Balance de Alimentos"
   - prices: MAGA wholesale/average-monthly prices, INE "Precios de referencia", IPM
   - area: IDEG WFS "agri_granos_basicos" (area_ha), INE "Acceso a la Tierra"
   - costs: MAGA production costs, INE "Costos CBA", ENCASBA 2019
4. Assumptions and limitations (e.g. unit conversions, missing data).
5. At least one citation: author(s), year, title, and DOI or stable URL. Prefer
   peer-reviewed papers and FAO/IICA/CIMMYT/MAGA/ICTA technical documents, with a
   Guatemala or Latin America focus.

Also propose, with citations:
- Benefit/Cost ratio, Gross margin, NPV and IRR for multi-cycle rotations.
- A composite sustainability index (min-max normalization + weights; justify weights,
  e.g. equal, AHP, or SAFA dimensions).
- Risk-adjusted indicators using drought/flood/landslide exposure layers.

Rules:
- Do not fabricate values or references. If you cannot find a source, say so explicitly
  and label the item "assumption / no source found".
- Distinguish nominal vs real prices and state the currency (GTQ) and the reference year.
- Flag any formula whose data is not currently available in our dataset.

Output as a Markdown table per formula plus a short "How to apply in our pipeline" note.
```

### 4.2 Verification checklist

- [ ] Every formula has ≥ 1 citation (author, year, title, DOI/URL).
- [ ] Units are consistent (quintal vs tonne; GTQ vs USD; nominal vs real).
- [ ] Time base matches between yields and prices (monthly/seasonal/annual).
- [ ] Weights of the sustainability index are justified, not arbitrary.
- [ ] Any value without a source is explicitly labeled an assumption.

### 4.3 Example search queries

- ES: `rentabilidad maíz frijol Guatemala costo de producción MAGA`
- ES: `índice de sostenibilidad agrícola Guatemala metodología`
- EN: `smallholder maize bean rotation profitability Central America`
- EN: `farm sustainability index AHP FAO SAFA`
- EN: `net present value perennial vs annual crop rotation discount rate`

### 4.4 Formula → data source → field

| Formula | Primary source | Our field/table |
| --- | --- | --- |
| Gross income | MAGA / INE prices + MAGA/ICTA yields | `ckan_resources.url` (prices), HBA (yields) |
| Sown area | IDEG WFS | `spatial_features.properties.area_ha` (`agri_granos_basicos`) |
| Production costs | MAGA, INE Costos CBA, ENCASBA | `ckan_packages` (portal `senacyt`/`ine`) |
| Risk-weighted income | IDEG climate layers | `spatial_features` (`indicadores_cc:areas_*`) |
| Sustainability score | WFS + MAGA organic/INAB + INE land access | `spatial_features`, `ckan_packages` |

---

## 5. Data gaps and next steps

1. **Resource files not downloaded yet.** We currently store metadata and resource URLs.
   To compute income/costs we must download and parse the CSV/XLSX behind
   `ckan_resources.url` (MAGA prices/costs) and HDX `resources[].url` (food prices).
2. **Yield series.** INE's *Hoja de Balance de Alimentos* provides production/availability;
   ICTA variety-level yields may require external publications.
3. **Unit harmonization.** Build a normalizer for quintal/tonne, GTQ/USD and
   nominal/real prices.
4. **Geospatial joins.** Join `agri_granos_basicos.area_ha` with risk layers by
   `codigo_mun` / geometry to produce risk-weighted margins per municipality.
5. **Sustainability weights.** Decide the weighting method (equal vs AHP vs SAFA) and
   document the choice with citations.

---

## References (to be completed from the research prompt)

Add here the citations returned by the prompt in section 4, in the format:
`Author(s) (Year). Title. Journal/Publisher. DOI/URL.`
