# Guía de endpoints para el frontend de VoidHarvest

Guía de integración basada en las rutas y tipos que existen en `src/app/api`, `src/types` y `src/lib`. Está pensada para el frontend que consume VoidHarvest; los secretos permanecen en el servidor.

## Inicio rápido

Durante desarrollo, usa `http://localhost:3000` como `baseUrl`. El punto de Jocotenango es `lat=14.5861&lon=-90.8031`; la mayoría de rutas NASA aceptan omitir ambas coordenadas y usar ese punto por defecto. Si envías una, debes enviar las dos.

```ts
const response = await fetch(
  `${baseUrl}/api/formulas?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31`,
);
const body = await response.json();
if (!response.ok || !body.ok) throw new Error(body.error?.message ?? "Error de API");
```

La mayoría de rutas NASA/Copernicus usa esta envoltura:

```json
{
  "ok": true,
  "meta": {
    "generatedAt": "2026-11-15T00:00:00.000Z",
    "elapsedMs": 850,
    "field": { "lat": 14.5861, "lon": -90.8031, "resolvedFrom": "query" }
  },
  "sources": [{ "id": "power", "name": "NASA POWER", "url": "https://power.larc.nasa.gov/" }],
  "data": {}
}
```

Los errores de esas rutas normalmente son `{ "ok": false, "error": { "code", "message", "hint?" } }`. Las rutas `/api/data/*`, `/api/reports/*`, `/api/sync/*` y el proxy AquaCrop tienen envolturas distintas; se documentan por separado. Las respuestas de proveedores remotos pueden tardar o fallar; representa estados de carga, vacíos y errores.

## Endpoints recomendados para la pantalla del campo

### `GET /api/formulas`

Calcula los indicadores **1–8** de la ventana solicitada. No expone fórmulas 9–10. Consulta internamente NASA POWER (lluvia y temperatura diaria), calcula ET0 de referencia con Hargreaves–Samani, consulta SoilGrids (suelo) y MODIS NDVI; si MODIS falla, intenta HLS Sentinel-2 cuando `EARTHDATA_TOKEN` está configurado.

Parámetros: `lat`, `lon` opcionales como par; `start`, `end` opcionales en `YYYY-MM-DD`; ventana máxima de 366 días. Predeterminado: aproximadamente el último año hasta dos días antes de hoy.

Ejemplo fijo: `GET /api/formulas?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31`.

`data.formulas` es una lista con `id`, `name`, `symbol`, `value`, `unit`, `status`, `equation` e `interpretation`. Indicadores: 1 balance climático `Σ(P−ET0)` en mm; 2 aridez `ΣP/ΣET0`; 3 racha máxima con lluvia diaria <1 mm; 4 conteo de días ≥25 mm; 5 GDD con límites genéricos 10–30 °C y base 10 °C; 6 PAWC estimada por textura en mm/m; 7 stock SOC 0–30 cm en t/ha; 8 anomalía/tendencia NDVI. Las fórmulas 6–7 son estimaciones cartográficas; la fórmula 8 devuelve un objeto con anomalía, tendencia, muestras, fuente y posible fallback.

También devuelve `data.window`, `data.dataCoverage` (cobertura observada) y `data.layerErrors` (fallos parciales). Los estados pueden ser `calculated`, `calculated_estimate`, `partial`, `insufficient_samples` o `unavailable`. No conviertas `null` a cero: significa que no hay valor suficiente.

### `GET /api/nasa/field-profile`

Agrega climatología/estacionalidad NASA POWER, SoilGrids, MODIS NDVI, HLS NDVI, terreno SRTM, disponibilidad NASA CMR y señales para un solo punto. Es útil para inicializar una vista de campo con una petición. Acepta `lat` y `lon`, ambos opcionales; Jocotenango es el default.

Ejemplo: `GET /api/nasa/field-profile?lat=14.5861&lon=-90.8031`.

`data` incluye `climate`, `seasonality`, `soil`, `vegetation`, `hls`, `terrain`, `availability`, `signals`, `gaps` y `layerErrors`. Cada capa puede ser `null` si su proveedor falló. `signals` resume agua, suelo, vegetación, calor y terreno. **SMAP solo aparece como disponibilidad de granulas en `availability`; no proporciona valores de humedad a este perfil.** GLDAS/GEDI también son catálogo, no variables extraídas.

## NASA

