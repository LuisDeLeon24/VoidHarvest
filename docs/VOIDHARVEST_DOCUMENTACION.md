# Servicios de datos y fórmulas de VoidHarvest

Este documento cubre únicamente los servicios conectados a VoidHarvest, los endpoints que los consultan y las fórmulas que usan sus datos. El punto de referencia es Jocotenango, Sacatepéquez (`14.5861, -90.8031`); las consultas pueden aceptar otras coordenadas con `lat` y `lon`.

## Servicios conectados

| Servicio | Datos consultados | Uso actual en VoidHarvest | Estado / requisito |
|---|---|---|---|
| **NASA POWER** | Precipitación y temperatura diarias, mensuales y climatológicas; variables meteorológicas | Insumo principal de balance climático, aridez, rachas secas, lluvia intensa y GDD | Integrado en `/api/nasa/power`, `/api/nasa/field-profile` y `/api/formulas`. Resolución regional aprox. 0.5° × 0.625°. |
| **MODIS mediante ORNL MODISTools** | NDVI/EVI cada 16 días; MOD13Q1/MYD13Q1, resolución nominal 250 m | Serie temporal, estadísticas y tendencia de verdor | `/api/nasa/ndvi` consulta MODIS directamente. ORNL ha devuelto HTTP 503 o timeout. `/api/formulas` espera hasta 12 s y después intenta el respaldo HLS. No requiere token Earthdata. |
| **ISRIC SoilGrids 2.0** | Arena, limo, arcilla, carbono orgánico, pH y densidad aparente en capas de suelo | Estimaciones de textura, PAWC, grupo hidrológico y stock SOC | Integrado en `/api/nasa/soil`, `/api/nasa/field-profile` y fórmulas 6–7. Resolución aprox. 250 m; es una predicción cartográfica, no una muestra del campo. Puede tener timeouts. |
| **NASA HLS Sentinel-2 (HLSS30)** | Reflectancia de superficie de bandas NIR/rojo y máscara de calidad | NDVI puntual a 30 m, respaldo para la fórmula 8 si MODIS falla | Integrado en `/api/nasa/hls` y `/api/nasa/field-profile`; fórmula 8 también lo intenta tras fallo de MODIS. Requiere `EARTHDATA_TOKEN`. Nubes/máscaras pueden dejar pocas observaciones válidas. |
| **NASA SRTM** | Elevación; pendiente local aproximada derivada de píxeles vecinos | Contexto topográfico para el perfil de campo y posible trabajo futuro de erosión | Integrado en `/api/nasa/terrain` y `/api/nasa/field-profile`. Requiere `EARTHDATA_TOKEN`. La pendiente por sí sola no permite calcular RUSLE. |
| **NASA CMR (Common Metadata Repository)** | Metadatos y disponibilidad de granules/archivos por lugar y fecha | Descubrir qué productos NASA existen sobre el campo y localizar sus archivos | Integrado en `/api/nasa/catalog` y `/api/nasa/assets`. La búsqueda de metadatos es pública. Encontrar un archivo no significa que sus variables ya estén procesadas. |
| **GLDAS Noah V2.1 mensual** | Humedad del suelo por capas, precipitación, evapotranspiración y temperatura; rejilla de 0.25° (~25 km) | Contexto regional de humedad y balance hídrico alrededor de Jocotenango | Registrado en el catálogo NASA CMR como `gldas_noah_monthly`; se pueden buscar sus granulos desde `/api/nasa/catalog` y activos desde `/api/nasa/assets`. La API actual lista metadatos/archivos, todavía no decodifica valores NetCDF. Requiere Earthdata para descarga. |
| **GEDI L4A V2.1** | Densidad de biomasa sobre el suelo (AGBD), incertidumbre y bandera de calidad en huellas lidar | Contexto de biomasa de vegetación leñosa cercana; datos dispersos y no un mapa de cultivo | Registrado en NASA CMR como `gedi_l4a`; `/api/nasa/catalog` usa búsqueda puntual para reducir granulos candidatos. Aún falta subsetting HDF5 a nivel de huella y filtro `l4_quality_flag`; encontrar un granulo no garantiza una observación exacta dentro de la parcela. Requiere Earthdata. |
| **NASA Earthdata Cloud** | Archivos protegidos listados por CMR | Descargar archivos científicos originales; HLS obtiene sus activos para muestreo puntual | Proxy `/api/nasa/assets/download`; HLS y SRTM también requieren token. `EARTHDATA_TOKEN` debe estar solo en el servidor. El proxy descarga archivos, pero no decodifica de forma general NetCDF/HDF5. |
| **NASA GIBS / Worldview** | Imagen PNG de una capa geográfica | Inspección visual, no valores por píxel ni estadísticas | Integrado en `/api/nasa/imagery`. Una respuesta HTTP 200 puede ser PNG transparente si no hay píxeles para esa capa/fecha. `ndvi8Day` es near-real-time; para fechas históricas se requiere una capa con cobertura histórica. |
| **Copernicus Data Space STAC / Sentinel Hub — Sentinel-2 L2A** | Escenas y metadatos; NDVI calculado con B08 y B04, máscara de nubes/sombras y agregados por intervalos de 10 días | Buscar escenas y consultar NDVI en el píxel cercano al punto de Jocotenango | `/api/copernicus/sentinel-2` busca escenas públicamente; `index=NDVI` calcula estadísticas con bandas de entrada de 10 m. Esta operación requiere `SENTINELHUB_CLIENT_ID` y `SENTINELHUB_CLIENT_SECRET` del OAuth client. No es un mapa de parcela. Rango NDVI: hasta 366 días. |
| **Copernicus Climate Data Store — ERA5 hourly time-series** | Temperatura, punto de rocío, precipitación y radiación solar cada hora, devueltos como serie CSV y normalizados a JSON | Contexto climático histórico para el punto; ofrece resúmenes diarios | `/api/copernicus/era5` envía un job asíncrono de hasta 366 días y, al completarse, consulta/descarga el CSV y devuelve valores horarios y diarios. Requiere `CDS_API_KEY` y aceptar términos del dataset de series temporales. Se usa el punto de grilla más cercano (0.25°), no datos a escala de parcela. |

