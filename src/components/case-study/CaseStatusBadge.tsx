import { Badge, type Tone } from "@/components/ui/Badge";
import type { CaseStudyStatus } from "@/types/case-study";

const label: Record<CaseStudyStatus, string> = {
  planned: "Planned",
  pending_data: "Pending data",
  available: "Available",
  validated: "Validated",
};

const tone: Record<CaseStudyStatus, Tone> = {
  planned: "info",
  pending_data: "warn",
  available: "good",
  validated: "good",
};

export function CaseStatusBadge({ status, className }: { status: CaseStudyStatus; className?: string }) {
  return (
    <Badge tone={tone[status]} className={className}>
      {label[status]}
    </Badge>
  );
}

export function caseStatusLabel(status: CaseStudyStatus) {
  return label[status];
}
