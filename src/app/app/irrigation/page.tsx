import type { Metadata } from "next";
import Link from "next/link";
import { BarChart, chartColors, HBarList, ProgressBar } from "@/components/charts/charts";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { InsightPanel } from "@/components/ui/InsightPanel";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { farmById } from "@/lib/mock/farms";
import {
  complianceLimits,
  irrigationRecords,
  irrigationTotals,
  monthlyWater,
  rainFedFarmIds,
} from "@/lib/mock/irrigation";
import { formatNumber, formatPct, formatQ, formatQCompact } from "@/lib/utils";

export const metadata: Metadata = { title: "Irrigation" };

export default function IrrigationPage() {
  const usagePct = (irrigationTotals.usedM3 / irrigationTotals.allocatedM3) * 100;
  const exceeded = irrigationRecords.filter((r) => r.compliance === "Exceeded");
  const near = irrigationRecords.filter((r) => r.compliance === "Near limit");

  return (
    <>
      <PageHeader
        title="Irrigation"
        subtitle="Water use, cost and licence compliance · season 2025/26"
        actions={<Badge tone={exceeded.length ? "bad" : "good"}>{exceeded.length} farm over licensed volume</Badge>}
      />

      <section aria-label="Water summary" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Water used" value={formatNumber(irrigationTotals.usedM3 / 1_000_000, 2)} unit="Mm³" hint={`${formatPct(usagePct)} of licensed volume`} tone={usagePct > 95 ? "warn" : "default"} />
        <StatCard label="Licensed volume" value={formatNumber(irrigationTotals.allocatedM3 / 1_000_000, 2)} unit="Mm³" hint={`${irrigationRecords.length} abstraction licences`} />
        <StatCard label="Irrigation cost" value={formatQCompact(irrigationTotals.cost)} hint={`${formatQ(irrigationTotals.cost / irrigationTotals.usedM3, 2)} per m³ average`} />
        <StatCard label="Pumping energy" value={formatNumber(irrigationTotals.energyKwh / 1000)} unit="MWh" hint="Electric and diesel equivalent" />
        <StatCard label="Irrigated area" value={formatNumber(irrigationTotals.irrigatedHa)} unit="ha" hint={`${rainFedFarmIds.length} farms rain-fed`} />
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Monthly water use vs licensed quota" subtitle="Million cubic metres (Mm³) · quota follows the dry-season profile" />
          <BarChart
            labels={monthlyWater.map((m) => m.month)}
            series={[
              { name: "Used", color: chartColors.river, values: monthlyWater.map((m) => m.usedM3) },
              { name: "Quota", color: chartColors.sand, values: monthlyWater.map((m) => m.limitM3) },
            ]}
            format={(v) => (v / 1_000_000).toFixed(1)}
            height={230}
          />
        </Card>
        <Card>
          <CardHeader title="Cost of irrigation by farm" subtitle="Season total, GTQ" />
          <HBarList
            items={irrigationRecords
              .map((r) => ({ label: farmById(r.farmId)!.name, value: r.totalCost }))
              .sort((a, b) => b.value - a.value)}
            format={formatQCompact}
            color={chartColors.river}
          />
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Water use by farm" subtitle="Volumes against each farm's abstraction licence" />
        <TableWrap>
          <Table className="min-w-[1180px]">
            <THead>
              <tr>
                <Th>Farm</Th>
                <Th>Method</Th>
                <Th>Source</Th>
                <Th numeric>Irrigated (ha)</Th>
                <Th numeric>Licensed (m³)</Th>
                <Th numeric>Used (m³)</Th>
                <Th>Use of licence</Th>
                <Th numeric>Q / m³</Th>
                <Th numeric>Cost (Q)</Th>
                <Th numeric>Efficiency</Th>
                <Th>Licence</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {irrigationRecords.map((r) => {
                const farm = farmById(r.farmId)!;
                return (
                  <Tr key={r.farmId}>
                    <Td className="whitespace-nowrap">
                      <Link href={`/app/farms/${farm.id}`} className="focus-ring rounded-sm font-medium text-ink hover:underline">
                        {farm.name}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap">{r.method}</Td>
                    <Td className="min-w-[180px]">{r.source}</Td>
                    <Td numeric>{formatNumber(r.irrigatedHa, 1)}</Td>
                    <Td numeric>{formatNumber(r.allocatedM3)}</Td>
                    <Td numeric className="text-ink">{formatNumber(r.usedM3)}</Td>
                    <Td className="min-w-[150px]">
                      <span className="flex items-center gap-2">
                        <ProgressBar className="w-20" value={Math.min(r.usagePct, 100)} tone={r.compliance === "Exceeded" ? "crimson" : r.compliance === "Near limit" ? "harvest" : "leaf"} />
                        <span className="tabular-nums text-[12.5px]">{formatPct(r.usagePct)}</span>
                      </span>
                    </Td>
                    <Td numeric>{r.costPerM3.toFixed(2)}</Td>
                    <Td numeric>{formatNumber(r.totalCost)}</Td>
                    <Td numeric>{r.efficiencyPct}%</Td>
                    <Td className="whitespace-nowrap font-mono text-[12px]">{r.licence}</Td>
                    <Td>
                      <StatusBadge status={r.compliance} />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        <p className="mt-3 text-[12px] text-ink-muted">
          Rain-fed farms without abstraction:{" "}
          {rainFedFarmIds.map((id, i) => (
            <span key={id}>
              {i > 0 && ", "}
              <Link href={`/app/farms/${id}`} className="focus-ring rounded-sm underline-offset-2 hover:underline">
                {farmById(id)!.name}
              </Link>
            </span>
          ))}
          .
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Compliance limits" subtitle="Reference limits tracked in this mock workspace" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Rule</Th>
                  <Th>Authority</Th>
                  <Th>Basis</Th>
                </tr>
              </THead>
              <tbody>
                {complianceLimits.map((l) => (
                  <Tr key={l.id}>
                    <Td className="text-ink">{l.rule}</Td>
                    <Td className="whitespace-nowrap">{l.authority}</Td>
                    <Td>{l.basis}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
        <InsightPanel
          title="AI water insights"
          insights={[
            {
              id: "w1",
              title: exceeded.length
                ? `${farmById(exceeded[0].farmId)!.name} exceeded its licence by ${formatPct(exceeded[0].usagePct - 100)}`
                : "All farms within licence",
              body: "Furrow irrigation at 55% efficiency is the main driver. Moving the first 150 ha to drip or surge irrigation would bring the farm back under its allocation before the next dry season.",
            },
            {
              id: "w2",
              title: `${near.length} farms are within 15% of their licensed volume`,
              body: "Peak demand falls in January–March. Scheduling irrigation from SMAP root-zone moisture instead of fixed calendars can defer roughly 6–9% of pumping in a normal year.",
            },
            {
              id: "w3",
              title: "Pumping energy is the second lever",
              body: "Shifting pumping to off-peak tariff hours at the pivot-irrigated farm would cut energy cost by an estimated 11% without changing delivered volume.",
            },
          ]}
        />
      </div>
    </>
  );
}
