# Data sources — VoidHarvest

> **Regla de gobernanza (obligatoria).** Cualquier dataset, fuente, API o módulo
> relacionado con datos que se cree, modifique o integre en `src/lib/` **debe**
> registrarse aquí de inmediato. Si un adaptador cambia sin actualizar este
> documento, el trabajo se considera **incompleto**. Ver la regla en `AGENTS.md`.

Este documento separa explícitamente cuatro grupos:

1. **Datasets locales / regionales** — alimentan el frontend actual.
2. **Datasets satelitales / externos implementados** — incluye ECOSTRESS (aislado).
3. **Datasets globales agronómicos implementados** — incluye GAEZ v5.
4. **Pendientes / no implementados**.

---

## 1. Datasets locales / regionales (frontend actual)

Consumidos por la interfaz a través de `/api/data/*` y `/api/reports/*`. No
dependen de NASA ni de tokens externos. Su lógica vive fuera de `src/lib/nasa/`
y **no** debe mezclarse con las fuentes satelitales.

| Fuente | Portal / endpoint upstream | Almacenamiento | Endpoint VoidHarvest | Notas |
|---|---|---|---|---|
| **HDX** (Humanitarian Data Exchange) | `https://data.humdata.org/api/3/action` | `hdx_datasets` (metadatos + URLs de recursos) | `GET /api/data/hdx` | Filtro agronómico; precios y producción de Guatemala. |
| **SENACYT — Portal Nacional (MAGA)** | `https://catalogo.senacyt.gob.gt/api/3/action` | `ckan_packages` / `ckan_resources` | `GET /api/data/ckan?portal=senacyt` | Precios, costos y zonificación del MAGA. |
| **INE — Instituto Nacional de Estadística** | `https://datos.ine.gob.gt/api/3/action` | `ckan_packages` / `ckan_resources` | `GET /api/data/ckan?portal=ine` | Precios de referencia, IPC, hojas de balance. |
| **IDEG / SEGEPLAN — OGC WFS** | `https://ideg.segeplan.gob.gt/geoserver/ows` (WFS 1.1.0, `EPSG:4326`) | `spatial_features` (GeoJSON + `properties` JSONB) | `GET /api/data/wfs` | La ingesta del informe regional filtra por `codigo_mun` (Jocotenango 302, Chimaltenango 401, Escuintla 501) y prioriza cultivos, pastos y amenazas agrícolas; evita descargar capas nacionales completas. |
| **SENACYT — Precios mayoristas** | Paquete CKAN `precios-al-mayorista-de-productos-agropecuarios-e-hidrobiologicos`, endpoint `datastore_search` | `agri_prices` (máximo 100 filas) | `GET /api/reports/regions` | Los recursos se resuelven directamente desde CKAN, no desde la lista local truncada de 100 recursos. Se aceptan las columnas de fecha `Fecha`/`Año` y precios con separador de miles. |
| **Supabase (persistencia oficial)** | Postgres + PostGIS mediante Supabase Data API / PostgREST (HTTPS 443) | `hdx_datasets`, `ckan_packages`, `ckan_resources`, `spatial_features`, `ingest_runs`, `agri_prices` | Lecturas existentes en `/api/data/stored` y `/api/reports/*`; escritura por pipeline TS con `@supabase/supabase-js` | Persistencia relacional de datos locales/regionales; separación intacta de fuentes satelitales/globales; RLS con lectura pública (`anon`) y escritura de servicio solo servidor. |
| **Mediciones propias — línea base NASA Space Apps** | `src/lib/field-measurements/baseline.ts`; medición ESP32/DS18B20 e infiltración de campo, Finca en Jocotenango, 2026-11-14 | `field_campaigns` (informe estructurado JSONB) y `field_quadrant_measurements` (lecturas normalizadas C1–C3) | `GET /api/field-measurements`; vista `/campo` | Fuente primaria del proyecto. Humedad relativa según calibración propia; pH cualitativo; limitaciones y contexto NASA POWER se conservan como datos, sin reinterpretarlos como mediciones directas. Seed TypeScript idempotente: `npm run seed:field-baseline`. |
| **Reportes regionales** | Derivado de lo anterior | — | `GET /api/reports/regions` | Agregaciones por región/municipio. |
| **Sincronización ETL** | Los cuatro portales anteriores | Escribe por Supabase PostgREST | `POST /api/sync/[source]` (Bearer `SYNC_API_TOKEN`) | `hdx`, `ckan`, `wfs`, `prices`; clave admin solo servidor. |

