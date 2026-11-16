import type { Metadata } from "next";
import { DataExplorer } from "@/components/data-explorer";

export const metadata: Metadata = {
  title: "Datos · VoidHarvest",
  description:
    "Datos públicos de agronomía de Guatemala: consultas en vivo y registros guardados en Supabase.",
};

export default function DatosPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          Fuentes de datos
        </h1>
        <p className="max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Datos públicos de agronomía de Guatemala (HDX, Portal Nacional de Datos
          Abiertos, INE e IDEG/SEGEPLAN), filtrados por organización, catálogo y
          capas relevantes. La pestaña «En vivo» consulta las APIs; «Guardado»
          lee lo persistido en Supabase.
        </p>
      </header>
      <DataExplorer />
    </main>
  );
}
