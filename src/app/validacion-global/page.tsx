"use client";

import { useState } from "react";

const LOCATIONS = {
  Jocotenango: { lat: "14.5744", lon: "-90.7411" },
  Chimaltenango: { lat: "14.6103", lon: "-90.8378" },
  Escuintla: { lat: "14.3029", lon: "-90.7891" },
} as const;

type Product = "lst" | "et";

export default function GlobalValidationPage() {
  const [lat, setLat] = useState<string>(LOCATIONS.Jocotenango.lat);
  const [lon, setLon] = useState<string>(LOCATIONS.Jocotenango.lon);
  const [crops, setCrops] = useState("MAIZ,BEAN,COFF,SUGC");
  const [waterManagement, setWaterManagement] = useState("LRLM");
  const [actualYield, setActualYield] = useState("");
  const [product, setProduct] = useState<Product>("lst");
  const [rwsi, setRwsi] = useState(false);
  const [gaezResponse, setGaezResponse] = useState<unknown>(null);
  const [ecostressResponse, setEcostressResponse] = useState<unknown>(null);
  const [loading, setLoading] = useState<"gaez" | "ecostress" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function chooseLocation(name: keyof typeof LOCATIONS) {
    setLat(LOCATIONS[name].lat);
    setLon(LOCATIONS[name].lon);
  }

  async function requestJson(url: string): Promise<unknown> {
    const response = await fetch(url, { cache: "no-store" });
    const body: unknown = await response.json();
    if (!response.ok) throw new Error(JSON.stringify(body, null, 2));
    return body;
  }

  async function fetchGaez() {
    setLoading("gaez");
    setError(null);
    try {
      const params = new URLSearchParams({ lat, lon, crops, waterManagement });
      if (actualYield.trim()) params.set("actualYieldKgHa", actualYield.trim());
      setGaezResponse(await requestJson(`/api/agronomy/gaez?${params}`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "GAEZ request failed.");
    } finally {
      setLoading(null);
    }
  }

  async function fetchEcostress() {
    setLoading("ecostress");
    setError(null);
    try {
      const params = new URLSearchParams({ lat, lon, product, start: "2024-01-01", end: "2024-12-31", limit: "5" });
      if (product === "et" && rwsi) params.set("rwsi", "1");
      setEcostressResponse(await requestJson(`/api/nasa/ecostress?${params}`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ECOSTRESS request failed.");
    } finally {
      setLoading(null);
    }
  }

  const fieldClass = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";
  const responseClass = "max-h-[30rem] overflow-auto rounded-xl bg-zinc-950 p-4 text-xs leading-5 text-emerald-200";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-10 text-zinc-900 sm:px-8">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">Capa global · herramienta de validación</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">FAO GAEZ v5 + ECOSTRESS</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          Consulta GAEZ v5 por punto y revisa la respuesta JSON de ECOSTRESS. Esta pantalla usa endpoints globales/satelitales y está separada de los datos operativos locales.
        </p>
      </header>

      <section className="grid gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Punto de consulta</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LOCATIONS) as Array<keyof typeof LOCATIONS>).map((name) => (
              <button key={name} className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs hover:bg-zinc-100" onClick={() => chooseLocation(name)} type="button">
                {name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-zinc-600">Latitud<input className={fieldClass} value={lat} onChange={(event) => setLat(event.target.value)} inputMode="decimal" /></label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600">Longitud<input className={fieldClass} value={lon} onChange={(event) => setLon(event.target.value)} inputMode="decimal" /></label>
          </div>
          <p className="text-xs leading-5 text-zinc-500">Los botones usan coordenadas aproximadas de las cabeceras municipales. Ajusta el punto para consultar otro sitio.</p>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">GAEZ v5 · periodo histórico 2001–2020</h2>
          <label className="flex flex-col gap-1 text-xs text-zinc-600">Cultivos GAEZ (códigos separados por coma)<input className={fieldClass} value={crops} onChange={(event) => setCrops(event.target.value)} /></label>
          <label className="flex flex-col gap-1 text-xs text-zinc-600">Agua y manejo
            <select className={fieldClass} value={waterManagement} onChange={(event) => setWaterManagement(event.target.value)}>
              <option value="LRLM">Rain-fed · low input (LRLM)</option>
              <option value="HRLM">Rain-fed · high input (HRLM)</option>
              <option value="LILM">Irrigated · low input (LILM)</option>
              <option value="HILM">Irrigated · high input (HILM)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-zinc-600">Rendimiento real opcional (kg/ha, base comparable)<input className={fieldClass} value={actualYield} onChange={(event) => setActualYield(event.target.value)} inputMode="decimal" placeholder="Solo un cultivo; activa YBI" /></label>
          <button className="mt-1 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50" disabled={loading !== null} onClick={fetchGaez} type="button">
            {loading === "gaez" ? "Consultando GAEZ…" : "Consultar aptitud y rendimiento"}
          </button>
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">ECOSTRESS · verificación de endpoint</h2>
          <label className="flex flex-col gap-1 text-xs text-zinc-600">Producto
            <select className={fieldClass} value={product} onChange={(event) => setProduct(event.target.value as Product)}>
              <option value="lst">LST · ECO_L2T_LSTE V003</option>
              <option value="et">ET · ECO_L3T_JET V003</option>
            </select>
          </label>
          {product === "et" && <label className="flex items-center gap-2 text-sm text-zinc-700"><input checked={rwsi} onChange={(event) => setRwsi(event.target.checked)} type="checkbox" /> Incluir RWSI (`rwsi=1`)</label>}
          <button className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50" disabled={loading !== null} onClick={fetchEcostress} type="button">
            {loading === "ecostress" ? "Consultando ECOSTRESS…" : "Consultar ECOSTRESS"}
          </button>
        </div>
        <p className="self-center text-xs leading-5 text-zinc-500">ECOSTRESS necesita `EARTHDATA_TOKEN` configurado en el servidor. GAEZ usa los GeoTIFF públicos oficiales de FAO.</p>
      </section>

      {error && <pre className="whitespace-pre-wrap rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">{error}</pre>}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="min-w-0"><h2 className="mb-2 font-semibold">Respuesta GAEZ</h2><pre className={responseClass}>{gaezResponse ? JSON.stringify(gaezResponse, null, 2) : "Usa Consultar aptitud y rendimiento para cargar la respuesta JSON."}</pre></section>
        <section className="min-w-0"><h2 className="mb-2 font-semibold">Respuesta ECOSTRESS</h2><pre className={responseClass}>{ecostressResponse ? JSON.stringify(ecostressResponse, null, 2) : "Usa Consultar ECOSTRESS para cargar la respuesta JSON."}</pre></section>
      </div>
    </main>
  );
}
