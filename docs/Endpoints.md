# Endpoints de datos globales

Las rutas de esta página son globales o satelitales y permanecen separadas de
`/api/data/*` y `/api/reports/*`, que sirven los datos locales/regionales usados
por el frontend operativo. Las respuestas exitosas siguen el envelope
`{ ok, meta, sources, data }`; los errores devuelven `{ ok: false, error }`.

## `GET /api/agronomy/gaez`

Muestrea los GeoTIFF públicos oficiales FAO/IIASA GAEZ v5 para un punto WGS84.
Lee `RES05-SIX` (índice de aptitud), `RES05-YXX` (rendimiento alcanzable) y
`RES02-WDE` (déficit hídrico del ciclo).

### Parámetros

| Parámetro | Requerido | Valores / significado |
|---|---:|---|
| `lat` | Sí | Latitud decimal, −90 a 90. |
| `lon` | Sí | Longitud decimal, −180 a 180. |
| `crops` | No | Códigos separados por coma, máximo 6. Predeterminado `MAIZ,BEAN,COFF,SUGC`. Admitidos `MAIZ`, `BEAN`, `COFF`, `SUGC`, `CASV`, `BANA`. |
| `waterManagement` | No | `LRLM`, `HRLM`, `LILM` o `HILM`; predeterminado `LRLM`. Selecciona secano/riego e insumos bajos/altos. |
| `actualYieldKgHa` | No | Rendimiento real no negativo ingresado por quien consulta. Requiere un solo cultivo y base de unidad/producto comparable con GAEZ; activa `ybi = actual / attainable`. No se consulta ninguna tabla local. |

La versión implementada está fija al baseline histórico `HP0120` (2001–2020),
AgERA5, escenario `HIST`. Las capas de escenarios climáticos futuros no se
incluyen en esta primera ruta.

### Ejemplo

```http
GET /api/agronomy/gaez?lat=14.5744&lon=-90.7411&crops=MAIZ&waterManagement=LRLM&actualYieldKgHa=3200
```

### Respuesta exitosa

```json
{
  "ok": true,
  "meta": {
    "generatedAt": "2026-11-15T12:00:00.000Z",
    "elapsedMs": 1200,
    "field": { "lat": 14.5744, "lon": -90.7411, "resolvedFrom": "query" }
  },
  "sources": [
    { "id": "fao-gaez-v5-res05", "name": "FAO / IIASA GAEZ v5 — Suitability and Attainable Yield", "url": "https://data.apps.fao.org/gaez/" },
    { "id": "fao-gaez-v5-res02", "name": "FAO / IIASA GAEZ v5 — Agro-climatic water deficit", "url": "https://data.apps.fao.org/gaez/" }
  ],
  "data": {
    "version": "5",
    "period": "HP0120",
    "climate": "AGERA5",
    "scenario": "HIST",
    "waterManagement": "LRLM",
    "resolution": "30 arc-seconds (~1 km)",
    "units": {
      "suitabilityIndex": "GAEZ published index",
      "attainableYield": "kg/ha (crop-specific GAEZ basis)",
      "cropWaterDeficit": "mm/crop cycle",
      "ybi": "actual yield / GAEZ attainable yield"
    },
    "actualYieldKgHa": 3200,
    "crops": [
      {
        "crop": { "code": "MAIZ", "name": "Maize" },
        "suitabilityIndex": 74.2,
        "attainableYieldKgHa": 4100,
        "cropWaterDeficitMm": 86,
        "ybi": 0.7805,
        "quality": "available"
      }
    ]
  }
}
```

Raster values above are illustrative. `suitabilityIndex` is returned on the
published GAEZ scale; the endpoint does not invent class thresholds. A point
outside valid raster coverage or a fill pixel is represented as `null`.
`ybi` is null unless actual yield is provided and the attainable yield is
positive. It is a comparison ratio, not a calibrated crop forecast.

## `GET /api/nasa/ecostress`

Existing isolated ECOSTRESS V003 endpoint, documented here for the validation
panel. It samples the point time series from NASA CMR-listed COGs and requires
`EARTHDATA_TOKEN` on the server.

### Parámetros

| Parámetro | Requerido | Significado |
|---|---:|---|
| `product` | No | `lst` or `et`; default `lst`. |
| `lat`, `lon` | No | Decimal point; if omitted, uses the NASA demo point. |
| `start`, `end` | No | `YYYY-MM-DD`; default recent window. |
| `limit` | No | Granules to sample, 1–10. |
| `rwsi` | No | `1` on `product=et` adds ET0 and `clamp(1 − ET / ET0, 0, 1)`. |

### Ejemplos

```http
GET /api/nasa/ecostress?product=lst&lat=14.5744&lon=-90.7411&start=2024-01-01&end=2024-12-31
GET /api/nasa/ecostress?product=et&lat=14.5744&lon=-90.7411&start=2024-01-01&end=2024-12-31&rwsi=1
```

Missing `EARTHDATA_TOKEN` returns HTTP 503 with `EARTHDATA_AUTH_REQUIRED`.
ECOSTRESS is targeted, so an empty set of samples is a valid outcome.

## Errores GAEZ

Invalid coordinates/crop/management options return HTTP 400. Raster access,
unsupported CRS, and provider read failures return HTTP 502. Typical codes are
`INVALID_LAT`, `INVALID_LON`, `INVALID_CROPS`, `INVALID_WATER_MANAGEMENT`,
`GAEZ_UNSUPPORTED_CRS`, and `GAEZ_RASTER_UNAVAILABLE`.