### `GET /api/nasa/power`

NASA POWER ofrece clima agroclimatológico global. Parámetros: punto opcional; `resolution=climatology|monthly|daily` (default `climatology`); `parameters` lista CSV de IDs permitidos; para mensual, `start`/`end` son años; para diario son fechas `YYYY-MM-DD`.

Ejemplos: `...?lat=14.5861&lon=-90.8031&resolution=climatology`; `...?lat=14.5861&lon=-90.8031&resolution=monthly&start=2005&end=2025`; `...?lat=14.5861&lon=-90.8031&resolution=daily&start=2025-01-01&end=2025-12-31`.

Climatología devuelve `data.months` y `data.annual` (precipitación, ET0 estimada, balance, temperaturas, aridez, estaciones seca/crecimiento y derivados). Mensual devuelve `series`, agregados anuales, tendencias y anomalía. Diario devuelve `series` con precipitación/temperaturas por fecha y `summary` con lluvia acumulada, días secos/lluviosos intensos, racha seca y GDD. Unidad y parámetro dependen del campo; los parámetros válidos están enumerados en `GET /api/nasa`.

### `GET /api/nasa/soil`

ISRIC SoilGrids 2.0, aunque no es un producto NASA. Solo requiere punto opcional. Ejemplo: `GET /api/nasa/soil?lat=14.5861&lon=-90.8031`.

Devuelve `data.layers` para 0–5, 5–15 y 15–30 cm con porcentajes de arcilla/arena/limo, carbono orgánico (g/kg), pH y densidad aparente (kg/dm³); `data.topsoil` pondera el perfil 0–30 cm; `data.derived` incluye capacidad de agua disponible estimada (mm/m), grupo hidrológico y stock de carbono (t/ha). Predicción de rejilla de ~250 m, no una muestra de la parcela.

### `GET /api/nasa/smap`

Sirve la extracción puntual descargada manualmente desde NASA AppEEARS para Jocotenango, producto SMAP L4 `SPL4SMGP.008`. No consulta AppEEARS en cada request ni requiere credenciales. Ejemplo reproducible: `GET /api/nasa/smap?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-03-31`; también se pueden omitir coordenadas para usar el punto demo y fechas para pedir todo el periodo disponible.

Parámetros: `lat` y `lon` deben omitirse juntos o coincidir con el punto de muestra; `start`/`end` son fechas inclusivas `YYYY-MM-DD` entre `2025-01-01` y `2025-03-31`. Otro punto o fechas fuera de ese periodo producen error JSON `SMAP_SAMPLE_POINT_ONLY` o `DATE_OUTSIDE_SAMPLE`. Éxito sigue el sobre común `{ ok, meta, sources, data }`: `data.observations[]` contiene `time` (UTC), `smSurfaceM3M3` (humedad de 0–5 cm) y `smRootzoneM3M3` (0–100 cm); `summary` ofrece `mean`, `min`, `max` por variable, y `sampleCount` indica filas incluidas. Las unidades son contenido volumétrico `m³/m³`, no porcentaje de saturación. La extracción contiene 720 observaciones cada 3 horas para todo Q1 2025; el recorte por fechas devuelve menos. Resolución SMAP de 9 km: contexto regional que no representa variación dentro de una parcela. La muestra CSV no incluye QA y este endpoint no alimenta las fórmulas.

### `GET /api/nasa/ndvi`

Serie de vegetación desde ORNL MODISTools (MODIS). Parámetros: punto; `start`, `end` (fechas; default últimos ~2 años); `index=NDVI|EVI`; `product=MOD13Q1|MYD13Q1`; `windowKm=0..10`. Rango máximo: 5 años. Ejemplo: `GET /api/nasa/ndvi?lat=14.5861&lon=-90.8031&index=NDVI&product=MOD13Q1&start=2025-01-01&end=2025-12-31`.

Devuelve `data.series`, `gaps`, `stats` (muestras, última, media, mínimo, máximo, desviación, tendencia/año y bandera de estrés), además de producto y banda. Resolución nominal 250 m y compuesto de 16 días. Esta ruta **no** hace fallback HLS; ORNL puede responder 503 o timeout.

### `GET /api/nasa/hls`

