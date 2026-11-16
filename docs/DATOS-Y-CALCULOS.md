# VoidHarvest — Data Sources and Economic Calculations

This document describes:

1. What public agronomy data VoidHarvest ingests, from where, and how it is filtered.
2. Where it is stored and how to read it.
3. Which economic calculations we build on top of it (profitability per rotation,
   benefit/cost, NPV/IRR/EAA, geospatial risk analysis, and a sustainability score),
   with rigorously sourced formulas.
4. A ready-to-use prompt for researching further formulas, with a mandatory citation format.
5. The implementation plan and current data gaps.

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
  | `ipc-por-producto-ano-2024-100-0` | CPI by product (deflator) |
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
- Layers ingested (20). Representative properties:
  - `fisico_natural:agri_granos_basicos` → `usot`, `area_ha`, `area_km`, `cod_dep`,
    `municipio`, `codigo_mun`, `departamen` (basic grains area, maize + beans, per municipality).
  - `fisico_natural:ganaderia_pasto_cultivado` (cultivated pasture).
  - `fisico_natural:clasificacion_tierras_capacidad_uso_{guatemala,chimaltenango}` (land capability).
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
| `GET /api/data/hdx?datasetId=<id>&resourceId=<id>&limit=10` | Preview of a CSV resource's first rows |
| `GET /api/data/ckan?portal=senacyt\|ine` | Live CKAN (agronomy-filtered) |
| `GET /api/data/ckan?portal=<p>&resource=<id>&limit=10` | Datastore records of one CKAN resource |
| `GET /api/data/wfs?list=1` | Live agronomy WFS layer list |
| `GET /api/data/wfs?layer=<name>` | Live features of one layer |
| `GET /api/data/stored` | Everything persisted in Supabase (read-only) |
| `POST /api/sync/hdx\|ckan\|wfs` | Runs the ETL for a source |

Append `?all=1` (GET) or `{ "all": true }` (POST) to **bypass** the agronomy filter.

### CLI

```bash
npm run migrate:all    # ingest current datasets through Supabase HTTPS
# Apply schema.sql separately in the Supabase SQL Editor when DDL changes
npm run sync hdx       # ingest HDX
npm run sync ckan      # ingest SENACYT + INE
npm run sync wfs       # ingest all agronomy WFS layers
```

---

## 3. Economic, risk and sustainability calculations

Units: monetary values are **real Guatemalan quetzales (GTQ)**, normalized to the 2024
base year. Guatemalan series are often in *quintales* (1 qq = 0.0453592 t) and *manzanas*
(1 mz ≈ 0.6987 ha); normalize before multiplying. Helpers live in
`src/lib/domain/units.ts` (`quintalPerManzanaToTonnePerHectare`, `deflateToBaseYear`).

### 3.1 Crop rotation gross income and gross margin

**Purpose.** Total net operating profit over a multi-crop cycle, before fixed overhead and
discounting.

**Expressions**

```
I_c = Y_c · P_c · A_c
C_c = Σ_k ( Q_{c,k} · W_{c,k} ) + C_fixed,c
GM_rot = Σ_{c=1}^{n} ( I_c − C_c )
```

| Symbol | Meaning | Unit |
| --- | --- | --- |
| `I_c` | Gross income for crop `c` | GTQ |
| `Y_c` | Yield of crop `c` | t/ha |
| `P_c` | Real farm-gate / wholesale price | GTQ/t |
| `A_c` | Cultivated area for crop `c` | ha |
| `C_c` | Total variable + allocated cost for crop `c` | GTQ |
| `Q_{c,k}, W_{c,k}` | Quantity and unit price of input `k` (seed, fertilizer, pesticide, labor, machinery) | — |

**VoidHarvest data mapping**

- `Y_c`: derived from INE `hoja-de-balance-de-alimentos-hba` (`ckan_resources.url` — ratio
  of production volume to harvested area) or MAGA/ICTA technical records.
- `P_c`: MAGA *Precios Promedio Mensual / Mayorista* (`ckan_packages`, portal `senacyt`) and
  INE `precios-de-referencia` / `indice-de-precios-al-por-mayor`.
