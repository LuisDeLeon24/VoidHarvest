import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { LotsTable } from "@/components/traceability/LotsTable";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/Card";
import { lotStatusCounts, lots } from "@/lib/mock/lots";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Traceability" };

export default function TraceabilityPage() {
  const totalT = lots.reduce((n, l) => n + l.weightT, 0);
  const count = (s: string) => lotStatusCounts.find((c) => c.status === s)?.count ?? 0;

  return (
    <>
      <PageHeader
        title="Traceability"
        subtitle="Harvest lots, chain of custody and destinations · season 2025/26"
        actions={<Badge tone="good">Last mock recall: 2 h 40 min</Badge>}
      />
      <section aria-label="Lot summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Lots registered" value={String(lots.length)} hint={`${formatNumber(totalT)} t traced`} />
        <StatCard label="In transit / received" value={String(count("In transit") + count("Received"))} hint="Moving to destination" />
        <StatCard label="Processed / dispatched" value={String(count("Processed") + count("Dispatched"))} tone="good" hint="Chain closed" />
        <StatCard label="On hold" value={String(count("On hold"))} tone={count("On hold") > 0 ? "bad" : "good"} hint="Awaiting quality release" />
      </section>
      <LotsTable />
    </>
  );
}
