"use client";

import { Fragment, useMemo, useState, type FormEvent } from "react";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { plantCategories, plants as seedPlants } from "@/lib/mock/plants";
import { formatNumber } from "@/lib/utils";
import type { CropCategory, DemandLevel, Plant } from "@/types";

type SortKey = "commonName" | "yield" | "margin" | "cycle";

const emptyForm = {
  commonName: "",
  scientificName: "",
  variety: "",
  category: "Tree crop" as CropCategory,
  cycleMonths: "12",
  yieldTPerHa: "",
  priceQPerT: "",
  costQPerHa: "",
  irrigationDemand: "Medium" as DemandLevel,
  altitudeMin: "0",
  altitudeMax: "1200",
  rainfallMin: "1000",
  rainfallMax: "3000",
};

function marginPerHa(p: Plant) {
  return p.yieldTPerHa * p.priceQPerT - p.costQPerHa;
}

export function PlantCatalog() {
  const [items, setItems] = useState<Plant[]>(seedPlants);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CropCategory | "All">("All");
  const [status, setStatus] = useState<Plant["status"] | "All">("All");
  const [sort, setSort] = useState<SortKey>("commonName");
  const [form, setForm] = useState(emptyForm);
  const [added, setAdded] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter(
      (p) =>
        (!q || `${p.commonName} ${p.variety} ${p.scientificName}`.toLowerCase().includes(q)) &&
        (category === "All" || p.category === category) &&
        (status === "All" || p.status === status),
    );
    return [...filtered].sort((a, b) => {
      if (sort === "yield") return b.yieldTPerHa - a.yieldTPerHa;
      if (sort === "margin") return marginPerHa(b) - marginPerHa(a);
      if (sort === "cycle") return a.cycleMonths - b.cycleMonths;
      return `${a.commonName} ${a.variety}`.localeCompare(`${b.commonName} ${b.variety}`);
    });
  }, [items, query, category, status, sort]);

  const formValid =
    form.commonName.trim() && form.scientificName.trim() && Number(form.yieldTPerHa) > 0 && Number(form.priceQPerT) > 0 && Number(form.costQPerHa) > 0;

  const set = (key: keyof typeof emptyForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!formValid) return;
    const plant: Plant = {
      id: `custom-${items.length + 1}`,
      commonName: form.commonName.trim(),
      scientificName: form.scientificName.trim(),
      variety: form.variety.trim() || form.commonName.trim(),
      category: form.category,
      cycleMonths: Number(form.cycleMonths) || 12,
      altitudeM: [Number(form.altitudeMin) || 0, Number(form.altitudeMax) || 1200],
      rainfallMm: [Number(form.rainfallMin) || 1000, Number(form.rainfallMax) || 3000],
      tempC: [20, 30],
      waterNeedMm: 1000,
      irrigationDemand: form.irrigationDemand,
      soil: "To be characterised",
      yieldTPerHa: Number(form.yieldTPerHa),
      priceQPerT: Number(form.priceQPerT),
      costQPerHa: Number(form.costQPerHa),
      rusleC: 0.15,
      status: "Catalogued",
      notes: "Added from the catalog form in this preview session.",
    };
    setItems((current) => [plant, ...current]);
    setAdded(`${plant.commonName} (${plant.variety})`);
    setForm(emptyForm);
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, variety or species" />
          </Field>
          <Field label="Category">
            <SelectInput value={category} onChange={(e) => setCategory(e.target.value as CropCategory | "All")}>
              <option value="All">All categories</option>
              {plantCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Status">
            <SelectInput value={status} onChange={(e) => setStatus(e.target.value as Plant["status"] | "All")}>
              <option value="All">All statuses</option>
              <option>Active</option>
              <option>Pilot</option>
              <option>Catalogued</option>
            </SelectInput>
          </Field>
          <Field label="Sort by">
            <SelectInput value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="commonName">Name</option>
              <option value="margin">Margin per ha</option>
              <option value="yield">Yield</option>
              <option value="cycle">Cycle length</option>
            </SelectInput>
          </Field>
        </div>

        <TableWrap>
          <Table className="min-w-[1100px]">
            <THead>
              <tr>
                <Th>Crop</Th>
                <Th>Category</Th>
                <Th numeric>Cycle</Th>
                <Th>Altitude</Th>
                <Th>Rainfall</Th>
                <Th>Water</Th>
                <Th numeric>Yield (t/ha)</Th>
                <Th numeric>Price (Q/t)</Th>
                <Th numeric>Cost (Q/ha)</Th>
                <Th numeric>Margin (Q/ha)</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-3 py-10 text-center text-ink-muted">
                    No plants match the current filters.
                  </td>
                </tr>
              )}
              {rows.map((p) => {
                const margin = marginPerHa(p);
                const isOpen = expanded === p.id;
                return (
                  <Fragment key={p.id}>
                    <Tr className="cursor-pointer" onClick={() => setExpanded(isOpen ? null : p.id)}>
                      <Td>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          className="focus-ring rounded-sm text-left"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpanded(isOpen ? null : p.id);
                          }}
                        >
                          <span className="block font-medium text-ink">{p.commonName}</span>
                          <span className="block text-[11.5px] text-ink-muted">
                            {p.variety} · <em>{p.scientificName}</em>
                          </span>
                        </button>
                      </Td>
                      <Td>{p.category}</Td>
                      <Td numeric>{p.cycleMonths} mo</Td>
                      <Td className="whitespace-nowrap">
                        {formatNumber(p.altitudeM[0])}–{formatNumber(p.altitudeM[1])} m
                      </Td>
                      <Td className="whitespace-nowrap">
                        {formatNumber(p.rainfallMm[0])}–{formatNumber(p.rainfallMm[1])} mm
                      </Td>
                      <Td>
                        <Badge tone={p.irrigationDemand === "High" ? "info" : "neutral"}>{p.irrigationDemand}</Badge>
                      </Td>
                      <Td numeric>{formatNumber(p.yieldTPerHa, p.yieldTPerHa < 10 ? 2 : 1)}</Td>
                      <Td numeric>{formatNumber(p.priceQPerT)}</Td>
                      <Td numeric>{formatNumber(p.costQPerHa)}</Td>
                      <Td numeric className={margin < 0 ? "text-crimson" : "text-leaf"}>
                        {formatNumber(margin)}
                      </Td>
                      <Td>
                        <StatusBadge status={p.status} />
                      </Td>
                    </Tr>
                    {isOpen && (
                      <tr className="border-b border-sand-100 bg-sand-50/60">
                        <td colSpan={11} className="px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
                          <span className="mr-4">
                            <strong className="font-medium text-ink">Soil:</strong> {p.soil}
                          </span>
                          <span className="mr-4">
                            <strong className="font-medium text-ink">Temperature:</strong> {p.tempC[0]}–{p.tempC[1]} °C
                          </span>
                          <span className="mr-4">
                            <strong className="font-medium text-ink">Water need:</strong> {formatNumber(p.waterNeedMm)} mm/cycle
                          </span>
                          <span className="mr-4">
                            <strong className="font-medium text-ink">RUSLE C:</strong> {p.rusleC}
                          </span>
                          <span className="block pt-1">{p.notes}</span>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        <p className="mt-3 text-[12px] text-ink-muted">
          Showing {rows.length} of {items.length} plants · margin = yield × price − cost per hectare. Click a row for agronomic details.
        </p>
      </Card>

      <Card>
        <CardHeader title="Add plant to catalog" subtitle="Created in this browser session only" />
        {added && (
          <p role="status" className="mb-4 rounded-lg border border-leaf/30 bg-leaf-soft px-3 py-2 text-[13px] text-leaf">
            {added} was added to the top of the catalog.
          </p>
        )}
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Common name">
            <TextInput value={form.commonName} onChange={(e) => set("commonName", e.target.value)} placeholder="e.g. Papaya" />
          </Field>
          <Field label="Scientific name">
            <TextInput value={form.scientificName} onChange={(e) => set("scientificName", e.target.value)} placeholder="e.g. Carica papaya" />
          </Field>
          <Field label="Variety">
            <TextInput value={form.variety} onChange={(e) => set("variety", e.target.value)} placeholder="e.g. Maradol" />
          </Field>
          <Field label="Category">
            <SelectInput value={form.category} onChange={(e) => set("category", e.target.value)}>
              {plantCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Cycle (months)">
            <TextInput inputMode="numeric" value={form.cycleMonths} onChange={(e) => set("cycleMonths", e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Yield (t/ha)">
            <TextInput inputMode="decimal" value={form.yieldTPerHa} onChange={(e) => set("yieldTPerHa", e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 45" />
          </Field>
          <Field label="Price (Q/t)">
            <TextInput inputMode="decimal" value={form.priceQPerT} onChange={(e) => set("priceQPerT", e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 2400" />
          </Field>
          <Field label="Cost (Q/ha)">
            <TextInput inputMode="decimal" value={form.costQPerHa} onChange={(e) => set("costQPerHa", e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 38000" />
          </Field>
          <Field label="Water demand">
            <SelectInput value={form.irrigationDemand} onChange={(e) => set("irrigationDemand", e.target.value)}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </SelectInput>
          </Field>
          <Field label="Altitude min–max (m)">
            <span className="flex gap-2">
              <TextInput inputMode="numeric" value={form.altitudeMin} onChange={(e) => set("altitudeMin", e.target.value.replace(/\D/g, ""))} aria-label="Minimum altitude" />
              <TextInput inputMode="numeric" value={form.altitudeMax} onChange={(e) => set("altitudeMax", e.target.value.replace(/\D/g, ""))} aria-label="Maximum altitude" />
            </span>
          </Field>
          <Field label="Rainfall min–max (mm)">
            <span className="flex gap-2">
              <TextInput inputMode="numeric" value={form.rainfallMin} onChange={(e) => set("rainfallMin", e.target.value.replace(/\D/g, ""))} aria-label="Minimum rainfall" />
              <TextInput inputMode="numeric" value={form.rainfallMax} onChange={(e) => set("rainfallMax", e.target.value.replace(/\D/g, ""))} aria-label="Maximum rainfall" />
            </span>
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={!formValid} className="w-full">
              Add plant
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
