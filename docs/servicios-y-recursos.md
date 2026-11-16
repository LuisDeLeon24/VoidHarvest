# Recursos y servicios de datos de VoidHarvest

Inventario de proveedores que el código consulta o registra actualmente, y de lo que aportan a la aplicación. Punto de demostración: Jocotenango, Sacatepéquez (`14.5861, -90.8031`). Una consulta remota puede variar por disponibilidad del proveedor, fechas, cobertura y credenciales.

## Integrados en cálculos y perfiles

| Recurso | Uso en VoidHarvest | Resolución / alcance | Rutas relacionadas | Requisitos y límites |
|---|---|---|---|---|
| NASA POWER AG | Lluvia, temperatura, radiación, humedad, climatología, series diarias/mensuales; ET0 Hargreaves derivada | Grilla global agroclimatológica; escala regional | `/api/nasa/power`, `/api/nasa/field-profile`, `/api/formulas` | Sin secreto. Fórmulas 1–5 usan variables POWER. No equivale a estación dentro de la finca. |
| ORNL MODISTools / MODIS | NDVI/EVI de productos MOD13Q1/MYD13Q1 para series de verdor | 250 m, compuesto de 16 días | `/api/nasa/ndvi`, `/api/nasa/field-profile`, fórmula 8 | Sin token Earthdata. Puede devolver 503/timeout. La fórmula 8 intenta HLS como respaldo; `/api/nasa/ndvi` no hace fallback. |
| ISRIC SoilGrids 2.0 | Arcilla/arena/limo, carbono, pH, densidad aparente por capas; estimaciones PAWC, grupo hidrológico y SOC | ~250 m; predicción global | `/api/nasa/soil`, `/api/nasa/field-profile`, fórmulas 6–7 | No es NASA ni una muestra de campo; derivaciones deben presentarse como estimaciones. |
| NASA HLS, producto HLSS30 | Reflectancia y Fmask para calcular NDVI en el píxel del punto | 30 m | `/api/nasa/hls`, perfil de campo y respaldo de fórmula 8 | `EARTHDATA_TOKEN`; escenas con nubes o filtros pueden dar pocos valores. HLS armoniza datos Landsat/Sentinel-2; no es Sentinel-2 puro a 10 m. |
| NASA SRTM | Elevación y pendiente aproximada con vecinos | ~30 m | `/api/nasa/terrain`, perfil de campo; descarga fuente en `/api/nasa/assets/download` | `EARTHDATA_TOKEN`. Descargar un ZIP de HGT no equivale a extraerlo en el frontend. No se calcula RUSLE. |
| Copernicus Sentinel-2 L2A, STAC | Búsqueda pública de escenas/metadatos y enlaces de activos | Bandas 10–20 m | `/api/copernicus/sentinel-2` sin `index` | Sin OAuth para búsqueda STAC. Búsqueda máxima 90 días; resultados pueden ser vacíos por cobertura/nubes. |
| Copernicus Sentinel Hub Statistical API | NDVI con B08/B04, nubes/sombras enmascaradas y agregación de 10 días | Bandas de entrada de 10 m; punto cercano | `/api/copernicus/sentinel-2?index=NDVI` | Requiere `SENTINELHUB_CLIENT_ID` + `SENTINELHUB_CLIENT_SECRET` del servidor; máximo 366 días. No produce mapa zonal de parcela. |
| Copernicus CDS ERA5 | Temperatura, punto de rocío, precipitación, radiación; normalización de CSV en series horarias/diarias | Reanálisis global; punto de grilla cercano a 0.25° | `POST/GET /api/copernicus/era5` | `CDS_API_KEY` de servidor y términos aceptados. Solicitud asíncrona; POST entrega jobId y GET lo consulta. No es medición local. |
| NASA GIBS / Worldview Snapshots | Imagen PNG para vista visual (color verdadero, NDVI, lluvia IMERG) | Variable según capa (~250 m–1 km indicado por el índice) | `/api/nasa/imagery` | Sin secreto. Es imagen, no raster analítico retornado como JSON; PNG blanco/transparente puede no tener píxeles válidos. |

## Catálogo y archivos científicos (no significa que sus variables ya se usen)

