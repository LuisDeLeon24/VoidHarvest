import type { FieldCampaignReport, FieldQuadrantMeasurement } from "@/types";

export const FIELD_BASELINE_ID = "nasa-space-apps-jocotenango-2026-11-14";

export const FIELD_BASELINE = {
  id: FIELD_BASELINE_ID,
  title: "Línea base de suelo — medición de campo",
  project: "NASA Space Apps",
  site: "Finca en Jocotenango",
  municipality: "Jocotenango",
  department: "Sacatepéquez",
  measured_on: "2026-11-14",
  report: {
    method: {
      equipment: [
        "ESP32",
        "Dos sensores resistivos de humedad por cuadrante",
        "Sonda de temperatura DS18B20",
        "Tubo de PVC de 4.9 cm de diámetro para prueba de infiltración",
      ],
      moisture_calibration: "Calibración propia: aire = 0 %, agua = 100 %. Los porcentajes son relativos, no humedad real del suelo.",
      sensor_installation_depth_cm: { min: 20, max: 50 },
      infiltration_tube_diameter_cm: 4.9,
      points_per_quadrant: 1,
      measurement_days: 1,
    },
    observations: {
      soil_temperature_range_c: { min: 18, max: 21.5 },
      soil_appearance: "El suelo se observó parecido en los tres cuadrantes; no se midió textura.",
      unmeasured: [
        "La guayaba junto al aguacate no se midió.",
        "Los dos sensores de humedad estuvieron en la misma capa; no forman un perfil de humedad por profundidad.",
        "Los tubos se clavaron a profundidades similares, ajustadas según las raíces de cada punto.",
      ],
    },
    comparisons: [
      { variable: "Humedad relativa promedio", comparison: "C1 supera a C2 por 12.5 puntos y a C3 por 18.5; C2 supera a C3 por 6.", reference_error: "Los dos sensores de cada cuadrante difieren entre 2 y 4 puntos.", interpretation: "Las diferencias de C1 son 3 a 9 veces la dispersión entre sensores; C2 frente a C3 es 1.5 a 3 veces esa dispersión." },
      { variable: "Infiltración", comparison: "C1: 16 s; C2: 19 s; C3: 18 s.", reference_error: "Cronometraje manual: 2 a 3 s.", interpretation: "C1 fue la más rápida en esta prueba; las diferencias no se confirman fuera del error de cronometraje." },
      { variable: "Temperatura del suelo", comparison: "C1: 20 °C; C2: 20 °C; C3: 20.25 °C.", reference_error: "La temperatura varió entre 18 y 21.5 °C durante las lecturas.", interpretation: "La diferencia máxima entre cuadrantes (0.25 °C) es menor que la variación de lectura (3.5 °C); no se observa diferencia sólida." },
    ],
    supported_claims: [
      { statement: "La humedad relativa calibrada fue mayor en la milpa (48.5 %) que bajo aguacate (36 %) y limón (30 %).", evidence: "Diferencias de 12.5 y 18.5 puntos, mayores que la dispersión entre sensores.", strength: "Moderada: un punto por cuadrante en un solo día." },
      { statement: "Bajo aguacate la lectura relativa fue 6 puntos mayor que bajo limón.", evidence: "Diferencia de 1.5 a 3 veces la dispersión entre sensores.", strength: "Débil a moderada." },
      { statement: "Las tres pruebas de infiltración fueron rápidas, entre 16 y 19 segundos.", evidence: "Tres pruebas de campo coincidentes.", strength: "Sólida para estas pruebas puntuales." },
      { statement: "El suelo medido fue somero, entre 18 y 40 cm.", evidence: "Profundidad observada en C1, C2 y C3.", strength: "Sólida para los puntos observados." },
      { statement: "La temperatura observada fue similar entre cuadrantes.", evidence: "Diferencia de 0.25 °C frente a 3.5 °C de variación durante la lectura.", strength: "Sólida como ausencia de diferencia observable." },
    ],
    not_claimed: [
      "No se afirma qué rotación es mejor: no hay historial de cultivos ni rendimientos.",
      "Milpa anual y árboles permanentes se comparan como coberturas distintas, no como rotaciones equivalentes.",
      "No se infiere un perfil de humedad por profundidad.",
      "No se midieron conductividad eléctrica, textura ni nutrientes; el pH fue una prueba cualitativa.",
      "Los porcentajes del ESP32 no son humedad volumétrica o gravimétrica real.",
      "La similitud visual del suelo no demuestra que los cuadrantes tengan la misma textura.",
    ],
    rotations: [
      { name: "Milpa asociada (maíz, frijol y ayote), seguida de descanso con cobertura", objective: "Fijar nitrógeno con frijol, cubrir el suelo con ayote y reducir evaporación y erosión.", supporting_data: "Drenaje rápido y suelo somero; la cobertura podría ayudar a conservar humedad.", risk_or_limitation: "Confirmar con el dueño si el frijol ya se utiliza en la finca.", status: "Hipótesis para validar; no es un resultado." },
      { name: "Maíz, luego ayote, luego descanso con abono verde", objective: "Alternar un cultivo alto con uno rastrero y recuperar el suelo durante el descanso.", supporting_data: "La lectura relativa de humedad más alta se midió en la milpa; conviene proteger ese cuadrante.", risk_or_limitation: "El ciclo de descanso reduce el ingreso de la parcela.", status: "Hipótesis para validar; no es un resultado." },
      { name: "Cultivos anuales en callejones entre aguacate y guayaba", objective: "Aprovechar el espacio entre árboles.", supporting_data: "Bajo los árboles se midió menor humedad relativa (30 a 36 %).", risk_or_limitation: "Posible competencia por agua; evaluar riego, distancia a la copa y nuevas mediciones. La guayaba no se midió.", status: "Hipótesis para validar; no es un resultado." },
      { name: "Mantener la rotación actual como control", objective: "Tener una referencia para comparar alternativas.", supporting_data: "Funciona como línea base de manejo.", risk_or_limitation: "Falta obtener el historial actual del dueño.", status: "Hipótesis para validar; no es un resultado." },
    ],
    rotation_scoring: {
      scale: "Puntuar de 1 a 5 con las mismas reglas para cada alternativa.",
      criteria: ["Humedad del suelo", "Cobertura", "Aporte de nitrógeno", "Riesgo de erosión", "Ingreso"],
      proposed_validation_sources: ["NDVI por cuadrante (Landsat)", "Lluvia (GPM)", "Humedad de zona radicular (SMAP)", "Propiedades del suelo (SoilGrids)"],
    },
    nasa_context: {
      source: "NASA POWER (Langley Research Center)",
      product: "Datos diarios basados en MERRA-2",
      grid_point: { latitude: 14.5861, longitude: -90.8031, resolution: "0.5 × 0.625 grados; punto regional, no coordenada medida de la finca" },
      period: { start: "2026-11-01", end: "2026-11-12", delayed_days: ["2026-11-13", "2026-11-14"] },
      rainfall_total_mm: 36.1,
      rainfall_mean_mm_per_day: 3.0,
      rainfall_last_7_days_mm: 23.1,
      air_temperature_mean_c: 20.6,
      air_temperature_range_c: { min: 20.3, max: 21.2 },
      surface_soil_moisture_range: { min: 0.75, max: 0.77 },
      root_zone_soil_moisture_range: { min: 0.73, max: 0.75 },
      interpretation: [
        "Los días previos fueron lluviosos y la humedad regional de zona radicular fue alta y estable.",
        "La temperatura media del aire es coherente con la lectura de temperatura del suelo, pero no es una medición de finca.",
        "Son promedios regionales de reanálisis; no se comparan con el porcentaje relativo de los sensores ni distinguen cuadrantes.",
      ],
    },
    qualitative_ph: [
      { quadrant_code: "C1", bicarbonate_reaction: "Sin reacción.", vinegar_reaction: "Pequeña espuma en las orillas, sin efervescencia fuerte.", reported_interpretations: ["Una sección lo describe como ligeramente ácido a neutro (pH cercano a 6.5–7.0).", "La nota complementaria lo describe como neutro." ] },
      { quadrant_code: "C2", bicarbonate_reaction: "Burbujeo claro.", vinegar_reaction: "Sin reacción.", reported_interpretations: ["El informe lo interpreta como ligeramente ácido (por debajo de 6.0) y favorable para aguacate." ] },
      { quadrant_code: "C3", bicarbonate_reaction: "Sin reacción.", vinegar_reaction: "Espuma superficial sin efervescencia violenta.", reported_interpretations: ["Una sección lo interpreta como neutro (alrededor de 7.0).", "La nota complementaria lo describe como neutro a ligeramente alcalino." ] },
    ],
    data_quality_notes: [
      "El pH es una interpretación cualitativa de bicarbonato y vinagre, no una medición instrumental. Se conservan las interpretaciones originales aunque varían entre secciones.",
      "La humedad es relativa a calibración propia y no representa contenido real de agua del suelo.",
      "Un punto por cuadrante y un solo día no permiten inferir variación temporal ni causalidad entre cultivo y humedad.",
      "La infiltración se cronometró a mano; los tubos se clavaron a profundidades similares, no idénticas.",
      "Faltan historial de cultivos, rendimientos, conductividad, textura y nutrientes.",
    ],
    summary: "Línea base de tres cuadrantes en una finca de Jocotenango, medida el 14 de noviembre de 2026. La humedad relativa calibrada fue 48.5 % en milpa, 36 % bajo aguacate y 30 % bajo limón. La infiltración puntual fue de 16 a 19 s y la temperatura de suelo de 20 a 20.25 °C. El suelo observado tuvo 18 a 40 cm de profundidad. Las rotaciones y las inferencias de pH son hipótesis cualitativas; hay un punto por cuadrante y un solo día de medición.",
  } satisfies FieldCampaignReport,
} as const;

