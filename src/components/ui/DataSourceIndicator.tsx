import { useId } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { DataBadge } from "@/types/decision";
import { cn } from "@/lib/utils";

export type SourceKind = Exclude<DataBadge, "pending">;

const meta: Record<SourceKind, { icon: IconName; label: string; tip: string }> = {
  satellite: {
    icon: "satellite",
    label: "Satellite context",
    tip: "Satellite-derived Earth observation context for the farm.",
  },
  local: { icon: "sensor", label: "Local measurement", tip: "Measured on the ground in the field." },
  model: {
    icon: "model",
    label: "Model estimate",
    tip: "Estimate from a crop-water model for this strategy.",
  },
};

/**
 * Discreet provenance: a small icon with a tooltip, not a badge.
 * The tooltip opens on hover and keyboard focus (CSS only). The accessible name carries the full
 * text, so meaning never depends on the icon or on hovering.
 * Use `DataKindBadge` (a visible badge) only for Pending / Missing, which need to be noticed.
 */
export function DataSourceIndicator({
  kind,
  detail,
  className,
}: {
  kind: SourceKind;
  /** Extra provenance text, e.g. "NASA SMAP". */
  detail?: string;
  className?: string;
}) {
  const m = meta[kind];
  const id = useId();
  return (
    <span className={cn("group/tip relative inline-flex align-middle", className)}>
      <button
        type="button"
        aria-describedby={id}
        className="focus-ring neu-raised-sm inline-flex h-6 w-6 items-center justify-center rounded-full! text-ink-soft hover:text-ink"
      >
        <Icon name={m.icon} className="h-3.5 w-3.5" />
        <span className="sr-only">{m.label}</span>
      </button>
      <span
        id={id}
        role="tooltip"
        className="neu-raised pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-56 -translate-x-1/2 rounded-xl! px-3 py-2 text-left text-[12px] font-normal normal-case leading-snug tracking-normal text-ink-soft group-focus-within/tip:block group-hover/tip:block"
      >
        <span className="block font-medium text-ink">{m.label}</span>
        {detail && <span className="block">{detail}</span>}
        <span className="block">{m.tip}</span>
      </span>
    </span>
  );
}
