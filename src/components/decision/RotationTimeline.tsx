import type { RotationPhase } from "@/types/decision";
import { cn } from "@/lib/utils";

const monthNames = ["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr"];

export function phaseStyle(role: string) {
  if (/bare/i.test(role)) return "bg-crimson-soft text-crimson";
  if (/cover/i.test(role)) return "bg-leaf-soft text-leaf";
  if (/second/i.test(role)) return "bg-river-soft text-[#3856a8]";
  if (/moisture/i.test(role)) return "bg-amber-soft text-[#6d5300]";
  return "bg-harvest-soft text-[#8a4c06]";
}

/**
 * 24-month rotation timeline. The bar is a quick visual; the list under it
 * carries the same information in text, so colour is never the only signal.
 */
export function RotationTimeline({ phases, className }: { phases: RotationPhase[]; className?: string }) {
  return (
    <div className={className}>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px]">
          <div
            aria-hidden="true"
            className="mb-1.5 grid text-[10.5px] text-ink-muted"
            style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <span key={i} className={cn("text-center", i % 12 === 0 && "font-semibold text-ink-soft")}>
                {i % 3 === 0 ? monthNames[i % 12] : ""}
              </span>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="neu-inset grid gap-1 p-1.5"
            style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
          >
            {phases.map((p) => (
              <div
                key={p.id}
                title={`${p.crop} · ${p.period}`}
                className={cn(
                  "flex items-center justify-center truncate rounded-lg px-1 py-2.5 text-center text-[11px] font-medium leading-tight shadow-soft-sm",
                  phaseStyle(p.role),
                )}
                style={{ gridColumn: `${p.startMonth + 1} / span ${p.durationMonths}` }}
              >
                <span className="truncate">{p.crop}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <ol className="mt-3 grid gap-x-6 gap-y-1 text-[12.5px] text-ink-soft sm:grid-cols-2">
        {phases.map((p) => (
          <li key={p.id}>
            <span className="text-ink-muted">{p.period}:</span> <span className="font-medium text-ink">{p.crop}</span>{" "}
            <span>({p.role.toLowerCase()})</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
