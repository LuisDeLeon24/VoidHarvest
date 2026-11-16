import type { Metadata } from "next";
import Link from "next/link";
import { DataKindBadge, UncertaintyNote } from "@/components/decision/DataBadges";
import { FarmScenePanel } from "@/components/decision/FarmScenePanel";
import { OverviewFarmHeader } from "@/components/decision/OverviewFarmHeader";
import { RiskList } from "@/components/decision/RiskList";
import { Sparkline } from "@/components/decision/Sparkline";
import { ButtonLink } from "@/components/ui/Button";
import { CardHeader } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { InformationPanel } from "@/components/ui/InformationPanel";
import { MetricStrip } from "@/components/ui/MetricStrip";
import { SectionHeader } from "@/components/ui/SectionHeader";
import {
  getEnvObservations,
  getExplanations,
  getFieldZones,
  getPlantingWindows,
  getRisksAndGaps,
  getRotationScenarios,
  getScenarioRanking,
} from "@/lib/data/client";
import { defaultPriorityOrder, priorityLabels } from "@/lib/demo/rankScenarios";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Farm Intelligence" };

const furtherLinks = [
  { href: "/app/rotations", label: "All rotations" },
  { href: "/app/rotations/compare", label: "Compare by priority" },
  { href: "/app/environment", label: "Environment" },
  { href: "/app/zones", label: "Field zones" },
  { href: "/app/calendar", label: "Planting calendar" },
];

const trendWord = { rising: "Rising", steady: "Steady", falling: "Falling" } as const;

