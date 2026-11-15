import { Badge, type Tone } from "@/components/ui/Badge";
import { DataSourceIndicator } from "@/components/ui/DataSourceIndicator";
import { Icon } from "@/components/ui/Icon";
import type { ConfidenceLevel, DataBadge, Severity, SourceStatus, Uncertainty } from "@/types/decision";
import { cn } from "@/lib/utils";

/**
 * Provenance rules (see the neumorphism and premium-ui skills):
 *  1. The page carries ONE global Demo Mode chip (`DemoBanner`, in the app layout).
 *     Individual cards never repeat "Demo data" / "Planned source" / "Demo visualization".
 *  2. Where a value comes from is a small icon with a tooltip (`DataSourceIndicator`).
 *  3. Large, visible badges are reserved for what needs attention:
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

const statusNote: Record<SourceStatus, string> = {
  planned: "planned NASA source",
  demo_visualization: "demo visualization",
};

/**
 * One quiet line instead of a badge stack: "Planned NASA source · demo visualization".
 * Use where the source status is the content (e.g. a source list), never beside every value.
 */
export function SourceStatusNote({ statuses, className }: { statuses: SourceStatus[]; className?: string }) {
  const text = statuses.map((s) => statusNote[s]).join(" · ");
  return (
    <span className={cn("text-[12px] text-ink-muted", className)}>
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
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

/**
 * The single, global Demo Mode chip. Quiet by default, one click for the full statement.
 * Rendered once in the app layout: do not repeat it inside pages or cards.
 */
export function DemoBanner({ className }: { className?: string }) {
  return (
    <details className={cn("group relative", className)}>
      <summary
        className="focus-ring neu-interactive inline-flex cursor-pointer list-none items-center gap-2 rounded-full! px-3 py-1.5 text-[12px] font-medium text-ink [&::-webkit-details-marker]:hidden"
        aria-label="Demo mode. Show details"
      >
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-harvest" />
        Demo mode
        <Icon name="chevron-down" className="h-3.5 w-3.5 text-ink-soft transition-transform group-open:rotate-180" />
      </summary>
      <p
        role="note"
        className="neu-raised absolute left-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2.5rem))] rounded-xl! px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft md:left-auto md:right-0"
      >
        <span className="block font-medium text-ink">Everything here is a demonstration</span>
        Values are not verified NASA observations or real field measurements. NASA layers are planned sources; nothing has been
        retrieved yet.
      </p>
    </details>
  );
}
