import { Suspense } from "react";
import { connection } from "next/server";
import { listAquacropPresets } from "@/lib/aquacrop/client";
import { moistureStressLabel, predictJocotenangoMoisture, type MoistureForecast } from "@/lib/model/moisture";
import type { AquacropPresetSummary } from "@/types/aquacrop";

export const metadata = { title: "Simulación AquaCrop · VoidHarvest", description: "Estimaciones AquaCrop para Jocotenango, Guatemala." };
const notes: Record<string, string> = {
  "maiz-monocultivo": "Maíz con parámetros incorporados de AquaCrop.",
  "aguacate-huerto": "Proxy anual de huerto adulto ajustado a referencias nacionales. No representa el ciclo de vida de un árbol.",
  "limon-huerto": "Proxy anual de huerto adulto ajustado a referencias nacionales. No representa el ciclo de vida de un árbol.",
};
const tonnes = (value: number | null) => value == null ? "—" : `${value.toFixed(2)} t/ha`;

export default function SimulationPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">AquaCrop · Jocotenango</p>
        <h1 className="text-3xl font-semibold tracking-tight">Estimaciones de cultivos</h1>
        <p className="max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">Resultados de 20 temporadas anuales (2004–2023), calculados con clima histórico y el perfil de suelo configurado para Jocotenango. El rendimiento fresco sirve para comparar fruta; el seco corresponde a la salida estándar de AquaCrop.</p>
      </header>
      <Suspense fallback={<p className="text-sm text-zinc-600 dark:text-zinc-400">Calculando la humedad del píxel…</p>}>
        <MoisturePrediction />
      </Suspense>
      <Suspense fallback={<p className="text-sm text-zinc-600 dark:text-zinc-400">Cargando estimaciones…</p>}>
        <SimulationResults />
      </Suspense>
      <aside className="rounded-xl border border-black/10 p-5 text-sm leading-6 text-zinc-600 dark:border-white/10 dark:text-zinc-400"><h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Cómo interpretar estos valores</h2><p className="mt-2">Son estimaciones para probar el flujo de la API y comparar escenarios, no mediciones ni pronósticos validados de una parcela. AquaCrop modela cultivos herbáceos; aguacate y limón son aproximaciones anuales basadas en la respuesta del maíz y ajustadas a promedios nacionales, no una simulación perenne validada. Los resultados cambian por clima, suelo, manejo y calibración local.</p></aside>
    </main>
  );
}

async function MoisturePrediction() {
  await connection();
  let forecast: MoistureForecast | null = null;
  try {
    forecast = await predictJocotenangoMoisture();
  } catch {
    forecast = null;
  }

  if (!forecast) {
    return (
      <section className="rounded-xl border border-amber-500/40 bg-amber-50 p-5 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
        No pude armar la predicción de humedad. Hacen falta 30 días seguidos de NASA POWER y una respuesta del modelo.
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-zinc-950" aria-label="Predicción de humedad">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">Predicción · píxel de 9 km</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Humedad del suelo hoy</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        El modelo estima metros cúbicos de agua por metro cúbico de suelo, la misma unidad que SMAP. No proyecta
        rendimiento. Las cinco entradas son el clima diario de NASA POWER para el {forecast.asOf}.
      </p>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-zinc-500">Humedad estimada</dt>
          <dd className="mt-1 text-2xl font-semibold">{forecast.soilMoistureM3M3.toFixed(3)} m³/m³</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Estrés hídrico</dt>
          <dd className="mt-1 text-2xl font-semibold">{moistureStressLabel(forecast.waterStress)}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Día del año</dt>
          <dd className="mt-1 text-2xl font-semibold">{forecast.dayOfYear}</dd>
        </div>
      </dl>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-black/10 pt-4 text-sm dark:border-white/10 sm:grid-cols-4">
        <div><dt className="text-xs text-zinc-500">Lluvia 7 días</dt><dd className="mt-1 font-medium">{forecast.rainfall7dMm} mm</dd></div>
        <div><dt className="text-xs text-zinc-500">Lluvia 30 días</dt><dd className="mt-1 font-medium">{forecast.rainfall30dMm} mm</dd></div>
        <div><dt className="text-xs text-zinc-500">Temperatura</dt><dd className="mt-1 font-medium">{forecast.temperatureC} °C</dd></div>
        <div><dt className="text-xs text-zinc-500">ET0</dt><dd className="mt-1 font-medium">{forecast.et0Mm} mm</dd></div>
      </dl>
      <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Se entrenó con un solo píxel de unos 9 km en Jocotenango, de 2023 a noviembre de 2026, usando la humedad SMAP
        como etiqueta. En los últimos 102 días, que no entraron al entrenamiento, el error medio fue 0.070 m³/m³ y el
        R² fue 0.29. Es una primera versión y no es precisa.
      </p>
    </section>
  );
}

async function SimulationResults() {
  await connection();
  let presets: AquacropPresetSummary[] = [];
  let unavailable = false;
  try { presets = (await listAquacropPresets()).presets; } catch { unavailable = true; }

  return (
    <>
      {unavailable ? (
        <section className="rounded-xl border border-amber-500/40 bg-amber-50 p-5 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">No pude consultar AquaCrop. Revisa que <code>AQUACROP_API_URL</code> apunte al servicio publicado y vuelve a cargar esta página.</section>
      ) : (
        <section className="grid gap-4 md:grid-cols-3" aria-label="Presets AquaCrop">
          {presets.map((preset) => (
            <article key={preset.slug} className="flex flex-col gap-5 rounded-xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-zinc-950">
              <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">{preset.name}</h2><p className="mt-1 text-xs text-zinc-500">{preset.years ?? preset.seasons ?? 0} temporadas · 2004–2023</p></div><span className={`rounded-full px-2.5 py-1 text-xs ${preset.computed ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"}`}>{preset.computed ? "Calculado" : "Pendiente"}</span></div>
              <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">{notes[preset.slug] ?? preset.description ?? "Preset AquaCrop."}</p>
              <dl className="grid grid-cols-2 gap-3 border-t border-black/10 pt-4 dark:border-white/10"><div><dt className="text-xs text-zinc-500">Rendimiento fresco medio</dt><dd className="mt-1 text-lg font-semibold">{tonnes(preset.mean_fresh_yield_tonne_ha)}</dd></div><div><dt className="text-xs text-zinc-500">Rendimiento seco medio</dt><dd className="mt-1 text-lg font-semibold">{tonnes(preset.mean_dry_yield_tonne_ha)}</dd></div></dl>
            </article>
          ))}
          {presets.length === 0 && <p className="text-sm text-zinc-600 dark:text-zinc-400">La API no devolvió presets.</p>}
        </section>
      )}
    </>
  );
}
