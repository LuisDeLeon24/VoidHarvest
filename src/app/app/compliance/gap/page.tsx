import type { Metadata } from "next";
import { ChecklistTable } from "@/components/compliance/ChecklistTable";
import { ComplianceSummary } from "@/components/compliance/ComplianceSummary";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { ProgressBar } from "@/components/charts/charts";
import { gapItems } from "@/lib/mock/compliance";
import { farms } from "@/lib/mock/farms";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Good Agricultural Practices" };

// Deterministic per-farm audit scores for the scorecard.
const farmScores = [
  { farmId: "1", score: 94, lastAudit: "2026-09-08", findings: 1 },
  { farmId: "2", score: 88, lastAudit: "2026-08-21", findings: 3 },
  { farmId: "3", score: 79, lastAudit: "2026-10-27", findings: 6 },
  { farmId: "4", score: 91, lastAudit: "2026-07-14", findings: 2 },
  { farmId: "5", score: 83, lastAudit: "2026-09-30", findings: 4 },
  { farmId: "6", score: 86, lastAudit: "2026-06-25", findings: 3 },
  { farmId: "7", score: 90, lastAudit: "2026-07-30", findings: 2 },
  { farmId: "8", score: 85, lastAudit: "2026-08-12", findings: 3 },
  { farmId: "9", score: 68, lastAudit: "2026-10-05", findings: 9 },
  { farmId: "10", score: 96, lastAudit: "2026-09-22", findings: 1 },
];

export default function GapPage() {
  return (
    <>
      <PageHeader
        title="Good Agricultural Practices"
        subtitle="GAP audit checklist across all farms · season 2025/26"
        actions={<Badge tone="warn">3 open major or minor findings per farm on average</Badge>}
      />
      <ComplianceSummary items={gapItems} groupBy={(i) => i.category} groupTitle="Progress by practice area" />
      <div className="space-y-6">
        <ChecklistTable items={gapItems} groupLabel="Category" showFarms />
        <Card>
          <CardHeader title="Farm scorecard" subtitle="Most recent internal GAP audit result per farm" />
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Farm</Th>
                  <Th>Last audit</Th>
                  <Th numeric>Open findings</Th>
                  <Th>Score</Th>
                </tr>
              </THead>
              <tbody>
                {farmScores.map((s) => {
                  const farm = farms.find((f) => f.id === s.farmId)!;
                  return (
                    <Tr key={s.farmId}>
                      <Td className="font-medium text-ink">{farm.name}</Td>
                      <Td>{s.lastAudit}</Td>
                      <Td numeric>{s.findings}</Td>
                      <Td className="min-w-[200px]">
                        <span className="flex items-center gap-3">
                          <ProgressBar className="w-32" value={s.score} tone={s.score >= 90 ? "leaf" : s.score >= 80 ? "harvest" : "crimson"} />
                          <span className={cn("tabular-nums", s.score < 80 ? "text-crimson" : "text-ink")}>{s.score}%</span>
                        </span>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      </div>
    </>
  );
}