NDVI de NASA HLS (Sentinel-2 armonizado a 30 m), leído en el píxel cercano al punto con reflectancia y máscara Fmask. Requiere `EARTHDATA_TOKEN` del lado servidor. Parámetros: punto, fechas (máximo 366 días) y `limit=1..5` escenas. Ejemplo: `GET /api/nasa/hls?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31&limit=5`.

`data.samples[]`: `date`, `ndvi` (puede ser null), `cloudCoverPct`, `quality` (`clear`, `masked`, `no_data`) y `granuleId`; también producto y resolución. Los días nublados/no válidos no se deben graficar como cero.

### `GET /api/nasa/terrain`

Consulta SRTM y estima elevación y pendiente local a partir de vecinos. Requiere `EARTHDATA_TOKEN`. Ejemplo: `GET /api/nasa/terrain?lat=14.5861&lon=-90.8031`.

`data` contiene `elevationMeters`, `slopeDegrees`, tile, fuente y resolución (~30 m). Es contexto topográfico aproximado; la pendiente sola no es un cálculo de erosión.

### `GET /api/nasa/imagery`

NASA GIBS/Worldview devuelve **una imagen PNG binaria**, no JSON ni valores de NDVI. Úsala como `src` de `<img>` o como respuesta de imagen. Ejemplo: `GET /api/nasa/imagery?lat=14.5861&lon=-90.8031&layer=trueColor&date=2025-01-01&sizeKm=20&width=512&height=512`.

`layer`: `trueColor`, `trueColorViirs`, `ndvi8Day`, `ndvi16Day`, `imerg`. `date` es `YYYY-MM-DD`; `sizeKm=1..200`; `width`/`height=64..2048`. Éxito: `Content-Type: image/png` (o image upstream) con encabezados `X-Field`, `X-Layer`, `X-Date`. Error: JSON `ok:false`. PNG blanco/transparente puede ser una imagen válida sin píxeles útiles para esa capa/fecha; HTTP 200 por sí solo no demuestra cobertura analítica.

### `GET /api/nasa/catalog`

Busca metadatos de granulas en NASA CMR; no lee su contenido científico. Parámetros: punto opcional; `start`, `end` (máximo 366 días); `datasets` lista CSV de IDs; `limit=1..10`. Ejemplo verificado por el equipo: `GET /api/nasa/catalog?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31&datasets=gldas_noah_monthly&limit=5` devolvió 12 granulas GLDAS.

IDs reconocidos incluyen `smap_l3`, `smap_l4`, `imerg_daily`, `imerg_half_hourly`, `ecostress_lst`, `ecostress_et`, `hls_landsat`, `hls_sentinel`, `modis_ndvi`, `viirs_ndvi`, `srtm`, `gldas_noah_monthly`, `gedi_l4a` y `grace`. `data.datasets[]` informa producto, variables, resolución, disponibilidad, total de granulas y las primeras `limit` granulas (`cmrId`, título, intervalo, tamaño y URL). CMR puede hallar una cobertura/granula sin garantizar un píxel válido en la parcela.

### `GET /api/nasa/assets`

Busca archivos CMR y genera rutas same-origin para descargarlos. Parámetros similares a `catalog`; `limit=1..5`. Ejemplo probado: `GET /api/nasa/assets?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31&datasets=smap_l3,hls_sentinel,srtm&limit=3` devolvió activos y una descarga SRTM funcional.

Cada dataset incluye `assets[]` con `filename`, formato, `datasetId`, `granuleId`, URL upstream y `downloadPath`. Para descargar, usa valores concretos de un mismo objeto `assets[]`; no escribas literalmente `{{granuleId}}` si Postman no tiene esa variable definida. SMAP diario puede producir archivos >100 MB; GEDI granulas grandes pueden exceder el límite de descarga.

### `GET /api/nasa/assets/download`

Transmite el activo ya localizado. Parámetros requeridos: `dataset`, `granuleId`, `filename`. Requiere `EARTHDATA_TOKEN`. Límite de archivo: 100 MB. La respuesta de éxito es **binaria** con `Content-Disposition` para guardar el archivo, no un objeto JSON; usa errores JSON para fallos.

Ejemplo fijo que el equipo descargó con HTTP 200: `GET /api/nasa/assets/download?dataset=srtm&granuleId=G2821071341-LPCLOUD&filename=N14W091.SRTMGL1.hgt.zip`.

### `GET /api/nasa` (índice de descubrimiento)