- `A_c`: `spatial_features.properties->>'area_ha'` from `fisico_natural:agri_granos_basicos`,
  validated against INE `8-acceso-a-la-tierra`.
- `C_c`: MAGA production-cost tables (`ckan_resources.url`), INE `encasba-2019`, and rural
  labor proxies via `costos-de-la-cba-urbana-y-rural`.

**Assumptions & limitations**

- **Unit conversion:** normalize quintales→t and manzanas→ha before multiplication.
- **Price deflation:** deflate nominal prices to constant 2024 GTQ using
  `ipc-por-producto-ano-2024-100-0` (`IPC_base / IPC_t`).
- **Data gap:** `ckan_resources.url` currently holds links; CSV/XLSX parsing is required to
  extract granular cost breakdowns (`Q_{c,k}, W_{c,k}`).

**Citations.** Kay, Edwards & Duffy (2020), *Farm Management* (9th ed.), McGraw-Hill
(enterprise budgeting & rotation gross margin); CIMMYT / IICA (2018), *Metodología para la
evaluación económica de sistemas de producción de granos básicos en Centroamérica*.

**Apply in our pipeline:** `grossIncome`, `productionCost`, `grossMargin` in
`src/lib/services/economics.ts`; convert units with `src/lib/domain/units.ts` per
`codigo_mun`.

### 3.2 Multi-period viability: BCR, NPV, IRR and EAA

**Purpose.** Evaluate multi-season or agroforestry rotations (annual basic grains vs.
INAB-incentivized timber/perennial systems) accounting for the time value of money.

**Expressions**

```
BCR = Σ_{t=0}^{T} I_t/(1+r)^t  /  Σ_{t=0}^{T} C_t/(1+r)^t
NPV = Σ_{t=0}^{T} (I_t − C_t)/(1+r)^t
0   = Σ_{t=0}^{T} (I_t − C_t)/(1+IRR)^t
EAA = NPV · r / (1 − (1+r)^{−T})
```

| Symbol | Meaning | Unit |
| --- | --- | --- |
| `I_t, C_t` | Real gross inflows and outflows in period `t` | GTQ |
| `T` | Rotation horizon | years / cycles |
| `r` | Real social or private discount rate | dimensionless (e.g. 0.08–0.12) |
| `EAA` | Equivalent annual annuity (compares rotations of different lengths) | GTQ/year |

**VoidHarvest data mapping**

- `I_t, C_t`: aggregated cycle cash flows from §3.1, plus public subsidies from INE
  `base-de-datos-de-incentivos-inab` and MAGA *Desembolsos/Proyectos FONAGRO*.
- `r`: **Assumption / no source in the dataset.** Parameterize it; default to SEGEPLAN's
  standard social discount rate (12%) or the BANGUAT real lending rate.

**Assumptions & limitations**

- **IRR non-uniqueness:** rotations with multiple negative years (replanting, fallow) can
  yield multiple roots; prefer `NPV` and `EAA` as decision rules.
- `r` must be passed as a configurable parameter.

**Citations.** Gittinger (1982), *Economic Analysis of Agricultural Projects* (2nd ed.),
Johns Hopkins University Press / World Bank; Boardman, Greenberg, Vining & Weimer (2018),
*Cost-Benefit Analysis: Concepts and Practice* (5th ed.), Cambridge University Press,
DOI `10.1017/9781108235594`.

**Apply in our pipeline:** `npv`, `irr`, `benefitCostRatio`, `equivalentAnnualAnnuity` in
`src/lib/services/economics.ts`. `irr` returns `null` when it cannot converge.

### 3.3 Geospatial climate-risk-adjusted income and downside risk

**Purpose.** Discount expected rotation margins by municipal exposure to drought, flood and
landslide hazards.

**Expressions**

```
p_{m,s} = Area( G_crop,m ∩ G_hazard,s ) / Area( G_crop,m )
E[GM_m] = Σ_{s∈S} p_{m,s} · (1 − L_s) · GM_m
RAM_m   = E[GM_m] − λ · σ_{GM,m}
```

