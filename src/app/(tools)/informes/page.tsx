import type { Metadata } from "next";
import { RegionReportPanel } from "@/components";

export const metadata: Metadata = {
  title: "Informe regional · VoidHarvest",
  description:
    "Informe regional de agronomía para Guatemala: áreas de cultivo, amenazas, riesgo de exposición y economía de granos básicos.",
};

export default function InformesPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          Informe regional
        </h1>
        <p className="max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">
          Panorama de una región seleccionable combinando capas geoespaciales de
          IDEG/SEGEPLAN, precios mayoristas de SENACYT y cálculos de riesgo y
          economía. Cada cifra indica si es <strong>medida</strong> o{" "}
          <strong>asumida</strong>; las limitaciones se listan al final.
        </p>
      </header>
      <RegionReportPanel />
    </main>
  );
}
