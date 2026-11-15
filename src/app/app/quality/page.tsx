import type { Metadata } from "next";
import { chartColors, Donut, HBarList } from "@/components/charts/charts";
import { PageHeader } from "@/components/layout/PageHeader";
import { SamplesTable } from "@/components/quality/SamplesTable";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { qualitySummary, sampleTypes, samples } from "@/lib/mock/quality";
import { formatPct } from "@/lib/utils";

export const metadata: Metadata = { title: "Quality" };

export default function QualityPage() {
  const resolved = qualitySummary.total - qualitySummary.pending;
  const passRate = (qualitySummary.pass / resolved) * 100;

  return (
    <>
      <PageHeader
        title="Quality"
        subtitle="Laboratory samples, residues and field analyses · season 2025/26"
        actions={<Badge tone="neutral">Labs: mill lab · CENGICAÑA · AgroLab (ISO 17025)</Badge>}
      />
      <section aria-label="Quality summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Samples" value={String(qualitySummary.total)} hint="Last 4 months" />
        <StatCard label="Pass rate" value={formatPct(passRate)} tone={passRate >= 80 ? "good" : "warn"} hint={`${resolved} resulted`} />
        <StatCard label="Warnings" value={String(qualitySummary.warning)} tone="warn" hint="Within 5% of limit" />
        <StatCard label="Failures" value={String(qualitySummary.fail)} tone={qualitySummary.fail > 0 ? "bad" : "good"} hint="Out of specification" />
        <StatCard label="Pending" value={String(qualitySummary.pending)} hint="Awaiting laboratory" />
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Results mix" subtitle="Share of all samples by outcome" />
          <Donut
            segments={[
              { label: `Pass (${qualitySummary.pass})`, value: qualitySummary.pass, color: chartColors.leaf },
              { label: `Warning (${qualitySummary.warning})`, value: qualitySummary.warning, color: chartColors.harvestSoft },
              { label: `Fail (${qualitySummary.fail})`, value: qualitySummary.fail, color: chartColors.crimson },
              { label: `Pending (${qualitySummary.pending})`, value: qualitySummary.pending, color: chartColors.sand },
            ]}
            centerValue={String(qualitySummary.total)}
            centerLabel="samples"
          />
        </Card>
        <Card>
          <CardHeader title="Pass rate by sample type" subtitle="Resulted samples only" />
          <HBarList
            items={sampleTypes.map((t) => {
              const subset = samples.filter((s) => s.type === t && s.status !== "Pending");
              const ok = subset.filter((s) => s.status === "Pass").length;
              return { label: t, value: Math.round((ok / Math.max(subset.length, 1)) * 100), note: `${ok}/${subset.length}` };
            })}
            format={(v) => `${v}%`}
            color={chartColors.leaf}
            max={100}
          />
        </Card>
      </div>

      <SamplesTable />
    </>
  );
}