Devuelve el punto demo, convenciones, lista de rutas NASA, IDs de parámetros POWER, datasets y valores de ejemplo. Es documentación dinámica, no un endpoint de datos que el frontend necesite consultar en cada carga.

## Copernicus

### `GET /api/copernicus/sentinel-2`

Sin `index`, busca escenas Sentinel-2 L2A en STAC. Requiere `lat`, `lon`, `start`, `end`, con ventana máxima 90 días; `limit=1..20`; `maxCloud=0..100`. Ejemplo: `GET /api/copernicus/sentinel-2?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-03-31&limit=5&maxCloud=30`. Devuelve `data.collection`, `search` e `items` con metadatos/enlaces de escena; puede devolver lista vacía sin ser error.

Con `index=NDVI`, calcula muestras puntuales por intervalos de 10 días usando Sentinel Hub Statistical API; la ventana acepta hasta 366 días. Ejemplo: `GET /api/copernicus/sentinel-2?lat=14.5861&lon=-90.8031&index=NDVI&start=2025-01-01&end=2025-12-31&maxCloud=30`. Requiere `SENTINELHUB_CLIENT_ID` y `SENTINELHUB_CLIENT_SECRET` en el servidor. Devuelve `data.index`, `resolution`, `aggregation`, `search` y `observations`. La entrada usa bandas de 10 m; es NDVI del píxel cercano, no un promedio del polígono de la finca.

### `POST /api/copernicus/era5`

Solicita al CDS una serie de punto horaria ERA5 y devuelve un `job` asíncrono. Requiere `CDS_API_KEY` de servidor y aceptar términos del proceso. Query: `lat`, `lon`, `start` y `end` en `YYYY-MM-DD`, máximo 366 días; `date` también está soportado para un solo día. **No requiere body**. Ejemplo verificado como solicitud aceptada: `POST /api/copernicus/era5?lat=14.5861&lon=-90.8031&start=2025-01-01&end=2025-12-31`.

La respuesta incluye periodo, variables, formato y `data.job.jobID`/ID (`status` inicialmente puede ser `accepted`). Guarda el ID y consulta `GET /api/copernicus/era5?lat=14.5861&lon=-90.8031&jobId=<ID>` hasta que el job complete. El GET devuelve metadata del job y `result`; al concluir, este contiene `hourly[]`, `daily[]` y `recordCount`. Variables normalizadas: temperatura y punto de rocío °C, precipitación mm y radiación MJ/m². Grilla más cercana de 0.25°, no parcela. No asumas que el job está listo inmediatamente.

`GET /api/copernicus/era5` sin `jobId` devuelve información del proceso y si hay credencial configurada. GET con `jobId` requiere `CDS_API_KEY` para leer resultados.

## AquaCrop

Esta sección reúne el proxy de AquaCrop y el contrato práctico para el frontend. El servicio externo por defecto es `https://aquac-api.onrender.com`; VoidHarvest lo consume del lado servidor mediante `AQUACROP_API_URL`. Configúralo en `.env.local` o en el entorno privado de despliegue, nunca como `NEXT_PUBLIC_AQUACROP_API_URL`. Para la interfaz usa las rutas same-origin de VoidHarvest, no llames directamente al host Render.

Las respuestas exitosas del proxy local se envuelven como `{ "ok": true, "meta": { "generatedAt", "elapsedMs" }, "data": <respuesta AquaCrop> }`; el frontend lee `body.data`. Los errores usan `{ "ok": false, "error": { "code", "message", "hint?" } }`. La respuesta directa del proveedor no contiene esa envoltura.

### Flujo recomendado para presets

1. `GET /api/aquacrop/presets` para mostrar tarjetas, nombres y promedios disponibles.
2. Al seleccionar una tarjeta, `GET /api/aquacrop/presets/{slug}` para obtener definición y resultado guardado.
3. Presentar el resumen o graficar `data.result.seasons` por temporada.

Los resultados de maíz, aguacate y limón ya están precalculados y guardados en Supabase; estos GET los leen y **no vuelven a ejecutar AquaCrop**. Los slugs de la colección vigente son `maiz-monocultivo`, `aguacate-huerto` y `limon-huerto`; usa `GET /presets` como catálogo final. Aguacate y limón son aproximaciones proxy basadas en la respuesta del maíz, no modelos validados de frutales ni rendimientos observados.

### Listado — `GET /api/aquacrop/presets`

