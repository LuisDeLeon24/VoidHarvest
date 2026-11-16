"use client";

import { useState } from "react";
import { BarChart, chartColors, LineChart } from "@/components/charts/charts";
import { FarmMap, selectedZoneStyle } from "@/components/farms/FarmMap";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { Field, SelectInput } from "@/components/ui/Field";
import { InsightPanel } from "@/components/ui/InsightPanel";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import {
  erosionLayers,
  moistureFill,
  rainfallFill,
  riskClasses,
  riskStyle,
  slopeFill,
  type ErosionLayer,
} from "@/lib/erosion";
import {
  erosionSeries,
  erosionSuggestions,
  erosionZones,
  farmErosionSummaries,
  farmErosionSummary,
} from "@/lib/mock/erosion";
import { farmById, farms } from "@/lib/mock/farms";
import { plantById } from "@/lib/mock/plants";
import { cn, formatNumber, formatQ } from "@/lib/utils";

const weekLabels = ["W-12", "W-11", "W-10", "W-9", "W-8", "W-7", "W-6", "W-5", "W-4", "W-3", "W-2", "Now"];
const dayLabels = Array.from({ length: 30 }, (_, i) => (i === 29 ? "Today" : `${30 - i - 1}d`));

export function ErosionExplorer({ initialFarmId }: { initialFarmId: string }) {
  const [farmId, setFarmId] = useState(initialFarmId);
  const [layer, setLayer] = useState<ErosionLayer>("risk");
  const farm = farmById(farmId) ?? farms[0];
  const zones = erosionZones.filter((z) => z.farmId === farm.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = zones.find((z) => z.zoneId === selectedId) ?? zones[0];
  const series = erosionSeries.find((s) => s.farmId === farm.id)!;
  const summary = farmErosionSummary(farm.id);
  const suggestions = erosionSuggestions.filter((s) => s.farmId === farm.id);

  const changeFarm = (id: string) => {
    setFarmId(id);
    setSelectedId(null);
  };

  const layerMeta = erosionLayers.find((l) => l.id === layer)!;

  const valueOf = (z: (typeof zones)[number]) =>
    layer === "risk" ? z.soilLoss : layer === "moisture" ? z.soilMoisture : layer === "slope" ? z.slopePct : z.rainfall30d;

  const fillOf = (z: (typeof zones)[number]) => {
    if (layer === "risk") return riskStyle[z.risk];
    if (layer === "moisture") return { fill: moistureFill(z.soilMoisture), stroke: "#4c6aa8" };
    if (layer === "slope") return { fill: slopeFill(z.slopePct), stroke: "#8a5a3c" };
    return { fill: rainfallFill(z.rainfall30d), stroke: "#3c5fa0" };
  };

  const format = (v: number) => (layer === "moisture" ? v.toFixed(3) : v.toFixed(1));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,320px)_1fr] sm:items-end">
        <Field label="Farm">
          <SelectInput value={farm.id} onChange={(e) => changeFarm(e.target.value)}>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                Farm No. {f.id} — {f.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <p className="text-[12.5px] text-ink-muted">
          {farm.municipality} · {formatNumber(farm.areaHa)} ha · mean slope {farm.meanSlopePct}% · {formatNumber(farm.annualRainfallMm)} mm/yr
        </p>
      </div>

      <section aria-label="Farm erosion summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Farm risk class"
          value={summary.risk}
          tone={summary.risk === "Low" ? "good" : summary.risk === "Moderate" ? "warn" : "bad"}
          hint="Area-weighted soil loss"
        />
        <StatCard label="Mean soil loss" value={formatNumber(summary.meanSoilLoss, 1)} unit="t/ha/yr" hint="RUSLE estimate" />
        <StatCard label="Area above 15 t/ha/yr" value={formatNumber(summary.atRiskHa, 1)} unit="ha" tone={summary.atRiskHa > 0 ? "warn" : "good"} hint={`${formatNumber((summary.atRiskHa / summary.area) * 100, 0)}% of cultivated lots`} />
        <StatCard label="Worst lot" value={summary.worst.zoneName} hint={`${summary.worst.soilLoss} t/ha/yr · ${summary.worst.risk}`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card className="p-4">
          <CardHeader
            title={`${farm.name} — ${layerMeta.label}`}
            subtitle={`${layerMeta.source} · values in ${layerMeta.unit}`}
          />
          <div role="tablist" aria-label="Map layer" className="mb-3 flex flex-wrap gap-1 rounded-xl bg-sand-100 p-1">
            {erosionLayers.map((l) => (
              <button
                key={l.id}
                role="tab"
                type="button"
                aria-selected={layer === l.id}
                onClick={() => setLayer(l.id)}
                className={cn(
                  "focus-ring flex-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors",
                  layer === l.id ? "bg-white text-ink shadow-soft-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
          <FarmMap
            label={`${layerMeta.label} map of ${farm.name}`}
            outline={farm.outline}
            onZoneClick={setSelectedId}
            zones={farm.zones.map((zone) => {
              const z = zones.find((e) => e.zoneId === zone.id)!;
              const isSelected = z.zoneId === selected.zoneId;
              const style = fillOf(z);
              return {
                id: zone.id,
                label: `${zone.name.replace("Lot ", "")} · ${format(valueOf(z))}`,
                points: zone.polygon,
                fill: style.fill,
                stroke: isSelected ? selectedZoneStyle.stroke : style.stroke,
                active: isSelected,
              };
            })}
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-soft">
            {layer === "risk" ? (
              riskClasses.map((c) => (
                <span key={c} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-4 rounded-sm border" style={{ background: riskStyle[c].fill, borderColor: riskStyle[c].stroke }} />
                  {c} <span className="text-ink-muted">{riskStyle[c].range}</span>
                </span>
              ))
            ) : (
              <span className="flex items-center gap-2">
                Low
                <span
                  className="h-2.5 w-28 rounded-sm"
                  style={{
                    background:
                      layer === "moisture"
                        ? `linear-gradient(90deg, ${moistureFill(0.12)}, ${moistureFill(0.42)})`
                        : layer === "slope"
                          ? `linear-gradient(90deg, ${slopeFill(0)}, ${slopeFill(28)})`
                          : `linear-gradient(90deg, ${rainfallFill(0)}, ${rainfallFill(380)})`,
                  }}
                />
                High
              </span>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title={`${selected.zoneName} — ${plantById(selected.cropId)!.commonName}`}
              subtitle={`${formatNumber(selected.areaHa, 1)} ha · ${plantById(selected.cropId)!.variety}`}
              action={<StatusBadge status={selected.risk} />}
            />
            <p className="mb-3 text-[13px] text-ink-soft">
              A = R × K × LS × C × P ={" "}
              <span className="font-medium text-ink">{selected.soilLoss} t/ha/yr</span>
            </p>
            <dl className="grid grid-cols-5 gap-2 text-center text-[12px]">
              {[
                ["R", formatNumber(selected.rFactor), "Rainfall erosivity"],
                ["K", selected.kFactor.toFixed(3), "Soil erodibility"],
                ["LS", selected.lsFactor.toFixed(2), `Slope ${selected.slopePct}%`],
                ["C", selected.cFactor.toFixed(2), "Cover"],
                ["P", selected.pFactor.toFixed(2), "Practice"],
              ].map(([k, v, hint]) => (
                <div key={k} className="rounded-lg bg-sand-50 px-1 py-2.5 shadow-soft-sm">
                  <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-muted">{k}</dt>
                  <dd className="mt-0.5 text-[15px] text-ink">{v}</dd>
                  <dd className="mt-0.5 text-[10.5px] leading-tight text-ink-muted">{hint}</dd>
                </div>
              ))}
            </dl>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">SMAP soil moisture</dt>
                <dd className="text-ink">{selected.soilMoisture.toFixed(3)} m³/m³</dd>
              </div>
              <div>
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">GPM rainfall, 30 d</dt>
                <dd className="text-ink">{formatNumber(selected.rainfall30d)} mm</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="NASA data sources" subtitle="Earth observation inputs used by this module" />
            <ul className="space-y-2 text-[13px]">
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink-soft">SMAP L4 root-zone soil moisture · 9 km</span>
                <Badge tone="good">Synced 13 Nov</Badge>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink-soft">SRTM v3 elevation · 30 m slope</span>
                <Badge tone="neutral">Static</Badge>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink-soft">GPM IMERG daily precipitation · 10 km</span>
                <Badge tone="good">Synced 14 Nov</Badge>
              </li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="SMAP soil moisture, last 12 weeks" subtitle="Root-zone volumetric water content, m³/m³" />
          <LineChart
            labels={weekLabels}
            series={[{ name: "Soil moisture", color: chartColors.river, values: series.moistureWeekly }]}
            format={(v) => v.toFixed(2)}
            height={190}
          />
        </Card>
        <Card>
          <CardHeader title="GPM rainfall, last 30 days" subtitle="Daily accumulation, mm" />
          <BarChart
            labels={dayLabels}
            series={[{ name: "Rainfall", color: chartColors.river, values: series.rainfallDaily }]}
            format={(v) => v.toFixed(0)}
            labelEvery={6}
            height={190}
          />
        </Card>
      </div>

      <Card>
        <CardHeader title="Lots and model inputs" subtitle={`${zones.length} lots · select a row to highlight it on the map`} />
        <TableWrap>
          <Table className="min-w-[860px]">
            <THead>
              <tr>
                <Th>Lot</Th>
                <Th>Crop</Th>
                <Th numeric>Area (ha)</Th>
                <Th numeric>Slope (%)</Th>
                <Th numeric>Moisture</Th>
                <Th numeric>Rain 30 d (mm)</Th>
                <Th numeric>C</Th>
                <Th numeric>Soil loss (t/ha/yr)</Th>
                <Th>Risk</Th>
              </tr>
            </THead>
            <tbody>
              {zones.map((z) => (
                <Tr
                  key={z.zoneId}
                  className={cn("cursor-pointer", z.zoneId === selected.zoneId && "bg-sand-100")}
                  onClick={() => setSelectedId(z.zoneId)}
                >
                  <Td className="font-medium text-ink">{z.zoneName}</Td>
                  <Td>{plantById(z.cropId)!.commonName}</Td>
                  <Td numeric>{formatNumber(z.areaHa, 1)}</Td>
                  <Td numeric>{z.slopePct.toFixed(1)}</Td>
                  <Td numeric>{z.soilMoisture.toFixed(3)}</Td>
                  <Td numeric>{formatNumber(z.rainfall30d)}</Td>
                  <Td numeric>{z.cFactor.toFixed(2)}</Td>
                  <Td numeric className="font-medium text-ink">{z.soilLoss.toFixed(1)}</Td>
                  <Td>
                    <StatusBadge status={z.risk} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <InsightPanel
            title="AI mitigation suggestions"
            insights={suggestions.map((s) => ({
              id: s.id,
              title: `${s.title} — expected −${s.expectedReductionPct}% soil loss`,
              body: `${s.detail} Estimated cost ${formatQ(s.estimatedCostQ)}. Priority: ${s.priority}.`,
            }))}
          />
        </div>
        <Card>
          <CardHeader title="All farms" subtitle="Click a farm to analyze it" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Farm</Th>
                  <Th numeric>t/ha/yr</Th>
                  <Th>Risk</Th>
                </tr>
              </THead>
              <tbody>
                {farmErosionSummaries.map((s) => {
                  const f = farmById(s.farmId)!;
                  return (
                    <Tr key={s.farmId} className={cn("cursor-pointer", s.farmId === farm.id && "bg-sand-100")} onClick={() => changeFarm(s.farmId)}>
                      <Td>
                        <button type="button" className="focus-ring rounded-sm text-left text-ink" onClick={(e) => { e.stopPropagation(); changeFarm(s.farmId); }}>
                          {f.name}
                        </button>
                      </Td>
                      <Td numeric>{s.meanSoilLoss.toFixed(1)}</Td>
                      <Td>
                        <StatusBadge status={s.risk} />
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>
    </div>
  );
}