**Credenciales:** `EARTHDATA_TOKEN` sirve para endpoints NASA protegidos; `CDS_API_KEY` sirve para trabajos ERA5; `SENTINELHUB_CLIENT_ID` y `SENTINELHUB_CLIENT_SECRET` habilitan el cálculo Sentinel-2 vía Statistical API. Búsqueda STAC Sentinel-2 no requiere credenciales. `NASA_API_KEY` no se usa en las rutas actuales. No se deben enviar secretos en Postman ni usar variables `NEXT_PUBLIC_*`.

## Endpoints relacionados con los servicios

Las respuestas JSON exitosas tienen normalmente `ok`, `meta`, `sources` y `data`. Los errores tienen `ok: false` y `error`. `/api/nasa/imagery` devuelve bytes PNG cuando tiene éxito.

| Método y ruta | Servicio y resultado |
|---|---|
| `GET /api/nasa/power?lat&lon&resolution=climatology\|monthly\|daily` | NASA POWER: clima climatológico, serie mensual o diaria y resúmenes derivados. |
| `GET /api/nasa/ndvi?lat&lon&index=NDVI\|EVI&product=MOD13Q1\|MYD13Q1&start&end` | ORNL MODISTools: serie directa MODIS con estadísticas/tendencia. Si ORNL está indisponible puede responder 503/timeout; esta ruta no cambia a HLS. |
| `GET /api/nasa/soil?lat&lon` | SoilGrids: perfil de suelo y propiedades derivadas. |
| `GET /api/nasa/hls?lat&lon&start&end&limit` | NASA HLS: NDVI puntual y calidad de escenas. Requiere Earthdata. |
| `GET /api/nasa/terrain?lat&lon` | NASA SRTM: elevación y pendiente aproximada. Requiere Earthdata. |
| `GET /api/nasa/field-profile?lat&lon` | Agrega POWER, SoilGrids, MODIS, HLS, terreno y búsqueda de disponibilidad CMR; conserva errores por capa. |
| `GET /api/nasa/catalog?lat&lon&start&end&datasets&limit` | NASA CMR: metadatos de granules disponibles. No descarga datos científicos. |
| `GET /api/nasa/assets?lat&lon&start&end&datasets&limit` | NASA CMR: búsqueda de archivos y rutas de descarga same-origin. |
| `GET /api/nasa/assets/download?dataset&granuleId&filename` | NASA Earthdata: transmite un archivo previamente localizado. Requiere token y un `granuleId` real. |
| `GET /api/nasa/catalog?...&datasets=gldas_noah_monthly` | GLDAS Noah mensual: lista granulos disponibles. La ruta aún no extrae variables del NetCDF. |
| `GET /api/nasa/catalog?...&datasets=gedi_l4a` | GEDI L4A: busca granulos de biomasa cuya cobertura interseca el punto; aún no extrae huellas HDF5 individuales. |
| `GET /api/nasa/imagery?lat&lon&layer&date&sizeKm&width&height` | NASA GIBS/Worldview: snapshot de imagen PNG. No es una respuesta analítica de píxeles. |
| `GET /api/copernicus/sentinel-2?lat&lon&start&end&limit&maxCloud` | Copernicus STAC: escenas Sentinel-2 L2A cercanas al punto; consulta hasta 90 días. |
| `GET /api/copernicus/sentinel-2?lat&lon&index=NDVI&start&end&maxCloud` | Sentinel Hub: NDVI con B08/B04 y filtro de nubes/sombras, agregado por 10 días; requiere OAuth client y acepta hasta 366 días. |
| `GET /api/copernicus/era5` | CDS ERA5: metadatos del proceso; con `jobId`, estado del job y, cuando termina, resultados horarios/diarios. |
| `POST /api/copernicus/era5?lat&lon&start&end` | CDS ERA5: solicita serie horaria CSV de un punto; responde con job asíncrono. También acepta `date` para una sola jornada. |
| `GET /api/formulas?lat&lon&start&end` | Consulta POWER, SoilGrids y vegetación MODIS/HLS para las fórmulas 1–8. Ventana máxima 366 días. |