export const FIELD_BASELINE_QUADRANTS: FieldQuadrantMeasurement[] = [
  { quadrant_code: "C1", crop: "Milpa", neighboring_unmeasured_crop: null, soil_depth_cm: 20, moisture_sensor_1_pct: 50, moisture_sensor_2_pct: 47, relative_moisture_avg_pct: 48.5, soil_temperature_c: 20, infiltration_seconds: 16, tube_insertion_depth_cm: 18.5, measured_on: "2026-11-14" },
  { quadrant_code: "C2", crop: "Aguacate", neighboring_unmeasured_crop: "Guayaba (junto al aguacate; no medida)", soil_depth_cm: 40, moisture_sensor_1_pct: 34, moisture_sensor_2_pct: 38, relative_moisture_avg_pct: 36, soil_temperature_c: 20, infiltration_seconds: 19, tube_insertion_depth_cm: 27, measured_on: "2026-11-14" },
  { quadrant_code: "C3", crop: "Limón", neighboring_unmeasured_crop: null, soil_depth_cm: 18, moisture_sensor_1_pct: 29, moisture_sensor_2_pct: 31, relative_moisture_avg_pct: 30, soil_temperature_c: 20.25, infiltration_seconds: 18, tube_insertion_depth_cm: 24, measured_on: "2026-11-14" },
];