| Symbol | Meaning | Unit |
| --- | --- | --- |
| `p_{m,s}` | Exposure share of agricultural land in municipality `m` to hazard `s` | [0, 1] |
| `L_s` | Income-loss coefficient under hazard `s` | [0, 1] |
| `λ` | Risk-aversion coefficient | ≥ 0 |
| `σ_{GM,m}` | Std. dev. of gross margin (price/yield volatility) | GTQ/ha |

**VoidHarvest data mapping**

- `G_crop,m`: `spatial_features` (`fisico_natural:agri_granos_basicos`).
- `G_hazard,s`: `spatial_features` (`indicadores_cc:areas_agricolas_{sequia,inundaciones,deslizamientos}`).
- `σ_{GM,m}`: variance from HDX *Guatemala – Food Prices* / *FAO DIEM* and MAGA monthly price series.
- `L_s`: **Assumption / no source in the dataset**; parameterize as scenario values
  (e.g. moderate drought `L = 0.25`, severe `L = 0.50`), calibrating with FAO DIEM reports.

**Assumptions & limitations**

- **Spatial independence:** if hazard polygons overlap, partition `S` into mutually
  exclusive states so `Σ_s p_{m,s} = 1`.
- Loss coefficients are not in the WFS layers and must be supplied externally.

**Citations.** Markowitz (1952), "Portfolio Selection", *The Journal of Finance* 7(1),
77–91, DOI `10.1111/j.1540-6261.1952.tb01525.x`; Hardaker, Lien, Anderson & Huirne (2015),
*Coping with Risk in Agriculture: Applied Decision Analysis* (3rd ed.), CABI,
DOI `10.1079/9781780645742.0000`.

**Apply in our pipeline:** `computeRiskExposure()` in `src/lib/services/risk.ts` runs a
PostGIS `ST_Intersection` / `ST_Area(geom::geography)` grouped by `codigo_mun` to populate
`p_{m,s}`; apply `L_s` and `riskAdjustedMargin` in `src/lib/services/economics.ts`.

### 3.4 Composite agricultural sustainability score

**Purpose.** Aggregate biophysical, input, climate-resilience and socio-economic indicators
into a normalized [0, 1] score aligned with FAO SAFA dimensions.

**Expressions**

```
x_{i,m}^norm = (x_{i,m} − min x_i)/(max x_i − min x_i)     if indicator i is beneficial
             = (max x_i − x_{i,m})/(max x_i − min x_i)     if indicator i is detrimental

S_m = Σ_{d=1}^{D} W_d · ( Σ_{i∈d} w_{i,d} · x_{i,m}^norm )
      with Σ_d W_d = 1 and Σ_{i∈d} w_{i,d} = 1
```

| Symbol | Meaning |
| --- | --- |
| `x_{i,m}` | Raw value of indicator `i` in municipality `m` |
| `x_{i,m}^norm` | Min-max normalized indicator ∈ [0, 1] |
| `W_d` | Weight of dimension `d` (equal, AHP, or SAFA) |
| `w_{i,d}` | Sub-indicator weight within dimension `d` |

**VoidHarvest data mapping** (dimensions from `src/lib/domain/sustainability-weights.ts`)

- Soil & land capability: concordance between `cobertura_vegetal_uso_tierra_2020` and
  `clasificacion_tierras_capacidad_uso_*`, `suelo_nivel_orden_*`.
- Biodiversity & forest: `potencial_forestal_con_bosque`, `bosques_uso_tierra_2012`, and
  INAB incentive density (`base-de-datos-de-incentivos-inab`).
- Input intensity: registered organic operators (MAGA *Operadores orgánicos agrícolas/pecuarios*).
- Climate exposure: inverse of `Σ_s p_{m,s}` from `indicadores_cc:areas_*`.
- Social & food security: INE `8-acceso-a-la-tierra` and `hoja-de-balance-de-alimentos-hba`.

**Assumptions & limitations**

- **Compensability:** linear weighting lets a high economic score mask soil degradation;
  use geometric aggregation `∏ (x_i^norm)^{w_i}` if strict non-compensability is required.
- **Water dimension omitted:** INE `recursos-hidricos*` and WFS `hidrografia` layers are not
  ingested, so no water sub-index is active.

