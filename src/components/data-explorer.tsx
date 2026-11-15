"use client";

import { useCallback, useState, type ReactNode } from "react";
import type {
  CkanPackage,
  GeoJsonFeature,
  HdxDataset,
  WfsLayer,
} from "@/types";
import { StoredDataPanel } from "./stored-data-panel";

type Status = "idle" | "loading" | "error" | "ready";

interface ApiPayload<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

function useApiData<T>() {
  const [status, setStatus] = useState<Status>("idle");
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (url: string) => {
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch(url, { cache: "no-store" });
      const payload = (await response.json()) as ApiPayload<T>;
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? `HTTP ${response.status}`);
      }
      setData((payload.data ?? null) as T | null);
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStatus("error");
    }
  }, []);

  return { status, data, error, load };
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("es-GT");
}

function Panel({
  title,
  source,
  endpoint,
  onLoad,
  status,
  error,
  children,
  buttonLabel = "Cargar datos",
}: {
  title: string;
  source: string;
  endpoint: string;
  onLoad: () => void;
  status: Status;
  error: string | null;
  children: ReactNode;
  buttonLabel?: string;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-zinc-950">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{source}</p>
          <code className="mt-1 inline-block break-all text-xs text-zinc-400 dark:text-zinc-500">
            {endpoint}
          </code>
        </div>
        <button
          type="button"
          onClick={onLoad}
          disabled={status === "loading"}
          className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
        >
          {status === "loading" ? "Cargando…" : buttonLabel}
        </button>
      </header>

      {status === "error" && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {status === "ready" && children}

      {status === "idle" && (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Pulsa «{buttonLabel}» para consultar la API en vivo.
        </p>
      )}
    </section>
  );
}

function Table({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            {headers.map((header) => (
              <th key={header} className="px-2 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function CkanPanel({ portal }: { portal: "senacyt" | "ine" }) {
  const { status, data, error, load } = useApiData<CkanPackage[]>();
  const endpoint = `/api/data/ckan?portal=${portal}`;
  const label = portal === "senacyt" ? "Portal Nacional (SENACYT)" : "INE";

  return (
    <Panel
      title={`Datos Abiertos · ${label}`}
      source={`CKAN · ${portal}`}
      endpoint={endpoint}
      onLoad={() => load(`${endpoint}&rows=12`)}
      status={status}
      error={error}
    >
      {data && (
        <>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {data.length} conjuntos de datos
          </p>
          <Table headers={["Título", "Organización", "Modificado", "Recursos"]}>
            {data.map((pkg) => (
              <tr
                key={pkg.id}
                className="border-b border-black/5 dark:border-white/5"
              >
                <td className="px-2 py-2">{pkg.title}</td>
                <td className="px-2 py-2">{pkg.organization?.title ?? "—"}</td>
                <td className="px-2 py-2">{formatDate(pkg.metadata_modified)}</td>
                <td className="px-2 py-2">{pkg.resources?.length ?? 0}</td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </Panel>
  );
}

function WfsPanel() {
  const layers = useApiData<WfsLayer[]>();
  const features = useApiData<GeoJsonFeature[]>();
  const [selected, setSelected] = useState("");

  const loadFeatures = useCallback(
    (layer: string) => {
      setSelected(layer);
      void features.load(
        `/api/data/wfs?layer=${encodeURIComponent(layer)}&maxFeatures=5`,
      );
    },
    [features],
  );

  return (
    <Panel
      title="Geoespacial · IDEG (SEGEPLAN)"
      source="OGC WFS"
      endpoint="/api/data/wfs?list=1"
      onLoad={() => layers.load("/api/data/wfs?list=1")}
      status={layers.status}
      error={layers.error}
      buttonLabel="Listar capas"
    >
      {layers.data && (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">
              {layers.data.length} capas disponibles
            </span>
            <select
              value={selected}
              onChange={(event) => loadFeatures(event.target.value)}
              className="rounded-lg border border-black/10 bg-transparent px-3 py-2 dark:border-white/10"
            >
              <option value="" disabled>
                Selecciona una capa…
              </option>
              {layers.data.map((layer) => (
                <option key={layer.name} value={layer.name}>
                  {layer.name}
                </option>
              ))}
            </select>
          </label>

          {features.status === "loading" && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Cargando geometrías…
            </p>
          )}
          {features.status === "error" && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
              {features.error}
            </p>
          )}
          {features.data && features.data.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {features.data.length} features · geometría:{" "}
                {features.data[0]?.geometry?.type ?? "n/a"}
              </p>
              <Table headers={["Feature", "Propiedades"]}>
                {features.data.map((feature, index) => (
                  <tr
                    key={String(feature.id ?? index)}
                    className="border-b border-black/5 align-top dark:border-white/5"
                  >
                    <td className="px-2 py-2 font-mono text-xs">
                      {String(feature.id ?? index)}
                    </td>
                    <td className="px-2 py-2">
                      <ul className="flex flex-col gap-1">
                        {Object.entries(feature.properties ?? {}).map(
                          ([key, value]) => (
                            <li key={key} className="text-xs">
                              <span className="text-zinc-500 dark:text-zinc-400">
                                {key}:
                              </span>{" "}
                              {formatValue(value)}
                            </li>
                          ),
                        )}
                      </ul>
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function DataExplorer() {
  const [tab, setTab] = useState<"live" | "stored">("live");

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        className="flex gap-2 rounded-full border border-black/10 p-1 text-sm dark:border-white/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "live"}
          onClick={() => setTab("live")}
          className={`flex-1 rounded-full px-4 py-2 font-medium transition-colors ${
            tab === "live"
              ? "bg-foreground text-background"
              : "text-zinc-500 hover:text-foreground dark:text-zinc-400"
          }`}
        >
          En vivo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stored"}
          onClick={() => setTab("stored")}
          className={`flex-1 rounded-full px-4 py-2 font-medium transition-colors ${
            tab === "stored"
              ? "bg-foreground text-background"
              : "text-zinc-500 hover:text-foreground dark:text-zinc-400"
          }`}
        >
          Guardado (Supabase)
        </button>
      </div>

      {tab === "live" ? <LiveDataExplorer /> : <StoredDataPanel />}
    </div>
  );
}

function LiveDataExplorer() {
  const hdx = useApiData<HdxDataset[]>();
  const endpoint = "/api/data/hdx?rows=12";

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="HDX · Humanitarios (Guatemala)"
        source="CKAN · data.humdata.org"
        endpoint={endpoint}
        onLoad={() => hdx.load(endpoint)}
        status={hdx.status}
        error={hdx.error}
      >
        {hdx.data && (
          <>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {hdx.data.length} conjuntos de datos
            </p>
            <Table headers={["Título", "Organización", "Modificado", "Recursos"]}>
              {hdx.data.map((dataset) => (
                <tr
                  key={dataset.id}
                  className="border-b border-black/5 dark:border-white/5"
                >
                  <td className="px-2 py-2">{dataset.title}</td>
                  <td className="px-2 py-2">
                    {dataset.organization?.title ?? "—"}
                  </td>
                  <td className="px-2 py-2">
                    {formatDate(dataset.metadata_modified)}
                  </td>
                  <td className="px-2 py-2">{dataset.resources?.length ?? 0}</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Panel>

      <CkanPanel portal="senacyt" />
      <CkanPanel portal="ine" />
      <WfsPanel />
    </div>
  );
}