El esquema y el proceso de sincronización se documentan en
[`Supabase Migration.md`](Supabase%20Migration.md). La migración es una
operación de persistencia de los feeds locales/regionales, no una fuente
satelital ni una modificación de sus endpoints de lectura.

---

## 2. Datasets satelitales / externos implementados

Adaptadores NASA y Copernicus en `src/lib/nasa/` y `src/lib/copernicus/`, servidos
por `/api/nasa/*` y `/api/copernicus/*`. El frontend local **no** consume estas
rutas directamente; se consultan desde endpoints agregadores o explícitamente.

| Fuente | Producto / resolución | Endpoint VoidHarvest | Requisito | Estado |
|---|---|---|---|---|
| **NASA POWER** | Agroclimatología, ~0.5° | `GET /api/nasa/power`, `/api/nasa/field-profile`, `/api/formulas` | — | Implementado |
| **MODIS vía ORNL MODISTools** | MOD13Q1/MYD13Q1, 250 m, 16 días | `GET /api/nasa/ndvi` | — | Implementado |
| **ISRIC SoilGrids 2.0** | Suelo, ~250 m | `GET /api/nasa/soil`, `/api/nasa/field-profile` | — | Implementado |
| **NASA HLS Sentinel-2 (HLSS30)** | Reflectancia + Fmask, 30 m | `GET /api/nasa/hls` | `EARTHDATA_TOKEN` | Implementado |
| **NASA SRTM** | Elevación 30 m | `GET /api/nasa/terrain` | `EARTHDATA_TOKEN` | Implementado |
| **NASA CMR** | Metadatos de gránulos | `GET /api/nasa/catalog`, `/api/nasa/assets` | — (metadatos públicos) | Implementado |
| **NASA Earthdata Cloud** | Archivos protegidos | `GET /api/nasa/assets/download` | `EARTHDATA_TOKEN` | Implementado |
| **NASA GIBS / Worldview** | Snapshot PNG | `GET /api/nasa/imagery` | — | Implementado |
| **Copernicus Sentinel-2 L2A (STAC)** | Metadatos de escenas | `GET /api/copernicus/sentinel-2` | — | Solo metadatos (sin índices) |
| **Copernicus CDS — ERA5** | Metadatos de job | `GET\|POST /api/copernicus/era5` | `CDS_API_KEY` | Solo metadatos (sin NetCDF) |
| **NASA ECOSTRESS LST** | `ECO_L2T_LSTE` v003, 70 m, dirigido | `GET /api/nasa/ecostress?product=lst` | `EARTHDATA_TOKEN` | **Implementado** |
| **NASA ECOSTRESS ET** | `ECO_L3T_JET` v003, 70 m, dirigido | `GET /api/nasa/ecostress?product=et[&rwsi=1]` | `EARTHDATA_TOKEN` | **Implementado** |

### 2.1 ECOSTRESS — implementación aislada

Código exclusivo de ECOSTRESS, separado del resto de adaptadores:

- `src/lib/nasa/geotiff.ts` — helpers COG compartidos (`latLonToUtm`, `sampleGeoTiffPixel`).
- `src/lib/nasa/ecostress.ts` — adaptador con caché en memoria de 12 h.
- `src/app/api/nasa/ecostress/route.ts` — endpoint.