**Citations.** FAO (2014), *SAFA: Sustainability Assessment of Food and Agriculture Systems
Guidelines* (v3.0), ISBN 978-92-5-108485-4; OECD & JRC (2008), *Handbook on Constructing
Composite Indicators*, DOI `10.1787/9789740463466-en`; Saaty (1980), *The Analytic
Hierarchy Process*, McGraw-Hill.

**Apply in our pipeline:** `normalize` and `computeSustainabilityScore` in
`src/lib/domain/sustainability-weights.ts`. Compute min-max bounds across all 340
Guatemalan municipalities (`codigo_mun`) so scores stay comparable, and re-normalize when
an indicator lacks coverage.

---

## 4. Instructions: prompt to research further formulas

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

---

## 5. Implementation plan

| Module | Responsibility |
| --- | --- |
| `src/lib/domain/units.ts` | qq↔t, mz↔ha conversions and CPI deflation (`deflateToBaseYear`) |
| `src/lib/services/economics.ts` | `grossIncome`, `productionCost`, `grossMargin`, `benefitCostRatio`, `npv`, `irr`, `equivalentAnnualAnnuity`, `riskAdjustedMargin` |
| `src/lib/services/risk.ts` | `computeRiskExposure()` — PostGIS `p_{m,s}` per `codigo_mun` |
| `src/lib/domain/sustainability-weights.ts` | versioned dimensions/indicators + `normalize`, `computeSustainabilityScore` |

Next steps to operationalize:

1. Download and parse the resource files behind `ckan_resources.url` (MAGA prices/costs) and
   HDX `resources[].url` (food prices) into normalized tables.
2. Build yield series from INE `hoja-de-balance-de-alimentos-hba` (production / harvested area);
   ICTA variety-level yields may require external publications.
3. Expose the calculations through an API route and a UI section on `/datos`.

---

## 6. Data gaps

1. **Resource files not downloaded yet.** We store metadata and resource URLs; income/cost
   computation requires parsing the CSV/XLSX behind `ckan_resources.url` and HDX
   `resources[].url`.
2. **Discount rate `r`.** Not in the dataset; parameterize (default SEGEPLAN 12% / BANGUAT).
3. **Loss coefficients `L_s`.** WFS layers give spatial exposure, not empirical yield-loss
   percentages; calibrate with FAO DIEM or literature.
4. **Unit harmonization.** Normalize quintal/tonne, manzana/hectare, GTQ/USD and
   nominal/real prices.
5. **Geospatial joins.** Join `agri_granos_basicos.area_ha` with risk layers by
   `codigo_mun` / geometry for risk-weighted margins per municipality.

---

## 7. References

- Boardman, A. E., Greenberg, D. H., Vining, A. R., & Weimer, D. L. (2018). *Cost-Benefit
  Analysis: Concepts and Practice* (5th ed.). Cambridge University Press.
  DOI: 10.1017/9781108235594
- CIMMYT / IICA (2018). *Metodología para la evaluación económica de sistemas de producción
  de granos básicos en Centroamérica*. IICA.
- FAO (2014). *SAFA: Sustainability Assessment of Food and Agriculture Systems Guidelines*
  (Version 3.0). Food and Agriculture Organization of the United Nations.
  ISBN: 978-92-5-108485-4
- Gittinger, J. P. (1982). *Economic Analysis of Agricultural Projects* (2nd ed.). Johns
  Hopkins University Press / World Bank. ISBN: 0-8018-2912-7
- Hardaker, J. B., Lien, G., Anderson, J. R., & Huirne, R. B. M. (2015). *Coping with Risk
  in Agriculture: Applied Decision Analysis* (3rd ed.). CABI Publishing.
  DOI: 10.1079/9781780645742.0000
- Kay, R. D., Edwards, W. M., & Duffy, P. A. (2020). *Farm Management* (9th ed.).
  McGraw-Hill Education.
- Markowitz, H. (1952). Portfolio Selection. *The Journal of Finance*, 7(1), 77–91.
  DOI: 10.1111/j.1540-6261.1952.tb01525.x
- OECD & JRC (2008). *Handbook on Constructing Composite Indicators: Methodology and User
  Guide*. OECD Publishing. DOI: 10.1787/9789264043466-en
- Saaty, T. L. (1980). *The Analytic Hierarchy Process*. McGraw-Hill.