## Fórmulas y datos utilizados

### 1. Balance climático de agua

`D_clim = Σ(P_d − ET0_d)` (mm). Usa precipitación de POWER y ET0 diaria estimada con Hargreaves–Samani a partir de temperaturas, latitud y radiación extraterrestre. Un valor más negativo indica mayor presión climática. No es agua almacenada en el suelo ni riego requerido. ET0 no equivale a ET del cultivo (`ETc = Kc × ET0`).

### 2. Índice de aridez

`AI = ΣP / ΣET0` (adimensional). Resume precipitación con relación a evapotranspiración de referencia. Menor valor sugiere más aridez climática; no decide por sí solo la aptitud de un cultivo.

### 3. Racha seca máxima

`CDD_max = máxima secuencia consecutiva con P_d < 1 mm/día`. Usa POWER. El umbral actual es fijo en 1 mm/día. Un valor faltante rompe la racha; no se asume que fue un día seco.

### 4. Días de lluvia intensa

`R_heavy = conteo(P_d ≥ 25 mm/día)`. Usa POWER y el umbral implementado de 25 mm/día. No es erosión observada.

### 5. Grados-día de crecimiento (GDD)

`GDD = Σ max(0, (Tmax* + Tmin*)/2 − 10 °C)`, con temperaturas limitadas a base 10 °C y techo 30 °C. Usa temperaturas diarias POWER. Los umbrales son genéricos y se deben adaptar a especie y variedad.

### 6. Capacidad de agua disponible (PAWC)

Estimación SoilGrids basada en textura, expresada en `mm/m`. La textura se aproxima a una clase USDA y se asigna una capacidad tabular. No es una medición de campo ni cambia con el tiempo.

### 7. Stock de carbono orgánico (SOC), 0–30 cm

`SOC_0–30 = Σ[0.1 × espesor_cm × densidad_kg/dm³ × SOC_g/kg]` (`t/ha`). Usa carbono orgánico y densidad aparente de capas SoilGrids 0–5, 5–15 y 15–30 cm. Es una derivación del mapa predictivo y requiere validación local.

### 8. Anomalía y tendencia NDVI

`ΔNDVI = NDVI_último − media(NDVI de la ventana)`; la tendencia es la pendiente lineal por año. MODIS es la fuente preferida (250 m); si ORNL falla, el endpoint intenta NASA HLS Sentinel-2 (30 m) si hay token Earthdata. El fallback busca hasta 12 escenas y enmascara observaciones de mala calidad.

