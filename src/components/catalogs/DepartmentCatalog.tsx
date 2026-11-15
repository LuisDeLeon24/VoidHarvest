"use client";

import { useState } from "react";
import { ProgressBar } from "@/components/charts/charts";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { departments } from "@/lib/mock/departments";
import { plantById } from "@/lib/mock/plants";
import { recommendCrops } from "@/lib/recommendations";
import { cn, formatNumber } from "@/lib/utils";

export function DepartmentCatalog() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("All");
  const [departmentId, setDepartmentId] = useState("escuintla");
  const [municipality, setMunicipality] = useState("Santa Lucía Cotzumalguapa");

  const regions = Array.from(new Set(departments.map((d) => d.region)));
  const visible = departments.filter((d) => {
    const q = query.trim().toLowerCase();
    return (
      (region === "All" || d.region === region) &&
      (!q || d.name.toLowerCase().includes(q) || d.municipalities.some((m) => m.name.toLowerCase().includes(q)))
    );
  });

  const department = departments.find((d) => d.id === departmentId) ?? departments[0];
  const activeMunicipality = department.municipalities.find((m) => m.name === municipality) ?? department.municipalities[0];
  const recommendations = recommendCrops(department.id, activeMunicipality.name).slice(0, 5);

  const pick = (id: string) => {
    const d = departments.find((x) => x.id === id)!;
    setDepartmentId(id);
    setMunicipality(d.municipalities[0].name);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <Card className="h-fit">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Field label="Search">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Department or municipality" />
          </Field>
          <Field label="Region">
            <SelectInput value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="All">All regions</option>
              {regions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <TableWrap className="max-h-[560px] overflow-y-auto">
          <Table>
            <THead className="sticky top-0">
              <tr>
                <Th>Department</Th>
                <Th>Region</Th>
                <Th numeric>Munis.</Th>
              </tr>
            </THead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-ink-muted">
                    No departments match.
                  </td>
                </tr>
              )}
              {visible.map((d) => (
                <Tr key={d.id} className={cn("cursor-pointer", d.id === department.id && "bg-sand-100")} onClick={() => pick(d.id)}>
                  <Td>
                    <button type="button" className="focus-ring rounded-sm text-left font-medium text-ink" onClick={(e) => { e.stopPropagation(); pick(d.id); }}>
                      {d.name}
                    </button>
                    <span className="block text-[11.5px] text-ink-muted">Capital: {d.capital}</span>
                  </Td>
                  <Td className="text-[12.5px]">{d.region}</Td>
                  <Td numeric>{d.municipalities.length}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader
            title={department.name}
            subtitle={`${department.region} · ${formatNumber(department.areaKm2)} km²`}
            action={
              <ButtonLink href="/signup" variant="secondary">
                Create account
              </ButtonLink>
            }
          />
          <p className="mb-3 text-[13px] leading-relaxed text-ink-soft">{department.note}</p>
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] text-ink-muted">Curated crops</span>
            {department.curatedCropIds.map((id) => {
              const plant = plantById(id)!;
              return (
                <Badge key={id} tone="good">
                  {plant.commonName}
                  {plant.category === "Sugar" ? ` ${plant.variety}` : ""}
                </Badge>
              );
            })}
          </div>
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Municipality</Th>
                  <Th numeric>Altitude (m)</Th>
                  <Th numeric>Rainfall (mm/yr)</Th>
                </tr>
              </THead>
              <tbody>
                {department.municipalities.map((m) => (
                  <Tr key={m.name} className={cn("cursor-pointer", m.name === activeMunicipality.name && "bg-sand-100")} onClick={() => setMunicipality(m.name)}>
                    <Td>
                      <button type="button" className="focus-ring rounded-sm text-left text-ink" onClick={(e) => { e.stopPropagation(); setMunicipality(m.name); }}>
                        {m.name}
                      </button>
                    </Td>
                    <Td numeric>{formatNumber(m.altitudeM)}</Td>
                    <Td numeric>{formatNumber(m.rainfallMm)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>

        <Card>
          <CardHeader
            title={`Recommended crops — ${activeMunicipality.name}`}
            subtitle="Same scoring used by the registration wizard: altitude and rainfall fit, plus department curation"
          />
          <ul className="space-y-3">
            {recommendations.map(({ plant, score, reason }) => (
              <li key={plant.id}>
                <div className="flex items-center justify-between gap-3 text-[13.5px]">
                  <span className="text-ink">
                    {plant.commonName} <span className="text-ink-muted">{plant.variety}</span>
                  </span>
                  <span className="tabular-nums text-ink">{score}% fit</span>
                </div>
                <ProgressBar className="mt-1" value={score} tone={score >= 80 ? "leaf" : score >= 60 ? "harvest" : "crimson"} />
                <p className="mt-1 text-[12px] leading-snug text-ink-muted">{reason}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
