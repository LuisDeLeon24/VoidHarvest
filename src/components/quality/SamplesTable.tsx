"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { farmById, farms } from "@/lib/mock/farms";
import { sampleTypes, samples } from "@/lib/mock/quality";
import { formatDate, formatNumber } from "@/lib/utils";
import type { SampleStatus, SampleType } from "@/types";

const statuses: Array<SampleStatus | "All"> = ["All", "Pass", "Warning", "Fail", "Pending"];

export function SamplesTable() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SampleType | "All">("All");
  const [status, setStatus] = useState<SampleStatus | "All">("All");
  const [farmId, setFarmId] = useState("All");

  const rows = samples.filter((s) => {
    const q = query.trim().toLowerCase();
    return (
      (type === "All" || s.type === type) &&
      (status === "All" || s.status === status) &&
      (farmId === "All" || s.farmId === farmId) &&
      (!q || `${s.id} ${s.analyte} ${s.lab} ${s.lotId ?? ""}`.toLowerCase().includes(q))
    );
  });

  const limitText = (min: number | null, max: number | null, unit: string, decimals: number) => {
    if (min !== null && max !== null) return `${formatNumber(min, decimals)}–${formatNumber(max, decimals)} ${unit}`;
    if (min !== null) return `≥ ${formatNumber(min, decimals)} ${unit}`;
    if (max !== null) return `≤ ${formatNumber(max, decimals)} ${unit}`;
    return "—";
  };

  return (
    <Card>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Search">
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sample ID, analyte, lab, lot" />
        </Field>
        <Field label="Sample type">
          <SelectInput value={type} onChange={(e) => setType(e.target.value as SampleType | "All")}>
            <option value="All">All types</option>
            {sampleTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Result">
          <SelectInput value={status} onChange={(e) => setStatus(e.target.value as SampleStatus | "All")}>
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
        <Table className="min-w-[1080px]">
          <THead className="sticky top-0">
            <tr>
              <Th>Sample</Th>
              <Th>Type</Th>
              <Th>Farm</Th>
              <Th>Lot</Th>
              <Th>Collected</Th>
              <Th>Analyte</Th>
              <Th numeric>Result</Th>
              <Th>Limit</Th>
              <Th>Method</Th>
              <Th>Laboratory</Th>
              <Th>Status</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={11} className="px-3 py-10 text-center text-ink-muted">
                  No samples match the current filters.
                </td>
              </tr>
            )}
            {rows.map((s) => (
              <Tr key={s.id}>
                <Td className="whitespace-nowrap font-mono text-[12px] text-ink">{s.id}</Td>
                <Td className="whitespace-nowrap">{s.type}</Td>
                <Td className="whitespace-nowrap">{farmById(s.farmId)!.name.replace("Finca ", "")}</Td>
                <Td className="whitespace-nowrap font-mono text-[12px]">{s.lotId ?? "—"}</Td>
                <Td className="whitespace-nowrap">{formatDate(s.collectedOn)}</Td>
                <Td className="whitespace-nowrap">{s.analyte}</Td>
                <Td numeric className="whitespace-nowrap text-ink">
                  {s.value === null ? "Awaiting" : `${formatNumber(s.value, s.decimals)} ${s.unit}`}
                </Td>
                <Td className="whitespace-nowrap text-ink-muted">{limitText(s.limitMin, s.limitMax, s.unit, s.decimals)}</Td>
                <Td className="whitespace-nowrap text-[12px]">{s.method}</Td>
                <Td className="whitespace-nowrap text-[12px]">{s.lab}</Td>
                <Td>
                  <StatusBadge status={s.status} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
      <p className="mt-3 text-[12px] text-ink-muted">
        Showing {rows.length} of {samples.length} samples · limits are illustrative mock thresholds.
      </p>
    </Card>
  );
}