Detalles verificados contra la documentación oficial (Collection 3 / V003):

- **LST (`ECO_L2T_LSTE`)**: `_LST.tif` es float32 en Kelvin nativo, sin escala
  para el COG tiled V003 (`fill = NaN`); conversión `°C = K − 273.15`. El factor
  `0.02` corresponde al producto gridded L2G, no a este producto L2T.
  Máscaras: `_cloud.tif` (0 = despejado, 1 = nube, 255 = fill) y `_QC.tif`
  (bits 0–1 QA obligatoria; solo `11` = no producido se enmascara).
- **ET (`ECO_L3T_JET`)**: `_ETdaily.tif` es float32 en **mm/día** (`fill = NaN`),
  sin escala; `_cloud.tif` es uint8 (0 = ausencia, 1 = presencia, 255 = fill).
- **RWSI** (solo con `rwsi=1` en el producto ET): `RWSI = clamp(1 − ET_real / ET0, 0, 1)`,
  con `ET0` diario derivado de NASA POWER (Hargreaves–Samani).
- **Tiles**: MGRS/UTM modificado (EPSG 326xx/327xx), 109800 m, 70 m/píxel.
- **Cobertura**: instrumento dirigido → ventanas vacías son normales. Gránulos
  fuera de tile o con proyección no soportada se saltan, nunca rompen la serie.

---

## 3. Datasets globales agronómicos implementados

| Fuente | Productos | Endpoint | Separación |
|---|---|---|---|
| **FAO / IIASA GAEZ v5** | Aptitud `RES05-SIX`, rendimiento alcanzable `RES05-YXX`, déficit hídrico `RES02-WDE` | `GET /api/agronomy/gaez` | Global; aislado de `/api/data/*`, `/api/reports/*` y ECOSTRESS. |

### 3.1 FAO / IIASA GAEZ v5 — capa global de agronomía

- `src/lib/agronomy/gaez.ts` — adaptador TypeScript aislado, lectura remota por
  rangos de los GeoTIFF oficiales y caché en memoria de 12 h.
- `src/app/api/agronomy/gaez/route.ts` — consulta puntual de aptitud y rendimiento.
- `src/types/agronomy.ts` — contrato tipado, independiente de NASA y del dominio local.
- `src/app/validacion-global/page.tsx` — panel manual para comprobar GAEZ y ECOSTRESS.

GAEZ v5 se desarrolló conjuntamente por FAO e IIASA. La integración consulta
archivos públicos de los mapsets RES05 y RES02 en el bucket oficial FAO:

- **Periodo implementado**: HP0120 (promedio 2001–2020), fuente climática
  AgERA5, escenario histórico `HIST`.
- **Capas**: `RES05-SIX` (índice de aptitud publicado), `RES05-YXX`
  (rendimiento alcanzable) y `RES02-WDE` (déficit/necesidad hídrica del ciclo,
  en mm). No se aplican umbrales inventados para convertir el índice en clases.
- **Manejo**: `LRLM`, `HRLM`, `LILM` o `HILM` para contrastar secano/riego e
  insumos bajos/altos.
- **Cultivos habilitados**: maíz, frijol, café, caña de azúcar, yuca y banano.
- **YBI**: solo se calcula si el consumidor pasa `actualYieldKgHa` para un
  único cultivo. Es el cociente de ese valor entre el rendimiento alcanzable
  GAEZ y exige que ambos estén en la misma base de producto/humedad. No lee ni
  modifica tablas locales de fincas.
- **Límites**: muestreo de un píxel de ~1 km, no promedio de municipio; la
  aptitud no es una recomendación agronómica de parcela. Las capas futuras,
  rotaciones simuladas y otros cultivos no están habilitados todavía.

La fuente de archivos es `https://storage.googleapis.com/fao-gismgr-gaez-v5-data/`;
el portal y la documentación de metadatos están en `https://data.apps.fao.org/gaez/`.

