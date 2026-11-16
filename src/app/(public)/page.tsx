import { Suspense } from "react";
import { CaseStudyTeaser } from "@/components/landing/CaseStudyTeaser";
import { Challenge } from "@/components/landing/Challenge";
import { FieldStory } from "@/components/landing/FieldStory";
import { FinalCta } from "@/components/landing/FinalCta";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { InteractiveExperience } from "@/components/landing/InteractiveExperience";
import { NasaStory } from "@/components/landing/NasaStory";
import { Solution } from "@/components/landing/Solution";
import { getCaseStudy, getNasaSources, getRotationScenarios, getScenarioRanking } from "@/lib/data/client";

async function LiveSolution() {
  const [scenarios, ranking] = await Promise.all([
    getRotationScenarios(),
    getScenarioRanking(["water", "soil", "income"]),
  ]);

  const ranked = ranking.ranked.map((r) => ({
    rank: r.rank,
    score: r.score,
    name: scenarios.find((s) => s.id === r.scenarioId)?.name ?? r.scenarioId,
  }));

  return <Solution ranked={ranked} />;
}

export default async function LandingPage() {
  const [sources, study] = await Promise.all([
    getNasaSources(),
    getCaseStudy(),
  ]);

  return (
    <>
      <Hero />
      <Challenge />
      <Suspense fallback={<Solution ranked={[]} />}>
        <LiveSolution />
      </Suspense>
      {/* How It Works + NASA layers share ONE sticky 3D farm that changes mode as the text scrolls. */}
      <FieldStory>
        <HowItWorks />
        <NasaStory sources={sources} />
      </FieldStory>
      <InteractiveExperience />
      <CaseStudyTeaser study={study} />
      <FinalCta />
    </>
  );
}
