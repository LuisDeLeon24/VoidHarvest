"use client";

import { useCallback, useState, type ReactNode } from "react";
import type { StoredData } from "@/types";

type Status = "idle" | "loading" | "error" | "ready";

interface ApiPayload {
  ok: boolean;
  error?: string;
  data?: StoredData;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("es-GT");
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

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-black/10 px-4 py-3 dark:border-white/10">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );
}

export function StoredDataPanel() {
  const [status, setStatus] = useState<Status>("idle");
  const [data, setData] = useState<StoredData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch("/api/data/stored", { cache: "no-store" });
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error ?? `HTTP ${response.status}`);
      }
      setData(payload.data);
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStatus("error");
    }
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-zinc-950">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Datos guardados en Supabase</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Leído vía PostgREST con la publishable key (rol anon).
            </p>
            <code className="mt-1 inline-block break-all text-xs text-zinc-400 dark:text-zinc-500">
              /api/data/stored
            </code>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={status === "loading"}
            className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
          >
            {status === "loading" ? "Cargando…" : "Cargar datos"}
          </button>
        </header>

        {status === "error" && (
          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        {status === "idle" && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Pulsa «Cargar datos» para leer las tablas de Supabase. Si está vacío,
            ejecuta <code>npm run migrate</code> y <code>npm run sync</code>.
          </p>
        )}

        {status === "ready" && data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Stat label="HDX (agro)" value={data.counts.hdx} />
              <Stat label="SENACYT (agro)" value={data.counts.senacyt} />
              <Stat label="INE (agro)" value={data.counts.ine} />
              <Stat label="Recursos CKAN" value={data.counts.resources} />
              <Stat label="Features WFS" value={data.counts.features} />
            </div>
          </>
        )}
      </section>

      {status === "ready" && data && (
        <>
          <Card title="HDX · agronomía">
            <Table headers={["Título", "Organización", "Actualizado"]}>
              {data.hdx.map((row) => (
                <tr
                  key={row.dataset_id}
                  className="border-b border-black/5 dark:border-white/5"
                >
                  <td className="px-2 py-2">{row.title ?? "—"}</td>
                  <td className="px-2 py-2">{row.organization ?? "—"}</td>
                  <td className="px-2 py-2">{formatDate(row.updated_at)}</td>
                </tr>
              ))}
              {data.hdx.length === 0 && (
                <tr>
                  <td className="px-2 py-2 text-zinc-500" colSpan={3}>
                    Sin registros.
                  </td>
                </tr>
              )}
            </Table>
          </Card>

          <Card title="CKAN · agronomía (SENACYT + INE)">
            <Table headers={["Portal", "Título", "Organización", "Actualizado"]}>
              {data.ckan.map((row) => (
                <tr
                  key={`${row.portal}:${row.package_id}`}
                  className="border-b border-black/5 dark:border-white/5"
                >
                  <td className="px-2 py-2">{row.portal}</td>
                  <td className="px-2 py-2">{row.title ?? "—"}</td>
                  <td className="px-2 py-2">{row.organization ?? "—"}</td>
                  <td className="px-2 py-2">{formatDate(row.updated_at)}</td>
                </tr>
              ))}
              {data.ckan.length === 0 && (
                <tr>
                  <td className="px-2 py-2 text-zinc-500" colSpan={4}>
                    Sin registros.
                  </td>
                </tr>
              )}
            </Table>
          </Card>

          <Card title="IDEG · capas geoespaciales (features por capa)">
            <Table headers={["Capa", "Features"]}>
              {data.layers.map((row) => (
                <tr
                  key={row.layer}
                  className="border-b border-black/5 dark:border-white/5"
                >
                  <td className="px-2 py-2 font-mono text-xs">{row.layer}</td>
                  <td className="px-2 py-2">{row.features}</td>
                </tr>
              ))}
              {data.layers.length === 0 && (
                <tr>
                  <td className="px-2 py-2 text-zinc-500" colSpan={2}>
                    Sin registros.
                  </td>
                </tr>
              )}
            </Table>
          </Card>

          <Card title="Ejecuciones de ingesta (ingest_runs)">
            <Table headers={["Fuente", "Estado", "Registros", "Inicio"]}>
              {data.runs.map((run) => (
                <tr
                  key={run.id}
                  className="border-b border-black/5 dark:border-white/5"
                >
                  <td className="px-2 py-2 font-mono text-xs">{run.source}</td>
                  <td className="px-2 py-2">{run.status}</td>
                  <td className="px-2 py-2">{run.records}</td>
                  <td className="px-2 py-2">{formatDate(run.started_at)}</td>
                </tr>
              ))}
              {data.runs.length === 0 && (
                <tr>
                  <td className="px-2 py-2 text-zinc-500" colSpan={4}>
                    Sin registros.
                  </td>
                </tr>
              )}
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
