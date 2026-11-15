import { chartColors, Donut, HBarList } from "@/components/charts/charts";
import { Card, CardHeader } from "@/components/ui/Card";
import { statusCounts } from "@/lib/mock/compliance";
import type { ChecklistItem } from "@/types";

const statusColor: Record<string, string> = {
  Compliant: chartColors.leaf,
  "In progress": chartColors.river,
  "Minor gap": chartColors.harvestSoft,
  "Major gap": chartColors.crimson,
  "Not started": chartColors.sand,
};

export function ComplianceSummary({
  items,
  groupBy,
  groupTitle,
}: {
  items: ChecklistItem[];
  groupBy: (item: ChecklistItem) => string;
  groupTitle: string;
}) {
  const counts = statusCounts(items);
  const compliant = counts.find((c) => c.status === "Compliant")?.count ?? 0;
  const groups = Array.from(new Set(items.map(groupBy)));

  return (
    <div className="mb-6 grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Status overview" subtitle={`${items.length} requirements tracked`} />
        <Donut
          segments={counts.map((c) => ({ label: `${c.status} (${c.count})`, value: c.count, color: statusColor[c.status] }))}
          centerValue={`${Math.round((compliant / items.length) * 100)}%`}
          centerLabel="compliant"
        />
      </Card>
      <Card>
        <CardHeader title={groupTitle} subtitle="Compliant requirements per group" />
        <HBarList
          items={groups.map((g) => {
            const subset = items.filter((i) => groupBy(i) === g);
            const ok = subset.filter((i) => i.status === "Compliant").length;
            return {
              label: g,
              value: Math.round((ok / subset.length) * 100),
              note: `${ok}/${subset.length}`,
            };
          })}
          format={(v) => `${v}%`}
          color={chartColors.leaf}
          max={100}
        />
      </Card>
    </div>
  );
}
