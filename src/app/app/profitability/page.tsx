import type { Metadata } from "next";
import Link from "next/link";
import { BarChart, chartColors, HBarList } from "@/components/charts/charts";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { InsightPanel } from "@/components/ui/InsightPanel";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import {
  cashflow,
  costByCategory,
  costCategories,
  priceAssumptions,
  profitabilityInsights,
  profitabilityRows,
  reportingSeason,
  seasons,
  summarizeByCrop,
  summarizeByFarm,
  totals,
} from "@/lib/mock/finance";
import { farmById } from "@/lib/mock/farms";
import { plantById } from "@/lib/mock/plants";
import { formatNumber, formatPct, formatQ, formatQCompact } from "@/lib/utils";

export const metadata: Metadata = { title: "Profitability" };

function Margin({ value, pct }: { value?: number; pct?: number }) {
  const n = pct ?? value ?? 0;
  return <span className={n < 0 ? "text-crimson" : "text-leaf"}>{pct !== undefined ? formatPct(pct) : formatQ(n)}</span>;
}

export default function ProfitabilityPage() {
  const farmSummary = summarizeByFarm();
  const cropSummary = summarizeByCrop();
  const irrigationShare = (totals.irrigationCost / totals.cost) * 100;
  const tonnage = profitabilityRows.reduce((n, r) => n + r.productionT, 0);

  return (
    <>
      <PageHeader
        title="Profitability"
        subtitle={`Season ${reportingSeason} · all amounts in Guatemalan quetzal (GTQ)`}
        actions={<Badge tone="info">Closed season · budget 2026/27 in draft</Badge>}
      />

      <section aria-label="Season totals" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Revenue" value={formatQCompact(totals.revenue)} hint={`${formatNumber(tonnage)} t sold`} />
        <StatCard label="Total cost" value={formatQCompact(totals.cost)} hint={`${formatQ(Math.round(totals.cost / totals.areaHa))} per ha`} />
        <StatCard label="Net margin" value={formatQCompact(totals.margin)} tone={totals.margin >= 0 ? "good" : "bad"} hint={`${formatPct(totals.marginPct)} of revenue`} />
        <StatCard label="Irrigation cost" value={formatQCompact(totals.irrigationCost)} tone="warn" hint={`${formatPct(irrigationShare)} of total cost`} />
        <StatCard label="Margin per hectare" value={formatQ(Math.round(totals.margin / totals.areaHa))} hint={`${formatNumber(totals.areaHa, 0)} ha in production cycle`} />
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Revenue vs cost by season" subtitle="Values in millions of GTQ · 2026/27 is the budget draft" />
          <BarChart
            labels={seasons.map((s) => (s.forecast ? `${s.season} (B)` : s.season))}
            series={[
              { name: "Revenue", color: chartColors.harvest, values: seasons.map((s) => s.revenue) },
              { name: "Cost", color: chartColors.sand, values: seasons.map((s) => s.cost) },
            ]}
            format={(v) => `${(v / 1_000_000).toFixed(1)}`}
            height={230}
          />
        </Card>
        <Card>
          <CardHeader title="Cost structure" subtitle="Share of season cost by category" />
          <HBarList
            items={costByCategory.map((c) => ({
              label: c.category,
              value: c.value,
              note: formatPct((c.value / totals.cost) * 100, 0),
              color: c.category === "Irrigation" ? chartColors.river : chartColors.sandDark,
            }))}
            format={formatQCompact}
          />
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Monthly cash flow" subtitle="Zafra concentrates revenue between November and March" />
          <BarChart
            labels={cashflow.map((m) => m.month)}
            series={[
              { name: "Revenue", color: chartColors.harvest, values: cashflow.map((m) => m.revenue) },
              { name: "Cost", color: chartColors.sand, values: cashflow.map((m) => m.cost) },
            ]}
            format={(v) => `${(v / 1_000_000).toFixed(1)}`}
            height={210}
          />
        </Card>
        <Card>
          <CardHeader title="Season history" subtitle="Portfolio of managed farms" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Season</Th>
                  <Th numeric>Margin</Th>
                  <Th numeric>Margin %</Th>
                  <Th numeric>Irrigation</Th>
                </tr>
              </THead>
              <tbody>
                {seasons.map((s) => (
                  <Tr key={s.season}>
                    <Td className="font-medium text-ink">
                      {s.season}
                      {s.forecast && <span className="ml-1.5 text-[11px] text-ink-muted">budget</span>}
                    </Td>
                    <Td numeric>{formatQCompact(s.margin)}</Td>
                    <Td numeric>{formatPct(s.marginPct)}</Td>
                    <Td numeric>{formatQCompact(s.irrigationCost)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Profitability by farm" subtitle="Season totals per estate" />
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Farm</Th>
                <Th>Department</Th>
                <Th numeric>Area (ha)</Th>
                <Th numeric>Revenue</Th>
                <Th numeric>Cost</Th>
                <Th numeric>Irrigation</Th>
                <Th numeric>Margin</Th>
                <Th numeric>Margin %</Th>
                <Th numeric>Margin / ha</Th>
              </tr>
            </THead>
            <tbody>
              {farmSummary.map((s) => {
                const farm = farmById(s.farmId)!;
                return (
                  <Tr key={s.farmId}>
                    <Td>
                      <Link href={`/app/farms/${farm.id}`} className="focus-ring rounded-sm font-medium text-ink hover:underline">
                        {farm.name}
                      </Link>
                      <span className="block text-[11.5px] text-ink-muted">{farm.code}</span>
                    </Td>
                    <Td>{farm.municipality}</Td>
                    <Td numeric>{formatNumber(s.areaHa, 1)}</Td>
                    <Td numeric>{formatQ(s.revenue)}</Td>
                    <Td numeric>{formatQ(s.cost)}</Td>
                    <Td numeric>{formatQ(s.irrigationCost)}</Td>
                    <Td numeric><Margin value={s.margin} /></Td>
                    <Td numeric><Margin pct={s.marginPct} /></Td>
                    <Td numeric><Margin value={s.marginPerHa} /></Td>
                  </Tr>
                );
              })}
              <Tr className="bg-sand-50 font-medium">
                <Td className="text-ink">Total</Td>
                <Td />
                <Td numeric className="text-ink">{formatNumber(totals.areaHa, 1)}</Td>
                <Td numeric className="text-ink">{formatQ(totals.revenue)}</Td>
                <Td numeric className="text-ink">{formatQ(totals.cost)}</Td>
                <Td numeric className="text-ink">{formatQ(totals.irrigationCost)}</Td>
                <Td numeric><Margin value={totals.margin} /></Td>
                <Td numeric><Margin pct={totals.marginPct} /></Td>
                <Td numeric><Margin value={Math.round(totals.margin / totals.areaHa)} /></Td>
              </Tr>
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Profitability by crop" subtitle="Ranked by net margin" />
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Crop</Th>
                <Th numeric>Area (ha)</Th>
                <Th numeric>Production (t)</Th>
                <Th numeric>Revenue</Th>
                <Th numeric>Cost</Th>
                <Th numeric>Margin</Th>
                <Th numeric>Margin %</Th>
                <Th numeric>Margin / ha</Th>
              </tr>
            </THead>
            <tbody>
              {cropSummary.map((s) => {
                const plant = plantById(s.cropId)!;
                return (
                  <Tr key={s.cropId}>
                    <Td className="font-medium text-ink">
                      {plant.commonName}
                      <span className="block text-[11.5px] font-normal text-ink-muted">{plant.variety}</span>
                    </Td>
                    <Td numeric>{formatNumber(s.areaHa, 1)}</Td>
                    <Td numeric>{formatNumber(s.productionT)}</Td>
                    <Td numeric>{formatQ(s.revenue)}</Td>
                    <Td numeric>{formatQ(s.cost)}</Td>
                    <Td numeric><Margin value={s.margin} /></Td>
                    <Td numeric><Margin pct={s.marginPct} /></Td>
                    <Td numeric><Margin value={s.marginPerHa} /></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <Card className="mb-6">
        <CardHeader
          title="Lot-level cost and revenue"
          subtitle="Every cultivated lot with the eight cost categories (GTQ)"
        />
        <TableWrap>
          <Table className="min-w-[1200px]">
            <THead>
              <tr>
                <Th>Farm / lot</Th>
                <Th>Crop</Th>
                <Th numeric>Ha</Th>
                <Th numeric>t/ha</Th>
                <Th numeric>Revenue</Th>
                {costCategories.map((c) => (
                  <Th key={c} numeric>{c}</Th>
                ))}
                <Th numeric>Total cost</Th>
                <Th numeric>Margin</Th>
                <Th numeric>%</Th>
              </tr>
            </THead>
            <tbody>
              {profitabilityRows.map((row) => {
                const farm = farmById(row.farmId)!;
                const plant = plantById(row.cropId)!;
                return (
                  <Tr key={row.id}>
                    <Td className="whitespace-nowrap">
                      <span className="font-medium text-ink">{farm.name.replace("Finca ", "")}</span>
                      <span className="text-ink-muted"> · {row.zoneName}</span>
                    </Td>
                    <Td className="whitespace-nowrap">{plant.variety === plant.commonName ? plant.commonName : `${plant.commonName} ${plant.variety}`}</Td>
                    <Td numeric>{formatNumber(row.areaHa, 1)}</Td>
                    <Td numeric>{formatNumber(row.yieldTPerHa, 1)}</Td>
                    <Td numeric>{formatNumber(row.revenue)}</Td>
                    {costCategories.map((c) => (
                      <Td key={c} numeric>{formatNumber(row.costs[c])}</Td>
                    ))}
                    <Td numeric className="font-medium text-ink">{formatNumber(row.totalCost)}</Td>
                    <Td numeric><Margin value={row.margin} /></Td>
                    <Td numeric><Margin pct={row.marginPct} /></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        <p className="mt-3 text-[12px] text-ink-muted">
          Lots in establishment (cane replant, avocado, pineapple) carry cost without revenue this season.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <InsightPanel title="AI profitability insights" insights={profitabilityInsights} />
        <Card>
          <CardHeader title="Planning assumptions" subtitle="Used for the 2026/27 budget draft" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Item</Th>
                  <Th numeric>Value</Th>
                  <Th numeric>YoY</Th>
                </tr>
              </THead>
              <tbody>
                {priceAssumptions.map((p) => (
                  <Tr key={p.item}>
                    <Td>
                      {p.item}
                      <span className="block text-[11.5px] text-ink-muted">{p.unit}</span>
                    </Td>
                    <Td numeric className="text-ink">{formatNumber(p.value, p.value < 1 ? 3 : p.value < 10 ? 2 : 0)}</Td>
                    <Td numeric className={p.change.startsWith("-") ? "text-leaf" : "text-ink-soft"}>{p.change}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>
    </>
  );
}
