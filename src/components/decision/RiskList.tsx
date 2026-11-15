import { MissingBadge } from "@/components/decision/DataBadges";
import { Icon } from "@/components/ui/Icon";
import { RiskIndicator } from "@/components/ui/RiskIndicator";
import type { RiskGap, Severity } from "@/types/decision";

const rank: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

function RiskItem({ item, open = false }: { item: RiskGap; open?: boolean }) {
  return (
    <details open={open} className="group neu-inset px-4 py-3">
      <summary className="focus-ring flex cursor-pointer list-none items-start gap-3 rounded-md [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-ink">{item.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <RiskIndicator severity={item.severity} prefix={item.kind === "risk" ? "Risk" : undefined} />
            {item.kind === "data_gap" && <MissingBadge>Data gap</MissingBadge>}
          </span>
        </span>
        <Icon name="chevron-down" className="mt-1 h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-ink-soft">
        <p>{item.body}</p>
        <p>
          <span className="font-medium text-ink">Next: </span>
          {item.nextStep}
        </p>
      </div>
    </details>
  );
}

/**
 * Risks and data gaps ordered by severity, with progressive disclosure:
 * high-severity items are listed first, the rest sit behind one "show more" control.
 * Each item opens for the evidence and the next step. Severity is a meter plus a word, never a stack of badges.
 */
export function RiskList({ items, visible = 2 }: { items: RiskGap[]; visible?: number }) {
  const sorted = [...items].sort((a, b) => rank[a.severity] - rank[b.severity]);
  const head = sorted.slice(0, visible);
  const rest = sorted.slice(visible);
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {head.map((r) => (
          <li key={r.id}>
            <RiskItem item={r} />
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="group">
          <summary className="focus-ring neu-interactive inline-flex cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] text-ink-soft [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {rest.length} more</span>
            <span className="hidden group-open:inline">Show fewer</span>
            <Icon name="chevron-down" className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-3 space-y-3">
            {rest.map((r) => (
              <li key={r.id}>
                <RiskItem item={r} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
