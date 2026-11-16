import { Badge, type Tone } from "@/components/ui/Badge";
import { DataSourceIndicator } from "@/components/ui/DataSourceIndicator";
import { Icon } from "@/components/ui/Icon";
import type { ConfidenceLevel, DataBadge, Severity, Uncertainty } from "@/types/decision";
import { cn } from "@/lib/utils";

/**
 * Provenance display:
 *  1. Where a value comes from is a small icon with a tooltip (`DataSourceIndicator`).
 *  2. Large, visible badges are reserved for what needs attention:
 *     Pending / Missing data, and risk severity.
 */

/**
 * Satellite / Local / Model show as a discreet icon with a tooltip.
 * Pending is the exception: a missing measurement must be noticed, so it keeps a visible dashed badge.
 */
export function DataKindBadge({ kind, className, detail }: { kind: DataBadge; className?: string; detail?: string }) {
  if (kind === "pending") {
    return (
      <Badge tone="muted" className={cn("gap-1 border border-dashed border-sand-500", className)}>
        <Icon name="pending" className="h-3 w-3" />
        Pending
        <span className="sr-only">: no value yet, awaiting field measurement</span>
      </Badge>
    );
  }
  return <DataSourceIndicator kind={kind} detail={detail} className={className} />;
}

/** Visible badge for a missing value (data gap). */
export function MissingBadge({ children = "Missing data", className }: { children?: string; className?: string }) {
  return (
    <Badge tone="warn" className={cn("gap-1 border border-dashed border-harvest/50", className)}>
      <Icon name="alert" className="h-3 w-3" />
      {children}
    </Badge>
  );
}

const severityTone: Record<Severity, Tone> = { high: "bad", medium: "warn", low: "good" };

/** Visible severity badge: use only for medium and high. Low severity stays quiet. */
export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <Badge tone={severityTone[severity]} className={className}>
      {severity.charAt(0).toUpperCase() + severity.slice(1)} severity
    </Badge>
  );
}

const confidenceWord: Record<ConfidenceLevel, string> = { high: "High", medium: "Medium", low: "Low" };
const confidenceDot: Record<ConfidenceLevel, string> = { high: "bg-leaf", medium: "bg-harvest", low: "bg-crimson" };

/** Confidence + plain-language caveat. Confidence is a dot and a word, not a coloured pill. */
export function UncertaintyNote({
  uncertainty,
  unit,
  className,
}: {
  uncertainty: Uncertainty;
  unit?: string;
  className?: string;
}) {
  const range =
    uncertainty.low !== undefined && uncertainty.high !== undefined
      ? `Plausible range ${uncertainty.low}–${uncertainty.high}${unit ? ` ${unit}` : ""}. `
      : "";
  return (
    <p className={cn("text-[12.5px] leading-relaxed text-ink-soft", className)}>
      <span className="mr-1.5 inline-flex items-center gap-1.5 align-middle font-medium text-ink">
        <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", confidenceDot[uncertainty.level])} />
        {confidenceWord[uncertainty.level]} confidence.
      </span>
      {range}
      {uncertainty.note}
    </p>
  );
}
