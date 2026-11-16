import type { Metadata } from "next";
import { FieldBaselineView } from "@/components/field-baseline-view";

export const metadata: Metadata = {
  title: "Línea base de suelo · VoidHarvest",
  description: "Mediciones personales de suelo por cuadrante para la finca del proyecto en Jocotenango.",
};

export default function FieldBaselinePage() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Línea base de suelo</h1>
        <p className="max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">
          Registro propio de campo del proyecto. Esta vista consulta la API del monorepo; la API lee la campaña y las mediciones normalizadas en Supabase.
        </p>
      </header>
      <FieldBaselineView />
    </main>
  );
}
