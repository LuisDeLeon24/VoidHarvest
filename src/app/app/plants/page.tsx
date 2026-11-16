import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { PlantCatalog } from "@/components/plants/PlantCatalog";
import { StatCard } from "@/components/ui/Card";
import { plantCategories, plants } from "@/lib/mock/plants";

export const metadata: Metadata = { title: "Plants" };

export default function PlantsPage() {
  const active = plants.filter((p) => p.status === "Active").length;
  return (
    <>
      <PageHeader title="Plants" subtitle="Crop catalog with agronomic and economic parameters" />
      <section aria-label="Catalog summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Catalogued plants" value={String(plants.length)} hint="Species and varieties" />
        <StatCard label="Active in production" value={String(active)} tone="good" hint={`${plants.filter((p) => p.status === "Pilot").length} in pilot`} />
        <StatCard label="Categories" value={String(plantCategories.length)} hint={plantCategories.join(" · ")} />
        <StatCard label="Sugarcane varieties" value={String(plants.filter((p) => p.category === "Sugar").length)} hint="CP 72-2086 · CG 02-163 · CG 98-78" />
      </section>
      <PlantCatalog />
    </>
  );
}
