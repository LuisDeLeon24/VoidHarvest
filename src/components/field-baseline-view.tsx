"use client";

import { useCallback, useEffect, useState } from "react";
import type { FieldCampaignResponse } from "@/types";

function Metric({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-xl border border-black/10 p-4 dark:border-white/10">
      <p className="text-2xl font-semibold tabular-nums">{value}{unit && <span className="ml-1 text-sm font-normal text-zinc-500">{unit}</span>}</p>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );
}

export function FieldBaselineView() {
  const [result, setResult] = useState<FieldCampaignResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/field-measurements", { cache: "no-store", signal });
      const body = await response.json() as { ok: boolean; data?: FieldCampaignResponse; error?: string };
      if (!response.ok || !body.ok || !body.data) throw new Error(body.error ?? `HTTP ${response.status}`);
      setResult(body.data);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar las mediciones.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (loading && !result) return <p className="text-sm text-zinc-500">Cargando mediciones desde Supabase…</p>;
  if (error && !result) {
    return (
      <section className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        <button onClick={() => void load()} className="mt-3 rounded-lg border px-3 py-2 text-sm">Reintentar</button>
      </section>
    );
  }
  if (!result) return null;

  const { campaign, quadrants } = result;
  const { report } = campaign;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-zinc-950">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{campaign.project} · datos de campo en Supabase</p>
            <h2 className="mt-2 text-xl font-semibold">{campaign.title}</h2>
            <p className="mt-1 text-sm text-zinc-500">{campaign.site}, {campaign.department} · {campaign.measured_on}</p>
          </div>
          <button onClick={() => void load()} disabled={loading} className="rounded-lg border border-black/10 px-3 py-2 text-sm disabled:opacity-50 dark:border-white/10">
            {loading ? "Actualizando…" : "Actualizar"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">No se pudo actualizar: {error}</p>}
        <p className="mt-4 max-w-4xl text-sm leading-6 text-zinc-600 dark:text-zinc-300">{report.summary}</p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10">
        <div className="border-b border-black/10 px-5 py-4 dark:border-white/10">
          <h2 className="font-semibold">Mediciones por cuadrante</h2>
          <p className="mt-1 text-xs text-zinc-500">Humedad relativa de calibración propia; no es contenido real de agua del suelo.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-900">
              <tr>{["Cuadrante / cultivo", "Profundidad de suelo", "Sensor 1", "Sensor 2", "Promedio relativo", "Temperatura", "Infiltración", "Tubo clavado"].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {quadrants.map((row) => (
                <tr key={row.quadrant_code}>
                  <td className="px-4 py-3 font-medium">{row.quadrant_code} · {row.crop}{row.neighboring_unmeasured_crop && <span className="block text-xs font-normal text-zinc-500">{row.neighboring_unmeasured_crop}</span>}</td>
                  <td className="px-4 py-3">{row.soil_depth_cm} cm</td>
                  <td className="px-4 py-3">{row.moisture_sensor_1_pct} %</td>
                  <td className="px-4 py-3">{row.moisture_sensor_2_pct} %</td>
                  <td className="px-4 py-3 font-semibold">{row.relative_moisture_avg_pct} %</td>
                  <td className="px-4 py-3">{row.soil_temperature_c} °C</td>
                  <td className="px-4 py-3">{row.infiltration_seconds} s</td>
                  <td className="px-4 py-3">{row.tube_insertion_depth_cm} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="font-semibold">Método de medición</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{report.method.moisture_calibration}</p>
        <div className="mt-3 flex flex-wrap gap-2">{report.method.equipment.map((device) => <span key={device} className="rounded-full bg-zinc-100 px-3 py-1 text-xs dark:bg-zinc-900">{device}</span>)}</div>
        <p className="mt-3 text-xs text-zinc-500">Sensores instalados entre {report.method.sensor_installation_depth_cm.min} y {report.method.sensor_installation_depth_cm.max} cm · tubo de {report.method.infiltration_tube_diameter_cm} cm · {report.method.points_per_quadrant} punto por cuadrante · {report.method.measurement_days} día.</p>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {report.comparisons.map((comparison) => <article key={comparison.variable} className="rounded-2xl border border-black/10 p-4 dark:border-white/10">
          <h2 className="font-semibold">{comparison.variable}</h2>
          <p className="mt-2 text-sm">{comparison.comparison}</p>
          <p className="mt-2 text-xs text-zinc-500">Referencia de error: {comparison.reference_error}</p>
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">{comparison.interpretation}</p>
        </article>)}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Rango observado de temperatura de suelo" value={`${report.observations.soil_temperature_range_c.min}–${report.observations.soil_temperature_range_c.max}`} unit="°C" />
        <Metric label="Lluvia NASA POWER (1–12 nov.)" value={report.nasa_context.rainfall_total_mm} unit="mm" />
        <Metric label="Temperatura media de aire NASA POWER" value={report.nasa_context.air_temperature_mean_c} unit="°C" />
        <Metric label="Humedad de zona radicular regional" value={`${report.nasa_context.root_zone_soil_moisture_range.min}–${report.nasa_context.root_zone_soil_moisture_range.max}`} unit="escala 0–1" />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
          <h2 className="font-semibold">Hallazgos y límites de lectura</h2>
          <ul className="mt-4 flex flex-col gap-3 text-sm leading-6">
            {report.supported_claims.map((claim) => <li key={claim.statement}><strong>{claim.statement}</strong><span className="block text-zinc-500">{claim.evidence} · Solidez: {claim.strength}</span></li>)}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">No se afirma</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-500">{report.not_claimed.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
          <h2 className="font-semibold">Rotaciones propuestas (hipótesis)</h2>
          <div className="mt-4 flex flex-col gap-4">
            {report.rotations.map((rotation, index) => <div key={rotation.name} className="border-l-2 border-emerald-500 pl-3 text-sm">
              <h3 className="font-medium">{index + 1}. {rotation.name}</h3>
              <p className="mt-1 text-zinc-600 dark:text-zinc-300">{rotation.objective}</p>
              <p className="mt-1 text-xs text-zinc-500">Respaldo: {rotation.supporting_data}</p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Limitación: {rotation.risk_or_limitation}</p>
            </div>)}
          </div>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
          <h2 className="font-semibold">pH cualitativo reportado</h2>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Pruebas con bicarbonato y vinagre; no son mediciones instrumentales. Se preservan las interpretaciones del informe aunque varían entre secciones.</p>
          <div className="mt-4 flex flex-col gap-3">{report.qualitative_ph.map((item) => <div key={item.quadrant_code} className="rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
            <strong>{item.quadrant_code}</strong><p>Bicarbonato: {item.bicarbonate_reaction} Vinagre: {item.vinegar_reaction}</p>
            <ul className="mt-1 list-disc pl-5 text-zinc-500">{item.reported_interpretations.map((interpretation) => <li key={interpretation}>{interpretation}</li>)}</ul>
          </div>)}</div>
        </article>
        <article className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
          <h2 className="font-semibold">Contexto regional NASA POWER</h2>
          <p className="mt-1 text-xs text-zinc-500">{report.nasa_context.source}, {report.nasa_context.product}; {report.nasa_context.period.start} a {report.nasa_context.period.end}. El punto de malla regional no es la coordenada medida de la finca.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <p>Lluvia promedio: <strong>{report.nasa_context.rainfall_mean_mm_per_day} mm/día</strong></p>
            <p>Últimos 7 días: <strong>{report.nasa_context.rainfall_last_7_days_mm} mm</strong></p>
            <p>Temperatura aire: <strong>{report.nasa_context.air_temperature_range_c.min}–{report.nasa_context.air_temperature_range_c.max} °C</strong></p>
            <p>Humedad superficial: <strong>{report.nasa_context.surface_soil_moisture_range.min}–{report.nasa_context.surface_soil_moisture_range.max}</strong></p>
          </div>
          <p className="mt-2 text-xs text-zinc-500">Días aún sin dato: {report.nasa_context.period.delayed_days.join(", ") || "ninguno"}.</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">{report.nasa_context.interpretation.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3 className="mt-5 text-sm font-semibold">Método propuesto para comparar rotaciones</h3>
          <p className="mt-1 text-xs text-zinc-500">{report.rotation_scoring.scale}</p>
          <p className="mt-1 text-xs">Criterios: {report.rotation_scoring.criteria.join(" · ")}</p>
          <p className="mt-1 text-xs text-zinc-500">Validación propuesta: {report.rotation_scoring.proposed_validation_sources.join(" · ")}</p>
          <h3 className="mt-5 text-sm font-semibold">Limitaciones de la campaña</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-500">{report.data_quality_notes.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
      </section>
    </div>
  );
}
