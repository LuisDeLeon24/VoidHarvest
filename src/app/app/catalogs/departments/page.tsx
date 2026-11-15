import type { Metadata } from "next";
import { DepartmentCatalog } from "@/components/catalogs/DepartmentCatalog";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/ui/Card";
import { departments, totalMunicipalities } from "@/lib/mock/departments";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Departments" };

export default function DepartmentsPage() {
  const regions = new Set(departments.map((d) => d.region)).size;
  const area = departments.reduce((n, d) => n + d.areaKm2, 0);
  return (
    <>
      <PageHeader
        title="Departments"
        subtitle="Guatemalan departments and municipalities used by the farm registration wizard"
      />
      <section aria-label="Catalog summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Departments" value={String(departments.length)} hint="All 22 departments" />
        <StatCard label="Municipalities" value={String(totalMunicipalities)} hint="Subset with agronomic data" />
        <StatCard label="Regions" value={String(regions)} hint="Administrative groupings" />
        <StatCard label="Total area" value={formatNumber(area)} unit="km²" hint="Approximate" />
      </section>
      <DepartmentCatalog />
    </>
  );
}