export default async function FarmIntelligencePage() {
  const [scenarios, ranking, zones, env, windows, risks, explanations] = await Promise.all([
    getRotationScenarios(),
    getScenarioRanking(defaultPriorityOrder),
    getFieldZones(),
    getEnvObservations(),
    getPlantingWindows(),
    getRisksAndGaps(),
    getExplanations(),
  ]);

  const top = ranking.ranked[0];
  const topScenario = scenarios.find((s) => s.id === top.scenarioId)!;
  const topWindow = windows.find((w) => w.scenarioId === top.scenarioId);
  const driest = [...zones].sort((a, b) => b.stress.stressIndex - a.stress.stressIndex)[0];
  const plannedReadings = zones.reduce((n, z) => n + z.points.length * 2, 0);
  const localReadings = zones.reduce(
    (n, z) =>
      n +
      z.points.filter((p) => p.surface.localMoisturePct !== null).length +
      z.points.filter((p) => p.deep.localMoisturePct !== null).length,
    0,
  );
  const soilMoisture = env.find((e) => e.theme === "soil_moisture");
  const firstPriority = priorityLabels[ranking.priorities.order[0]].toLowerCase();

  return (
    <>
      <OverviewFarmHeader />

      {/* 2. Panorama: the whole farm, full width, before anything else on the page */}
      <section aria-label="Farm terrain panorama" className="mb-8">
        <FarmScenePanel />
      </section>

      {/* 3. Suggested strategy + CTAs: flat, set apart by hairlines instead of a raised card */}
      <section aria-label="Suggested strategy" className="mb-10">
        <div className="grid gap-6 border-y border-sand-300/70 py-7 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Suggested strategy</p>
            <h2 className="mt-2 text-[26px] font-light leading-tight tracking-wide text-ink">{topScenario.name}</h2>
            <p className="mt-1 text-[14px] text-ink-soft">{topScenario.tagline}</p>

            <p className="mt-4 text-[13.5px] leading-relaxed text-ink-soft">
              With <span className="font-medium text-ink">{firstPriority}</span> as your first priority, this strategy scores
              highest in the demonstration ranking.
            </p>
            <UncertaintyNote uncertainty={topScenario.uncertainty} className="mt-3" />
          </div>

          <div className="flex flex-col">
            <dl className="grid grid-cols-2 gap-6">
              <div>
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">Water stress</dt>
                <dd className="mt-1 text-[22px] font-light text-ink">{topScenario.results.droughtStressDays} days</dd>
              </div>
              <div>
                <dt className="text-[11.5px] uppercase tracking-[0.08em] text-ink-muted">Soil health</dt>
                <dd className="mt-1 text-[20px] font-light text-ink">{topScenario.sustainability.soilHealthIndex} / 100</dd>
              </div>
            </dl>

            {topWindow && (
              <p className="mt-4 text-[13.5px] text-ink-soft">
                Planting window for {topWindow.crop.toLowerCase()}: <span className="font-medium text-ink">{topWindow.bestWindow}</span>
              </p>
            )}

            <div className="mt-auto flex flex-wrap gap-3 pt-5">
              <ButtonLink href="/app/rotations">See all strategies</ButtonLink>
              <ButtonLink href="/app/rotations/compare" variant="secondary">
                Change priorities
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key figures: one flat strip instead of four raised cards */}
      <section aria-label="Key figures" className="mb-10">
        <MetricStrip
          label="Key figures"
          items={[
            {
              label: "Top-soil moisture",
              value: soilMoisture ? String(soilMoisture.value) : "—",
              unit: "% sat.",
              tone: "warn",
              hint: soilMoisture ? `${trendWord[soilMoisture.trend]} this week` : undefined,
              footer: <DataKindBadge kind="satellite" detail={soilMoisture?.source.label} />,
            },
            {
              label: "Highest water stress",
              value: driest.name,
              tone: "bad",
              hint: `${Math.round(driest.stress.stressIndex * 100)} / 100`,
              footer: <DataKindBadge kind="model" />,
            },
            {
              label: "Best planting window",
              value: topWindow ? topWindow.bestWindow.split(" to ")[0] : "—",
              hint: topWindow ? `${topWindow.crop} · ${topWindow.bestWindow}` : undefined,
            },
            {
              label: "Local readings",
              value: `${localReadings} / ${plannedReadings}`,
              tone: localReadings === 0 ? "warn" : "good",
              hint: "Surface and 30 cm",
              footer: localReadings === 0 ? <DataKindBadge kind="pending" /> : undefined,
            },
          ]}
        />
      </section>

      {/* 5. Environment insights and risks */}
      <div className="mb-10 grid gap-10 lg:grid-cols-[1.15fr_1fr]">
        <section aria-label="Environment at a glance">
          <CardHeader
            title="Environment at a glance"
            subtitle="The four themes that move your decision most"
            action={
              <Link href="/app/environment" className="focus-ring inline-flex items-center gap-1 rounded-sm text-[13px] text-ink hover:underline">
                All themes <Icon name="arrow-right" className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <ul className="divide-y divide-sand-300/70 border-y border-sand-300/70">
            {env.slice(0, 4).map((e) => (
              <li key={e.id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
                    {e.title}
                    <DataKindBadge kind={e.source.badge} detail={e.source.label} />
                  </p>
                  <p className="truncate text-[12.5px] text-ink-soft">{e.meaning}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[20px] font-light leading-none text-ink">
                    {e.value}
                    <span className="ml-1 text-[12px] text-ink-soft">{e.unit}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-end gap-2">
                    <Sparkline values={e.series} className="h-6 w-16" />
                    <span className="text-[11.5px] text-ink-muted">{trendWord[e.trend]}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Risks and data gaps">
          <CardHeader title="Risks and data gaps" subtitle="Most severe first. Open one for the evidence and next step." />
          <RiskList items={risks} />
        </section>
      </div>

      {/* 6. Subtle further links and reading help */}
      <section aria-labelledby="explain-title" className="mb-8">
        <SectionHeader id="explain-title" title="How to read this" />
        <div className="grid gap-3 md:grid-cols-2">
          {explanations.map((x) => (
            <InformationPanel key={x.id} title={x.title}>
              {x.body}
            </InformationPanel>
          ))}
        </div>
      </section>

      <nav aria-label="Further reading" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-soft">
        <span className="text-ink-muted">Go deeper:</span>
        {furtherLinks.map((l) => (
          <Link key={l.href} href={l.href} className="focus-ring rounded-sm underline-offset-4 hover:text-ink hover:underline">
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
