"use client";

import { Fragment, useState } from "react";
import { ProgressBar } from "@/components/charts/charts";
import { StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { cn, formatDate } from "@/lib/utils";
import type { ChecklistItem, ComplianceStatus } from "@/types";

const statuses: Array<ComplianceStatus | "All"> = [
  "All",
  "Compliant",
  "In progress",
  "Minor gap",
  "Major gap",
  "Not started",
];

export function ChecklistTable({
  items,
  groupLabel,
  showFarms = false,
}: {
  items: ChecklistItem[];
  /** Label for the grouping filter (standard for ISO, category for GAP). */
  groupLabel: "Standard" | "Category";
  showFarms?: boolean;
}) {
  const groupOf = (i: ChecklistItem) => (groupLabel === "Standard" ? i.standard : i.category);
  const groups = Array.from(new Set(items.map(groupOf)));
  const [group, setGroup] = useState("All");
  const [status, setStatus] = useState<ComplianceStatus | "All">("All");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const rows = items.filter((i) => {
    const q = query.trim().toLowerCase();
    return (
      (group === "All" || groupOf(i) === group) &&
      (status === "All" || i.status === status) &&
      (!q || `${i.title} ${i.requirement} ${i.owner} ${i.clause}`.toLowerCase().includes(q))
    );
  });

  const cols = showFarms ? 8 : 7;

  return (
    <Card>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label="Search">
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Requirement, clause or owner" />
        </Field>
        <Field label={groupLabel}>
          <SelectInput value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="All">All</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput value={status} onChange={(e) => setStatus(e.target.value as ComplianceStatus | "All")}>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        </Field>
      </div>

      <TableWrap>
        <Table className="min-w-[980px]">
          <THead>
            <tr>
              <Th>Clause</Th>
              <Th>{groupLabel === "Standard" ? "Standard" : "Category"}</Th>
              <Th>Requirement</Th>
              <Th>Owner</Th>
              <Th>Last review</Th>
              <Th>Next due</Th>
              {showFarms && <Th>Farms compliant</Th>}
              <Th>Status</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={cols} className="px-3 py-10 text-center text-ink-muted">
                  No requirements match the current filters.
                </td>
              </tr>
            )}
            {rows.map((item) => {
              const isOpen = open === item.id;
              return (
                <Fragment key={item.id}>
                  <Tr className="cursor-pointer" onClick={() => setOpen(isOpen ? null : item.id)}>
                    <Td className="whitespace-nowrap font-mono text-[12px] text-ink">{item.clause}</Td>
                    <Td className="whitespace-nowrap">{groupOf(item)}</Td>
                    <Td>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        className="focus-ring rounded-sm text-left text-ink"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(isOpen ? null : item.id);
                        }}
                      >
                        {item.title}
                      </button>
                    </Td>
                    <Td className="whitespace-nowrap">{item.owner}</Td>
                    <Td className="whitespace-nowrap">{formatDate(item.lastReview)}</Td>
                    <Td className="whitespace-nowrap">{formatDate(item.dueDate)}</Td>
                    {showFarms && (
                      <Td className="min-w-[120px]">
                        {item.farmsCompliant && (
                          <span className="flex items-center gap-2">
                            <ProgressBar
                              className="w-16"
                              value={(item.farmsCompliant[0] / item.farmsCompliant[1]) * 100}
                              tone={item.farmsCompliant[0] === item.farmsCompliant[1] ? "leaf" : item.farmsCompliant[0] >= 7 ? "harvest" : "crimson"}
                            />
                            <span className="text-[12px] tabular-nums text-ink-muted">
                              {item.farmsCompliant[0]}/{item.farmsCompliant[1]}
                            </span>
                          </span>
                        )}
                      </Td>
                    )}
                    <Td>
                      <StatusBadge status={item.status} />
                    </Td>
                  </Tr>
                  {isOpen && (
                    <tr className={cn("border-b border-sand-100 bg-sand-50/60")}>
                      <td colSpan={cols} className="px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
                        <p>
                          <strong className="font-medium text-ink">Requirement:</strong> {item.requirement}
                        </p>
                        <p className="mt-1">
                          <strong className="font-medium text-ink">Evidence:</strong> {item.evidence}
                        </p>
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
        Showing {rows.length} of {items.length} requirements. Click a row for requirement text and evidence.
      </p>
    </Card>
  );
}