| Recurso | Uso actual | Ruta | Qué falta para usar valores |
|---|---|---|---|
| NASA CMR | Busca disponibilidad y metadatos de granulas por punto/tiempo para SMAP, GPM/IMERG, HLS, ECOSTRESS, SRTM, GLDAS, GEDI y otros datasets registrados | `/api/nasa/catalog`, `/api/nasa/assets` | CMR no decodifica el archivo. La ruta `/api/nasa/assets/download` transmite un archivo protegido de hasta 100 MB; hace falta procesamiento específico para convertir NetCDF/HDF5 a datos de aplicación. |
| NASA Earthdata Cloud | Autenticación/descarga de archivos NASA; usado por HLS/SRTM y proxy de descarga | `/api/nasa/hls`, `/api/nasa/terrain`, `/api/nasa/assets/download` | `EARTHDATA_TOKEN` solo en server env. El endpoint de descarga no convierte de manera general HDF5/NetCDF. |
| NASA SMAP L4 (`SPL4SMGP.008`) vía AppEEARS | Humedad superficial (0–5 cm) y de zona radicular (0–100 cm), serie fija Q1 2025 para Jocotenango | Grilla 9 km, 3 horas; muestra de un punto | `/api/nasa/smap` | CSV AppEEARS incluido en el repo; 720 observaciones; unidades `m³/m³`; no contiene QA. Es regional, no parcelario ni en vivo; no alimenta fórmulas. |
| GLDAS Noah mensual V2.1 (`GLDAS_NOAH025_M`) | CMR encontró 12 granulas mensuales durante 2025 en la prueba compartida | `/api/nasa/catalog?datasets=gldas_noah_monthly`, `/api/nasa/assets` | La salida de catálogo solo lista `.nc4` y variables anunciadas; no decodifica humedad por profundidad, ET, lluvia o temperatura. Grilla ~0.25° (~25 km), contexto regional. |
| GEDI L4A V2.1 | Búsqueda CMR por punto encontró una granula candidata en la ventana 2019–2020 | `/api/nasa/catalog?datasets=gedi_l4a` | Aún no filtra huellas/shot ni calidad ni extrae AGBD HDF5. Un granule que intersecta el punto no demuestra una huella dentro de la finca. Una prueba reportó archivo de 162 MB, sobre el límite de descarga actual. GEDI L4A aporta densidad de biomasa sobre el suelo, no directamente un mapa de altura del dosel. |

## Servicio AquaCrop

La API `aquac-api.onrender.com` ejecuta el modelo AquaCrop-OSPy y entrega resultados de presets. Los resultados actuales de 20 temporadas se leen desde Supabase; los `GET` de presets consultan resultados existentes y no vuelven a ejecutar el modelo. El archivo de Postman del equipo usa los slugs `maiz-monocultivo`, `aguacate-huerto`, `limon-huerto`.

Maíz tiene una simulación basada en definición del cultivo y clima/suelo incluidos en el servicio. Aguacate y limón son aproximaciones proxy de la respuesta de maíz, no modelos validados de frutales ni rendimientos observados. `POST` administrativo vuelve a ejecutar AquaCrop y guarda resultados en `rotation_results`; no se llama al cargar el frontend. Configuración `AQUACROP_API_URL` solo backend; `X-Admin-Token` no se debe incluir en el bundle del navegador.

## Datos agrícolas guatemaltecos y almacenamiento

| Recurso | Uso actual | Endpoints / almacenamiento | Nota |
|---|---|---|---|
| Humanitarian Data Exchange (HDX), API CKAN | Buscar datasets de Guatemala y vista previa de CSV | `/api/data/hdx`; tablas `hdx_datasets` | No implica que todos los datasets sean series agrícolas de la parcela. La selección por agronomía es filtro de metadata. |
| SENACYT, portal CKAN | Paquetes y recursos agrícolas/económicos; listado y búsqueda/preview de recursos | `/api/data/ckan?portal=senacyt`; `ckan_packages`, `ckan_resources`; `agri_prices` | El dataset concreto y su periodicidad dependen del recurso. Sin prometer precios actuales hasta confirmar observado_at y mercado. |
| INE Guatemala, portal CKAN | Paquetes censales/estadísticos relevantes a agricultura | `/api/data/ckan?portal=ine`; `ckan_packages` | Metadatos del catálogo; no todas las tablas tienen series submunicipales. |
| IDEG / SEGEPLAN GeoServer WFS | Capas espaciales nacionales: uso de suelo, granos básicos, suelos/capacidad, agricultura y capas afines | `/api/data/wfs`; guardado en `spatial_features` (PostGIS) | WFS lista capas/features. El filtro agronómico no convierte una capa municipal en datos de finca. El portal puede cambiar. |
| Supabase Postgres/PostGIS de VoidHarvest | Persistencia de metadata descargada, features WFS, precios e historial de ingestas | `/api/data/stored`, `/api/reports/regions`, `/api/sync/*` | Consultas de servidor. Public read policies/config pueden aplicar a ciertos datos; no exponer service role. Las rutas sync escriben en tablas. |
| Supabase de la API AquaCrop | Guarda definiciones/resultados de presets (incluida `rotation_results`) | Lecturas a través de API AquaCrop `/presets*`; recálculo administrativo | Separado conceptualmente del almacenamiento de ETL de VoidHarvest. Los detalles de conexión no van al navegador. |

## Credenciales del servidor

| Variable | Proveedor / uso |
|---|---|
| `EARTHDATA_TOKEN` | NASA Earthdata: activos protegidos, HLS, SRTM. No compartir ni usar como `NEXT_PUBLIC_*`. |
| `CDS_API_KEY` | Copernicus CDS ERA5, server only. |
| `SENTINELHUB_CLIENT_ID`, `SENTINELHUB_CLIENT_SECRET` | OAuth de Sentinel Hub para cálculo NDVI Sentinel-2. Búsqueda STAC pública no los requiere. |
| `AQUACROP_API_URL` | URL base para llamadas server-side a AquaCrop. |
| Conexión Supabase/Postgres | Variables documentadas en `.env.example`; nunca usar clave de servicio en frontend. |
| `NASA_API_KEY` | No se usa en las rutas actuales. |

