"use client";

import { useState, type ReactNode } from "react";
import { categoryFill, FarmMap, selectedZoneStyle } from "@/components/farms/FarmMap";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { formatDate, formatNumber, formatPct } from "@/lib/utils";
import type { Point } from "@/types";

export interface CropZoneView {
  id: string;
  name: string;
  cropName: string;
  variety: string;
  category: string;
  areaHa: number;
  status: string;
  plantedOn: string;
  expectedHarvest: string;
  slopePct: number;
  risk: string;
  marginPct: number;
  polygon: Point[];
}

export function FarmCropsPanel({
  farmName,
  outline,
  zones,
}: {
  farmName: string;
  outline: Point[];
  zones: CropZoneView[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(zones[0]?.id ?? null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const selected = zones.find((z) => z.id === selectedId) ?? null;

  const categories = Array.from(new Set(zones.map((z) => z.category)));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <Card className="p-4">
        <CardHeader
          title="Farm map"
          subtitle={`${farmName} · select a lot to inspect it`}
        />
        <FarmMap
          label={`Polygon map of ${farmName}`}
          outline={outline}
          onZoneClick={setSelectedId}
          onZoneHover={setHoverId}
          zones={zones.map((z) => {
            const isSelected = z.id === selectedId;
            const palette = isSelected ? selectedZoneStyle : (categoryFill[z.category] ?? categoryFill.Sugar);
            return {
              id: z.id,
              label: z.name.replace("Lot ", ""),
              points: z.polygon,
              fill: palette.fill,
              stroke: palette.stroke,
              active: isSelected || z.id === hoverId,
              dimmed: !isSelected && hoverId !== null && hoverId !== z.id,
            };
          })}
        />
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-soft">
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm border-2 border-river bg-[#d9d9d9]" />
            Farm boundary
          </li>
          <li className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-4 rounded-sm border-2"
              style={{ background: selectedZoneStyle.fill, borderColor: selectedZoneStyle.stroke }}
            />
            Selected lot
          </li>
          {categories.map((c) => (
            <li key={c} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-4 rounded-sm border"
                style={{ background: categoryFill[c]?.fill, borderColor: categoryFill[c]?.stroke }}
              />
              {c}
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-6">
        {selected && (
          <Card>
            <CardHeader
              title={`${selected.name} — ${selected.cropName}`}
              subtitle={selected.variety}
              action={<StatusBadge status={selected.status} />}
            />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
              <Detail label="Area" value={`${formatNumber(selected.areaHa, 1)} ha`} />
              <Detail label="Slope" value={`${formatNumber(selected.slopePct, 1)}%`} />
              <Detail label="Planted / cut" value={formatDate(selected.plantedOn)} />
              <Detail label="Expected harvest" value={formatDate(selected.expectedHarvest)} />
              <Detail label="Erosion risk" value={<StatusBadge status={selected.risk} />} />
              <Detail
                label="Season margin"
                value={
                  <span className={selected.marginPct < 0 ? "text-crimson" : "text-leaf"}>
                    {formatPct(selected.marginPct)}
                  </span>
                }
              />
            </dl>
          </Card>
        )}

        <Card>
          <CardHeader title="Current crops" subtitle={`${zones.length} lots registered`} />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Lot</Th>
                  <Th>Crop</Th>
                  <Th numeric>Area (ha)</Th>
                  <Th>Status</Th>
                </tr>
              </THead>
              <tbody>
                {zones.map((z) => (
                  <Tr
                    key={z.id}
                    className={`cursor-pointer ${z.id === selectedId ? "bg-sand-100" : ""}`}
                    onClick={() => setSelectedId(z.id)}
                  >
                    <Td className="font-medium text-ink">
                      <button
                        type="button"
                        className="focus-ring rounded-sm text-left"
                        onClick={() => setSelectedId(z.id)}
                      >
                        {z.name}
                      </button>
                    </Td>
                    <Td>
                      {z.cropName}
                      <span className="block text-[11.5px] text-ink-muted">{z.variety}</span>
                    </Td>
                    <Td numeric>{formatNumber(z.areaHa, 1)}</Td>
                    <Td>
                      <StatusBadge status={z.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}
