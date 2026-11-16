# Línea base de suelo: medición de campo

## Registro primario del proyecto

La campaña `nasa-space-apps-jocotenango-2026-11-14` guarda en Supabase las
mediciones recibidas para el proyecto NASA Space Apps. La tabla
`field_quadrant_measurements` contiene los valores numéricos observados por
cuadrante. `field_campaigns.report` conserva el método, las comparaciones,
afirmaciones y nivel de respaldo, límites, rotaciones propuestas, reacciones
cualitativas de pH, contexto NASA POWER y resumen de la fuente.

La vista `/campo` obtiene los registros a través de `GET /api/field-measurements`.
El endpoint es de solo lectura. El seed se ejecuta localmente desde TypeScript:

```bash
npm run seed:field-baseline
```

El seed requiere `DATABASE_URL` en `.env.local` y usa `UPSERT` por ID de campaña
y código de cuadrante, por lo que se puede volver a ejecutar sin duplicar filas.

## Identificación y método

- Proyecto: NASA Space Apps.
- Sitio reportado: finca en Jocotenango, departamento de Sacatepéquez.
- Fecha: 14 de noviembre de 2026.
- Equipos: ESP32, dos sensores resistivos de humedad por cuadrante, sonda
  DS18B20 y tubo de PVC de 4.9 cm de diámetro.
- Sensores instalados entre 20 y 50 cm. Un punto por cuadrante y un día.
- Los sensores de humedad se calibraron localmente con aire = 0 % y agua = 100 %.
  Es un índice relativo de esa calibración, no humedad volumétrica ni gravimétrica.
- El tubo se insertó según la raíz de cada punto. El tiempo se cronometró a mano.
- La temperatura varió entre 18 y 21.5 °C durante las lecturas.
- El suelo se observó visualmente parecido; no se midió textura. La guayaba junto
  al aguacate no fue medida.

## Mediciones normalizadas

| Cuadrante | Cultivo | Profundidad de tierra | Sensor 1 | Sensor 2 | Promedio relativo | Temperatura | Infiltración | Tubo clavado |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| C1 | Milpa | 20 cm | 50 % | 47 % | 48.5 % | 20 °C | 16 s | 18.5 cm |
| C2 | Aguacate (guayaba vecina no medida) | 40 cm | 34 % | 38 % | 36 % | 20 °C | 19 s | 27 cm |
| C3 | Limón | 18 cm | 29 % | 31 % | 30 % | 20.25 °C | 18 s | 24 cm |

Los promedios se conservan como fueron reportados. Las diferencias entre
sensores fueron de 2 a 4 puntos. Las diferencias relativas de humedad de C1
frente a C2 y C3 fueron 12.5 y 18.5 puntos; la diferencia C2–C3 fue 6 puntos.
Las pruebas de infiltración de 16–19 s son puntuales y el cronometraje tiene
un error manual estimado de 2–3 s. La variación de temperatura durante las
lecturas (3.5 °C) fue mayor que la diferencia máxima entre cuadrantes (0.25 °C).

## Afirmaciones, alcance y rotaciones

El informe respalda moderadamente que la lectura relativa de humedad de la
milpa fue mayor en esta medición. La lectura C2 frente a C3 es débil a moderada.
Se observó drenaje rápido en las tres pruebas y suelo somero en los puntos
muestreados. No se afirma causalidad por cultivo, una rotación ganadora,
rendimientos, perfil vertical de humedad, conductividad, textura o nutrientes.

Las cuatro alternativas registradas son hipótesis para validar: milpa asociada
con frijol y ayote seguida de cobertura; maíz–ayote–abono verde; cultivos anuales
en callejones entre árboles; y manejo actual como control. La guayaba no se
midió y el historial de cultivos no está disponible. El puntaje propuesto es de
1 a 5, con los mismos criterios para todas las opciones: humedad, cobertura,
nitrógeno, erosión e ingreso. La validación sugerida contempla NDVI (Landsat),
lluvia (GPM), humedad de zona radicular (SMAP) y suelo (SoilGrids).

## pH cualitativo

La prueba con bicarbonato y vinagre es cualitativa, no una medición instrumental.
Se guardan tanto las reacciones como las interpretaciones originales:

- C1: bicarbonato sin reacción; pequeña espuma en bordes con vinagre. El
  documento alterna entre “ligeramente ácido a neutro (6.5–7.0)” y “neutro”.
- C2: burbujeo claro con bicarbonato; sin reacción con vinagre. El documento
  lo interpreta como ligeramente ácido, por debajo de 6.0.
- C3: bicarbonato sin reacción; espuma superficial con vinagre. El documento
  alterna entre “neutro (~7.0)” y “neutro a ligeramente alcalino”.

Estas diferencias entre secciones quedan preservadas y no se convierten en un
valor pH numérico. Requieren un análisis de laboratorio para una conclusión
cuantitativa.

## Contexto NASA POWER

El registro conserva el punto de malla `14.5861, -90.8031`, MERRA-2 diario,
del 1 al 12 de noviembre de 2026: 36.1 mm de lluvia acumulada, 3.0 mm/día de
promedio, 23.1 mm en los últimos siete días con dato, temperatura media del aire
de 20.6 °C (20.3–21.2 °C), humedad superficial 0.75–0.77 y humedad de zona
radicular 0.73–0.75 en escala 0–1. Los días 13 y 14 no estaban disponibles por
latencia de la fuente. Es contexto regional de reanálisis, no medición de la
finca, no se equipara con el porcentaje relativo del ESP32 y no diferencia
cuadrantes.

## Esquema y contrato

- `field_campaigns`: encabezado de campaña y documento de resultados en JSONB.
- `field_quadrant_measurements`: valores por cuadrante, con unidades en el
  nombre de columna y restricciones para porcentajes y magnitudes positivas.
- RLS habilitado en ambas tablas; lectura pública porque la ruta de la aplicación
  usa la llave publishable. La escritura la realiza el seed local con la conexión
  de base de datos y no se expone en el endpoint GET.
- Respuesta tipada: `FieldCampaignResponse` en `src/types/field-measurements.ts`.

Ver [documentación del endpoint](Endpoints.md#field-measurements) y el registro
de [fuentes de datos](Data%20sources.md).
