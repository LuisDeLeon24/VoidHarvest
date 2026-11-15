import type { Metadata } from "next";
import { BarChart, chartColors, Donut, HBarList, LineChart, Sparkline } from "@/components/charts/charts";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import {
  downtimeCauses,
  kpis,
  millCaneT,
  millKpis,
  recoveryTarget,
  seasonHistoryKpi,
  supplySources,
  tchByFarm,
  weeklyCrushing,
  weeklyRecovery,
} from "@/lib/mock/metrics";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Metrics" };

export default function MetricsPage() {
  const areas = Array.from(new Set(millKpis.map((k) => k.area)));

  return (
    <>
      <PageHeader
        title="Metrics"
        subtitle="Executive KPIs and mill performance · Season 2025/26"
        actions={<Badge tone="neutral">Weekly refresh · last sync Mon 06:00</Badge>}
      />

      <section aria-label="Key performance indicators" className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.id} className="neu-raised px-4 py-3.5">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-ink-muted">{kpi.label}</p>
            <div className="mt-1.5 flex items-end justify-between gap-3">
              <p className="text-[26px] font-light leading-none tracking-wide text-ink">
                {kpi.value}
                {kpi.unit && <span className="ml-1 text-[13px] text-ink-muted">{kpi.unit}</span>}
              </p>
              <Sparkline values={kpi.spark} color={kpi.good ? chartColors.leaf : chartColors.crimson} />
            </div>
            <p className={cn("mt-2 text-[12px]", kpi.good ? "text-leaf" : "text-crimson")}>
              {kpi.trend === "up" ? "▲" : kpi.trend === "down" ? "▼" : "■"} {kpi.delta}
            </p>
          </div>
        ))}
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Weekly cane crushed"
            subtitle={`Total ${formatNumber(millCaneT / 1000)} kt · thousands of tonnes per week`}
          />
          <BarChart
            labels={weeklyCrushing.map((w) => w.label)}
            series={[{ name: "Cane crushed", color: chartColors.harvest, values: weeklyCrushing.map((w) => w.value) }]}
            format={(v) => `${Math.round(v / 1000)}`}
            labelEvery={3}
            height={220}
          />
        </Card>
        <Card>
          <CardHeader title="Cane supply by source" subtitle="Share of tonnes delivered to the mill" />
          <Donut
            segments={[
              { label: supplySources[0].label, value: supplySources[0].value, color: chartColors.harvest },
              { label: supplySources[1].label, value: supplySources[1].value, color: chartColors.sandDark },
              { label: supplySources[2].label, value: supplySources[2].value, color: chartColors.sand },
            ]}
            centerValue={`${formatNumber(millCaneT / 1000)}`}
            centerLabel="kt cane"
          />
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Overall recovery trend" subtitle="Sugar recovery % on cane, weekly · dashed line is the target" />
          <LineChart
            labels={weeklyRecovery.map((w) => w.label)}
            series={[{ name: "Recovery %", color: chartColors.ink, values: weeklyRecovery.map((w) => w.value) }]}
            referenceLine={recoveryTarget}
            referenceLabel={`Target ${recoveryTarget}%`}
            format={(v) => v.toFixed(1)}
            labelEvery={3}
            height={220}
          />
        </Card>
        <Card>
          <CardHeader title="Cane yield by farm" subtitle="Tonnes of cane per hectare, own farms" />
          <HBarList
            items={tchByFarm}
            format={(v) => `${v.toFixed(1)} t/ha`}
            color={chartColors.leaf}
          />
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <CardHeader title="Lost time by cause" subtitle="Hours lost during the zafra" />
          <HBarList
            items={downtimeCauses}
            format={(v) => `${v} h`}
            color={chartColors.crimson}
          />
        </Card>
        <Card>
          <CardHeader title="Five-season comparison" subtitle="Cane yield and sugar recovery" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Season</Th>
                  <Th numeric>Cane yield (t/ha)</Th>
                  <Th numeric>Recovery (%)</Th>
                </tr>
              </THead>
              <tbody>
                {seasonHistoryKpi.map((s) => (
                  <Tr key={s.season}>
                    <Td className="font-medium text-ink">{s.season}</Td>
                    <Td numeric>{formatNumber(s.tch, 1)}</Td>
                    <Td numeric>{formatNumber(s.recovery, 2)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>

      <Card>
        <CardHeader title="Mill KPIs" subtitle="Actual vs target for the closed season" />
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Area</Th>
                <Th>Indicator</Th>
                <Th>Unit</Th>
                <Th numeric>Actual</Th>
                <Th numeric>Target</Th>
                <Th numeric>Variance</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {areas.flatMap((area) =>
                millKpis
                  .filter((k) => k.area === area)
                  .map((k, i) => {
                    const variance = k.actual - k.target;
                    const good = k.higherIsBetter ? variance >= 0 : variance <= 0;
                    const pct = Math.abs(variance / k.target) * 100;
                    return (
                      <Tr key={k.id}>
                        <Td className="font-medium text-ink">{i === 0 ? area : ""}</Td>
                        <Td>{k.label}</Td>
                        <Td className="text-ink-muted">{k.unit}</Td>
                        <Td numeric className="text-ink">{formatNumber(k.actual, k.decimals)}</Td>
                        <Td numeric>{formatNumber(k.target, k.decimals)}</Td>
                        <Td numeric className={good ? "text-leaf" : "text-crimson"}>
                          {variance >= 0 ? "+" : ""}
                          {formatNumber(variance, k.decimals)}
                        </Td>
                        <Td>
                          <Badge tone={good ? "good" : pct > 5 ? "bad" : "warn"}>
                            {good ? "On target" : pct > 5 ? "Off target" : "Watch"}
                          </Badge>
                        </Td>
                      </Tr>
                    );
                  }),
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
    </>
  );
}
