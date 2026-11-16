"use client";

import { useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { farmById, farms } from "@/lib/mock/farms";
import { lots } from "@/lib/mock/lots";
import { plantById } from "@/lib/mock/plants";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { LotStatus } from "@/types";

const statuses: Array<LotStatus | "All"> = ["All", "Harvested", "In transit", "Received", "Processed", "Dispatched", "On hold"];

export function LotsTable() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<LotStatus | "All">("All");
  const [farmId, setFarmId] = useState("All");
  const [selectedId, setSelectedId] = useState<string>(lots[lots.length - 1].id);

  const rows = lots
    .filter((l) => {
      const q = query.trim().toLowerCase();
      const plant = plantById(l.cropId)!;
      return (
        (status === "All" || l.status === status) &&
        (farmId === "All" || l.farmId === farmId) &&
        (!q || `${l.id} ${plant.commonName} ${plant.variety} ${l.destination} ${l.vehicle} ${l.carrier}`.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => b.harvestDate.localeCompare(a.harvestDate) || b.id.localeCompare(a.id));

  const selected = lots.find((l) => l.id === selectedId) ?? lots[0];
  const selectedFarm = farmById(selected.farmId)!;
  const selectedPlant = plantById(selected.cropId)!;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Field label="Search">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Lot, crop, destination, plate" />
          </Field>
          <Field label="Status">
            <SelectInput value={status} onChange={(e) => setStatus(e.target.value as LotStatus | "All")}>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Farm">
            <SelectInput value={farmId} onChange={(e) => setFarmId(e.target.value)}>
              <option value="All">All farms</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <TableWrap className="max-h-[640px] overflow-y-auto">
          <Table className="min-w-[860px]">
            <THead className="sticky top-0">
              <tr>
                <Th>Lot</Th>
                <Th>Farm / lot</Th>
                <Th>Crop</Th>
                <Th>Harvested</Th>
                <Th numeric>Weight (t)</Th>
                <Th>Grade</Th>
                <Th>Destination</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-ink-muted">
                    No lots match the current filters.
                  </td>
                </tr>
              )}
              {rows.map((lot) => {
                const farm = farmById(lot.farmId)!;
                const plant = plantById(lot.cropId)!;
                const zone = farm.zones.find((z) => z.id === lot.zoneId)!;
                return (
                  <Tr key={lot.id} className={cn("cursor-pointer", lot.id === selected.id && "bg-sand-100")} onClick={() => setSelectedId(lot.id)}>
                    <Td className="whitespace-nowrap font-mono text-[12px] text-ink">
                      <button type="button" className="focus-ring rounded-sm" onClick={(e) => { e.stopPropagation(); setSelectedId(lot.id); }}>
                        {lot.id}
                      </button>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {farm.name.replace("Finca ", "")} <span className="text-ink-muted">· {zone.name}</span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {plant.commonName}
                      <span className="block text-[11.5px] text-ink-muted">{plant.variety}</span>
                    </Td>
                    <Td className="whitespace-nowrap">{formatDate(lot.harvestDate)}</Td>
                    <Td numeric>{formatNumber(lot.weightT, 1)}</Td>
                    <Td>
                      <Badge tone={lot.grade === "A" ? "good" : lot.grade === "B" ? "neutral" : "warn"}>{lot.grade}</Badge>
                    </Td>
                    <Td>
                      {lot.destination}
                      <span className="block text-[11.5px] text-ink-muted">{lot.destinationType}</span>
                    </Td>
                    <Td>
                      <StatusBadge status={lot.status} />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        <p className="mt-3 text-[12px] text-ink-muted">
          Showing {rows.length} of {lots.length} lots · select a lot to view its chain of custody.
        </p>
      </Card>

      <Card className="h-fit xl:sticky xl:top-6">
        <CardHeader
          title={selected.id}
          subtitle={`${selectedPlant.commonName} · ${selectedFarm.name}`}
          action={<StatusBadge status={selected.status} />}
        />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
          <Detail label="Harvest date" value={formatDate(selected.harvestDate)} />
          <Detail label="Weight" value={`${formatNumber(selected.weightT, 1)} t`} />
          <Detail label="Carrier" value={selected.carrier} />
          <Detail label="Vehicle" value={selected.vehicle} mono />
          <Detail label="Destination" value={selected.destination} />
          <Detail label="Grade" value={selected.grade} />
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-ink-muted">Certifications</span>
          {selected.certifications.length === 0 ? <Badge tone="muted">None</Badge> : selected.certifications.map((c) => <Badge key={c}>{c}</Badge>)}
        </div>

        <h3 className="mb-3 mt-5 text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">Chain of custody</h3>
        <ol className="relative ml-2 space-y-4 border-l border-sand-300 pl-5">
          {selected.events.map((event, i) => (
            <li key={`${event.at}-${i}`} className="relative">
              <span className={cn("absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white", event.step.startsWith("Placed on hold") ? "bg-crimson" : "bg-harvest")} />
              <p className="text-[13px] text-ink">{event.step}</p>
              <p className="text-[12px] text-ink-muted">
                {event.at} · {event.location}
              </p>
              <p className="text-[12px] text-ink-muted">{event.actor}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">{label}</dt>
      <dd className={cn("mt-0.5 text-ink", mono && "font-mono text-[12.5px]")}>{value}</dd>
    </div>
  );
}