Se necesitan al menos dos muestras para calcular anomalía. Con dos muestras se calcula una pendiente entre los extremos, pero `status` es `partial` porque es muy sensible a esas observaciones; con tres o más se usa la pendiente de mínimos cuadrados. Con una muestra, el estado indica que faltan observaciones. La anomalía compara con la ventana consultada, no con una climatología estacional multianual. NDVI mide verdor, no rendimiento ni la causa del estrés.

### 9. Erosión hídrica (RUSLE)

`A = R × K × LS × C × P`. Requiere erosividad de lluvia, erodabilidad del suelo, longitud/inclinación de ladera, cobertura y prácticas de conservación. No se calcula hasta conseguir factores locales defendibles. SRTM aporta elevación/pendiente, pero no basta para producir `A`.

### 10. Índice de resiliencia de rotación (RSI)

`RSI_r = Σ(w_k × x̃_rk) / Σw_k`. El POST compara los escenarios que envía el usuario: `waterBalanceMm`, `drySpellDays`, `pawcMmPerM`, `socTPerHa`, `ndviTrendPerYear` y `erosionRisk`. Normaliza cada indicador entre las alternativas. Favorece balance hídrico, PAWC, SOC y tendencia NDVI altos; favorece rachas secas y riesgo erosivo bajos. Pesos: agua 35%, suelo 25%, vegetación 20%, erosión 20%. Si falta una dimensión, renormaliza los pesos disponibles y devuelve completitud.

RSI es exploratorio: el API no inventa escenarios ni obtiene métricas por rotación. Faltan datos locales y validación agronómica de entradas, dirección y pesos.

## Interpretación de disponibilidad y fallos observados

- `layerErrors` reporta qué servicio falló en esa solicitud. Un servicio puede fallar sin invalidar los resultados de las otras capas.
- **ORNL 503/timeout:** es un error upstream de MODISTools. La ruta `/api/nasa/ndvi` sigue siendo MODIS directa. En `/api/formulas`, HLS puede servir de respaldo, pero el NDVI puede quedar `partial` si pocas escenas pasan la máscara.
- **SoilGrids timeout:** cuando no responde, fórmulas 6–7 quedan `unavailable`. Una consulta anterior exitosa no garantiza que una solicitud nueva al servidor remoto también lo sea.
- **GIBS 200 con PNG vacío/transparente:** confirma que se devolvió una imagen, no que existan datos para la combinación solicitada de capa, fecha y área.
- **Descarga inválida:** `granuleId` debe ser un concepto CMR real obtenido en `/api/nasa/assets`; los marcadores sin resolver de Postman no sirven.
- `/api/formulas` mantiene cachés en memoria para datos exitosos de suelo (30 días) y HLS (12 horas), limitadas por cantidad de ubicaciones/periodos. La memoria puede vaciarse al reiniciar o cambiar de instancia; no es una caché persistente compartida. Las respuestas recientes mostraron que los timeouts upstream todavía ocurren y que hay que interpretar los estados y `dataCoverage` de cada llamada.

## Referencias de los servicios y métodos

- [NASA POWER](https://power.larc.nasa.gov/)
- [ORNL MODIS REST Web Service](https://modis.ornl.gov/data/modis_webservice.html)
- [ISRIC SoilGrids](https://docs.isric.org/globaldata/soilgrids/)
- [NASA HLS](https://hls.gsfc.nasa.gov/)
- [NASA SRTM](https://www.earthdata.nasa.gov/data/instruments/srtm)
- [NASA CMR](https://cmr.earthdata.nasa.gov/search/)
- [FAO-56](https://www.fao.org/4/X0490E/x0490e00.htm): ET0 y requerimientos hídricos.
- [USDA NRCS RUSLE2 Handbook](https://www.nrcs.usda.gov/sites/default/files/2022-10/RUSLE2%20Handbook_0.pdf)
- [Copernicus Data Space STAC](https://documentation.dataspace.copernicus.eu/APIs/STAC.html)
- [Copernicus CDS API](https://cds.climate.copernicus.eu/how-to-api)
