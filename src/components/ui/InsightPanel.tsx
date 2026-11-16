import { Icon } from "@/components/ui/Icon";

export interface Insight {
  id: string;
  title: string;
  body: string;
}

/** Static mock of an AI-generated analysis. Clearly labelled as such. */
export function InsightPanel({
  title = "AI insights",
  insights,
}: {
  title?: string;
  insights: Insight[];
}) {
  return (
    <section className="neu-raised p-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="neu-inset flex h-8 w-8 items-center justify-center text-ink">
            <Icon name="spark" className="h-4 w-4" />
          </span>
          <h2 className="text-[15px] font-medium tracking-wide text-ink">{title}</h2>
        </div>
        <span className="rounded-full bg-surface-inset px-2.5 py-0.5 text-[11px] tracking-wide text-ink-muted">
          Generated analysis · static preview
        </span>
      </header>
      <ul className="space-y-3">
        {insights.map((insight) => (
          <li key={insight.id} className="neu-inset px-4 py-3">
            <p className="text-[13.5px] font-medium text-ink">{insight.title}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{insight.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