### 3.2 Modelo propio de humedad del suelo

Servicio aparte del adaptador NASA y de AquaCrop. La página de simulación
(`/simulacion`) arma las entradas con NASA POWER diario y llama `POST /predict`.

| Pieza | Detalle |
|---|---|
| **Servicio** | `https://voidharvest-model.onrender.com` (`MOISTURE_MODEL_URL` lo sustituye). Código en `src/lib/model/moisture.ts`. |
| **Salida** | Humedad volumétrica en m³/m³, la misma unidad que SMAP, más un estrés hídrico `bajo` / `medio` / `alto`. |
| **Entrenamiento** | Un píxel de ~9 km centrado en Jocotenango (14.58, −90.74). Días de 2023 a noviembre de 2026. La etiqueta es la humedad SMAP. |
| **Entradas que aprende** | Lluvia acumulada de 7 días, lluvia de 30 días, temperatura, ET0 (Hargreaves–Samani) y día del año. Salen del clima diario POWER. |
| **Contrato extra** | `POST /predict` también exige `ndvi` y `slope`. El modelo entrenado no los usa; el cliente envía `0`. |
| **Evaluación** | Últimos 102 días, fuera del entrenamiento: error medio 0.070 m³/m³, R² 0.29. Primera versión, no precisa. |
| **Punto consultado** | `DEMO_FIELD` 14.5861, −90.8031, la misma celda POWER que el píxel de entrenamiento. |

No proyecta rendimiento ni sustituye la muestra SMAP de Q1 2025 ni la lectura del pozo.


## 4. Pendientes / no implementados

| Fuente / capacidad | Motivo | Estado |
|---|---|---|
| **Sentinel-2 L2A — índices de bandas** (NDVI/NDWI) | Solo se consultan metadatos STAC | Pendiente |
| **GAEZ v5 — proyecciones futuras, nuevos cultivos y resumen municipal** | Primera integración limita consulta a puntos y baseline HP0120 | Pendiente |
| **ERA5 — procesamiento NetCDF** | Solo metadatos de job | Pendiente |
| **GLDAS** | Fuera del alcance actual | No implementado |
| **GEDI L4A** | Solo catalogado en CMR | No implementado (sin analítica) |
| **GRACE / GRACE-FO** | Solo catalogado en CMR | No implementado (sin analítica) |
| **SMAP L3/L4, GPM IMERG, VIIRS NDVI** | Solo catalogado en CMR | No implementado (sin analítica) |
| **ECOSTRESS L4T (ESI, WUE)** | Fuera del alcance actual | No implementado |
| **RUSLE (erosión)** | Faltan factores locales defendibles | Pendiente |
| **YBI / fórmulas de rendimiento y benchmarks EE. UU.** | Fuera del alcance | No implementado |

---

## Referencias

- [NASA ECOSTRESS](https://ecostress.jpl.nasa.gov/) · [LP DAAC ECOSTRESS](https://lpdaac.usgs.gov/product_search/?view=list&tags=ECOSTRESS)
- [ECOSTRESS Collection 3 user guides (GitHub)](https://github.com/ECOSTRESS-Collection-3)
- [FAO GAEZ v5 portal](https://data.apps.fao.org/gaez/) · [GAEZ v5 platform guide](https://github.com/un-fao/gaezv5/wiki/21.-GAEZ-v5-Platform-User-Guide) · [GAEZ v5 platform resources and license](https://raw.githubusercontent.com/un-fao/gaezv5/main/GAEZ-v5-Platform/README.md)
- [NASA POWER](https://power.larc.nasa.gov/) · [NASA CMR](https://cmr.earthdata.nasa.gov/search/) · [NASA HLS](https://hls.gsfc.nasa.gov/)
- [Copernicus Data Space STAC](https://documentation.dataspace.copernicus.eu/APIs/STAC.html)