Sin parámetros ni body. El proxy consulta `GET https://aquac-api.onrender.com/presets`. La respuesta interna tipada contiene `presets[]`; cada resumen puede incluir `slug`, `name`, `description`, `seasons`, `years`, `updated_at`, `computed`, `computed_at`, `status`, `mean_dry_yield_tonne_ha` y `mean_fresh_yield_tonne_ha`. Fechas y promedios pueden ser `null`, por ejemplo si falta un resultado calculado.

Los campos `mean_dry_yield_tonne_ha` y `mean_fresh_yield_tonne_ha` son rendimientos medios secos y frescos en toneladas por hectárea (`t/ha`). Son promedios del resultado del preset, no una cifra de una temporada concreta.

Ejemplo: `GET http://localhost:3000/api/aquacrop/presets`.

### Detalle — `GET /api/aquacrop/presets/{slug}`

Sin body. Ejemplo: `GET http://localhost:3000/api/aquacrop/presets/maiz-monocultivo`. Devuelve el preset seleccionado con `slug`, `name`, `definition`, `source` (`supabase` o `local`), `years`, `model_version`, `computed_at`, `computed`, promedios seco/fresco y `result` o `null`.

Cuando existe `data.result`, los campos relevantes son:

- `success`: si el modelo reporta éxito.
- `seasons[]`: temporadas con `index`, `crop`, `sim_start_time`, `sim_end_time`, `execution_time_seconds` y `final_stats[]`.
- Cada `final_stats[]` contiene datos clave/valor; entre las claves conocidas están `Dry yield (tonne/ha)`, `Seasonal irrigation (mm)` y `Harvest Date (YYYY/MM/DD)`.
- `summary`: puede incluir `n_seasons`, `mean_dry_yield_tonne_ha`, `mean_fresh_yield_tonne_ha`, `total_seasonal_irrigation_mm` y `carry_water_between_seasons`.

Si `computed=false` o `result=null`, presenta el estado sin resultados: no conviertas ausencia en cero. Para una gráfica temporal recorre `result.seasons`; no asumas 20 temporadas sin comprobar el `years`/`seasons` recibido.

Ejemplos: `/api/aquacrop/presets/maiz-monocultivo`, `/api/aquacrop/presets/aguacate-huerto`, `/api/aquacrop/presets/limon-huerto`.

### Estado/diagnóstico externo — `GET /health`

El servicio externo documenta un diagnóstico que devuelve `status`, `model` y `version`. Sirve para operación, no para inicializar la interfaz; VoidHarvest no lo incluye en el flujo normal de lectura de presets. Ejemplo directo: `GET https://aquac-api.onrender.com/health`.

### Simulación personalizada externa — `POST /simulate/rotation`

Existe un cliente exclusivamente de servidor (`simulateAquacropRotation`) que llama esta ruta y tipa su resultado como `AquacropRotationResult`. El payload está como `unknown` en el código local y no existe un formulario del frontend que lo consuma. No inventes el body: consulta el `/openapi.json` vigente antes de crear una interfaz para simulaciones personalizadas.

### Recálculo administrativo — `POST /presets/{slug}/simulate` y `POST /presets/{slug}/recompute`

Son operaciones de mantenimiento: leen la definición del preset desde Supabase, ejecutan AquaCrop y guardan el resultado actualizado en `rotation_results`. No necesitan body según el contrato documentado y requieren header `X-Admin-Token`. No los llames al abrir una página ni pongas el token en código de navegador, Postman compartido o variables `NEXT_PUBLIC_*`.

El proxy actual `src/app/api/aquacrop/[...path]/route.ts` reenvía método, body y query string, pero no propaga `X-Admin-Token` ni lee una credencial administrativa. Por tanto, esos POST no están listos para ejecutarse a través del proxy local. Si más adelante se habilita el recálculo desde la app, debe hacerse con una ruta de servidor protegida y un secreto privado.

### Qué debe consumir el frontend

Para las tarjetas y gráficas de los resultados ya guardados, bastan `GET /api/aquacrop/presets` y `GET /api/aquacrop/presets/{slug}`. Los `POST` administrativos y la simulación personalizada no forman parte del flujo de carga de la UI.

