import type { Metadata } from "next";
import { ChecklistTable } from "@/components/compliance/ChecklistTable";
import { ComplianceSummary } from "@/components/compliance/ComplianceSummary";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { InsightPanel } from "@/components/ui/InsightPanel";
import { isoItems } from "@/lib/mock/compliance";

export const metadata: Metadata = { title: "ISO standards" };

export default function IsoPage() {
  return (
    <>
      <PageHeader
        title="ISO standards"
        subtitle="ISO 22000:2018 food safety and ISO 14001:2015 environmental management"
        actions={
          <>
            <Badge tone="info">Surveillance audit · 12 Feb 2027</Badge>
            <Badge tone="neutral">Certification body: accredited third party</Badge>
          </>
        }
      />
      <ComplianceSummary items={isoItems} groupBy={(i) => i.standard} groupTitle="Progress by standard" />
      <div className="space-y-6">
        <ChecklistTable items={isoItems} groupLabel="Standard" />
        <InsightPanel
          title="AI audit readiness"
          insights={[
            {
              id: "iso-i1",
              title: "Two items block a clean surveillance audit",
              body: "Corrective action closure (ISO 22000 §10.2) and evaluation of compliance (ISO 14001 §9.1.2) are the only major gaps. Closing both before 27 November would move readiness above 85%.",
            },
            {
              id: "iso-i2",
              title: "Overlap between standards",
              body: "Internal audit (§9.2) and emergency preparedness (§8.4 / §8.2) share evidence. A single drill on 3 December satisfies both standards.",
            },
          ]}
        />
      </div>
    </>
  );
}
