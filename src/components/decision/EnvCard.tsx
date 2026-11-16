import type { ReactNode } from "react";
import { DataKindBadge, UncertaintyNote } from "@/components/decision/DataBadges";
import { Sparkline } from "@/components/decision/Sparkline";
import { Disclosure } from "@/components/ui/Disclosure";
import type { EnvObservation, Trend } from "@/types/decision";

const trendText: Record<Trend, string> = {
  rising: "Rising ↑",
  steady: "Steady →",
  falling: "Falling ↓",
};

/**
 * One environment reading, flat: the trend is the hero, the sentence explains it, detail opens on demand.
 * No raised surface: a hairline separates it from its neighbours. Source is a small icon with a tooltip.
 */
export function EnvCard({ obs, action }: { obs: EnvObservation; /** e.g. a "Show on farm" button. */ action?: ReactNode }) {
  return (
    <article aria-labelledby={`${obs.id}-title`} className="flex flex-col border-t border-sand-300/70 pt-5">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 id={`${obs.id}-title`} className="text-[16px] font-medium tracking-wide text-ink">
            {obs.title}
          </h3>
          <p className="text-[12.5px] text-ink-muted">{obs.metric}</p>
        </div>
        <DataKindBadge kind={obs.source.badge} detail={obs.source.label} />
      </header>

      <div className="mt-3 flex items-end justify-between gap-4">
        <p className="text-[32px] font-light leading-none tracking-wide text-ink">
          {obs.value}
          <span className="ml-1.5 text-[14px] text-ink-soft">{obs.unit}</span>
        </p>
        <div className="w-32 shrink-0 sm:w-40">
          <Sparkline values={obs.series} area className="h-12 w-full" />
          <p className="mt-0.5 text-right text-[11.5px] font-medium text-ink-soft">{trendText[obs.trend]}</p>
        </div>
      </div>
      <p className="mt-1 text-[11.5px] text-ink-muted">{obs.seriesLabel}</p>

      <p className="mt-3 text-[14px] leading-relaxed text-ink">{obs.meaning}</p>

      {action && <div className="mt-3">{action}</div>}

      <Disclosure title="What to do and how sure we are" bare className="mt-2">
        <p>
          <span className="font-medium text-ink">What to do: </span>
          {obs.suggestion}
        </p>
        <p className="mt-2 text-[12.5px] text-ink-muted">Source: {obs.source.label}</p>
        <UncertaintyNote uncertainty={obs.uncertainty} unit={obs.unit} className="mt-2" />
      </Disclosure>
    </article>
  );
}