La guía se verificó contra los handlers y tipos locales (`src/app/api/aquacrop`, `src/types/aquacrop.ts`) y la colección Postman. El OpenAPI externo no estaba accesible durante la revisión; por eso no se inventa el payload de `/simulate/rotation` ni se afirma más detalle que el contrato local para operaciones administrativas. Confirma el OpenAPI desde tu red antes de implementar esos flujos.

## Datos de Guatemala, almacenamiento y reportes

Estas rutas devuelven JSON con forma propia (no la envoltura `meta/sources` NASA).

### CKAN: `GET /api/data/ckan`

`portal` requerido: `senacyt` o `ine`. Sin `q` muestra resultados filtrados de agronomía; con `q` busca paquetes; `all=1` quita el filtro; `rows=1..50`. Ejemplo: `GET /api/data/ckan?portal=senacyt&q=agricultura&rows=5`. Respuesta: `ok`, `portal`, `filtered`, `count`, `data[]` (paquetes con metadatos/recursos). Para previsualizar recurso CKAN, agrega `resource=<resourceId>&limit=1..50`; devuelve `fields`, `total`, `data[]` con registros del datastore. Errores suelen ser `{ok:false,error}`.

### HDX: `GET /api/data/hdx`

`rows=1..50`; por defecto trae datasets de agronomía filtrados para Guatemala; `all=1` busca datasets de Guatemala sin filtro agronómico. Ejemplo: `GET /api/data/hdx?rows=5`. Para previsualizar CSV, se requieren juntos `datasetId` y `resourceId`, con `limit=1..50`: `GET /api/data/hdx?datasetId=<id>&resourceId=<id>&limit=5`. Devuelve nombre/formato, `fields`, `data[]`; preview limita descarga a 512 KB y acepta CSV. Otros formatos responden 415; falta dataset/recurso 400/404.

### IDEG/SEGEPLAN WFS: `GET /api/data/wfs`

`?list=1` lista capas WFS filtradas para agronomía; `?list=1&all=1` lista todas. Ejemplo: `GET /api/data/wfs?list=1`. Para pedir features, usa `layer=<typeName>&maxFeatures=1..25`; ejemplo: `GET /api/data/wfs?layer=fisico_natural:agri_granos_basicos&maxFeatures=5`. Responde `ok`, `layer`, `count`, `data[]` (propiedades GeoJSON de features). No requiere credenciales. El proveedor puede variar o fallar.

### `GET /api/data/stored`

Lee metadatos de ingestas en la instancia de Supabase/Postgres configurada. Sin parámetros. `data` contiene `hdx[]`, `ckan[]`, `layers[]`, `runs[]` y `counts`. Requiere configurar conexión Supabase/DB del servidor; no expone claves en el navegador.

### `GET /api/reports/regions`

Reporte agregado desde tablas/vistas de Supabase y exposición de riesgos espaciales PostGIS. Sin parámetros. `data` incluye `regions[]`, `hazards[]`, `prices[]`, `risk[]` y `generatedAt`. El riesgo espacial es opcional: si no se puede calcular, puede ser `[]` aunque el resto del informe salga bien. Requiere datos almacenados.

### `POST /api/sync/{source}` — operación manual de servidor

Fuentes válidas: `hdx`, `ckan`, `wfs`, `prices`. Escribe/actualiza PostgreSQL/Supabase y genera registros de ingestión; **no** lo llames al renderizar una página. JSON opcional:

```json
{
  "hdxRows": 5,
  "ckanRows": 5,
  "ckanQuery": "agricultura",
  "wfsLayer": "fisico_natural:agri_granos_basicos",
  "wfsMaxFeatures": 5,
  "all": false
}
```

Ejemplo: `POST /api/sync/hdx` con `{ "hdxRows": 5, "all": false }`; CKAN sincroniza SENACYT e INE; WFS permite fijar capa; `prices` carga precios de recursos SENACYT ya identificados. Éxito: `{ok:true,source,results}`. Los endpoints de sync no tienen autenticación de aplicación en el handler actual; son operativos y no deberían exponerse públicamente sin protegerse.

## Estado de SMAP, GLDAS y GEDI

SMAP ya tiene una extracción AppEEARS fija de Jocotenango Q1 2025 servida por `GET /api/nasa/smap` (ver contrato arriba); es una serie descargada, no una integración en vivo. GLDAS y GEDI continúan en CMR como catálogo/archivos: sus rutas no decodifican las variables científicas. El catálogo CMR nunca debe presentarse como una medición.

