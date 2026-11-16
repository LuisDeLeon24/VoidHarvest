import { StoryChapter, StoryIntro, type StageId } from "@/components/landing/FieldStory";
import { SectionHeading } from "@/components/landing/SectionHeading";

const steps: ReadonlyArray<{ stage: StageId; title: string; body: string; status: "Demo" | "Planned" | "Planned source" }> = [
  {
    stage: "describe",
    title: "Describe your farm",
    body: "Crop, slope, soil and what you want to protect: water, income or soil.",
    status: "Demo",
  },
  {
    stage: "context",
    title: "Gather NASA context",
    body: "Rain, soil moisture, heat, greenness and slope are meant to arrive from NASA Earth observation layers.",
    status: "Planned source",
  },
  {
    stage: "ground",
    title: "Check the ground",
    body: "Five zones, five points each. Moisture at the surface and at 30 cm shows what satellites cannot.",
    status: "Planned",
  },
  {
    stage: "compare",
    title: "Compare rotations",
    body: "Crop-water results for each strategy are meant to come from a backend model. Today they are shown as a demonstration.",
    status: "Demo",
  },
  {
    stage: "decide",
    title: "Decide and learn",
    body: "Pick a rotation and a planting window, then compare what satellites said with what the ground showed.",
    status: "Planned",
  },
];

/**
 * First half of the story. Must be rendered inside <FieldStory>: the farm on the right (or above, on phones)
 * changes with each step. Steps marked Demo exist as screens; Planned are the next build.
 */
export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-section">
      <div className="mx-auto max-w-6xl px-5">
        <StoryIntro>
          <SectionHeading
            id="how-title"
            align="left"
            eyebrow="How it works"
            title="From satellite context to a decision in five steps"
            intro="Steps marked Demo exist as screens today. Steps marked Planned are the next build."
            className="[&_h2]:text-[30px] md:[&_h2]:text-[38px]"
          />
        </StoryIntro>
        <ol>
          {steps.map((s, i) => (
            <li key={s.stage}>
              <StoryChapter stage={s.stage}>
                <p className="text-[13px] font-medium tabular-nums tracking-[0.2em] text-harvest">
                  {String(i + 1).padStart(2, "0")} / 05
                </p>
                <h3 className="mt-3 text-[28px] font-light leading-tight text-ink">{s.title}</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">{s.body}</p>
                <p className="mt-5 flex items-center gap-2 text-[12px] font-medium text-ink-muted">
                  <span
                    aria-hidden="true"
                    className={s.status === "Demo" ? "h-2 w-2 rounded-full bg-harvest" : "h-2 w-2 rounded-full bg-river"}
                  />
                  {s.status}
                </p>
              </StoryChapter>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
