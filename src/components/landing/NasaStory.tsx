import { SourceStatusNote } from "@/components/decision/DataBadges";
import { StoryChapter, StoryIntro, type StageId } from "@/components/landing/FieldStory";
import { SectionHeading } from "@/components/landing/SectionHeading";
import type { NasaSource } from "@/types/decision";

/** Source id -> scene layer. The overlay is a conceptual demo, never retrieved data. */
const stageFor: Record<string, StageId> = {
  SMAP: "smap",
  GPM: "gpm",
  POWER: "power",
  HLS_MODIS: "hls",
  ECOSTRESS: "ecostress",
  SRTM: "srtm",
};

/** What the scene is drawing for each layer, in plain language. */
const onScene: Record<string, string> = {
  SMAP: "Big coarse cells: the whole farm sits inside a few pixels. Blue is wetter, sand is drier.",
  GPM: "Rain as soft storm cells, one heavy and one light. It tells you a storm happened, not which field got it.",
  POWER: "An even coarser grid with sun and warmth. One value covers the farm: useful for the season, not for a zone.",
  HLS_MODIS: "A fine mosaic of greenness. Healthy rows show dense green, stressed ones fade towards straw.",
  ECOSTRESS: "Surface heat in medium pixels. Plants that cannot drink enough run hotter than their neighbours.",
  SRTM: "Contour lines and a height tint from the same terrain: water runs downhill and collects in the low edge.",
};

/**
 * Second half of the story: one chapter per NASA layer. Must be rendered inside <FieldStory>, which owns
 * the shared sticky 3D scene and switches its overlay as each chapter scrolls into view.
 */
export function NasaStory({ sources }: { sources: NasaSource[] }) {
  return (
    <section id="nasa-layers" aria-labelledby="nasa-title" className="scroll-section">
      <div className="mx-auto max-w-6xl px-5">
        <StoryIntro>
          <SectionHeading
            id="nasa-title"
            align="left"
            eyebrow="NASA-powered intelligence"
            title="Six NASA layers, each answering a farmer's question"
            intro="These are the datasets VoidHarvest plans to use. No data has been retrieved yet: each view on the farm is a demonstration of how that layer would look."
            className="[&_h2]:text-[30px] md:[&_h2]:text-[38px]"
          />
        </StoryIntro>
        <ol>
          {sources.map((s) => {
            const stage = stageFor[s.id];
            if (!stage) return null;
            return (
              <li key={s.id}>
                <StoryChapter stage={stage}>
                  <h3 className="text-[30px] font-light leading-none tracking-[0.04em] text-ink">{s.name}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-ink-muted">{s.fullName}</p>
                  <p className="mt-5 text-[19px] font-light leading-snug text-ink">{s.farmerQuestion}</p>
                  <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">{onScene[s.id]}</p>
                  <dl className="mt-5 space-y-1.5 text-[13px] text-ink-soft">
                    <div className="flex gap-3">
                      <dt className="w-[4.5rem] shrink-0 text-ink-muted">Measures</dt>
                      <dd>{s.variable}</dd>
                    </div>
                    <div className="flex gap-3">
                      <dt className="w-[4.5rem] shrink-0 text-ink-muted">Detail</dt>
                      <dd>{s.nominalResolution}</dd>
                    </div>
                    <div className="flex gap-3">
                      <dt className="w-[4.5rem] shrink-0 text-ink-muted">Updates</dt>
                      <dd>{s.cadence}</dd>
                    </div>
                  </dl>
                  <div className="mt-4">
                    <SourceStatusNote statuses={s.statuses} />
                  </div>
                </StoryChapter>
              </li>
            );
          })}
        </ol>
        <StoryIntro className="min-h-[24svh] lg:min-h-[30svh]">
          <p className="text-[13.5px] leading-relaxed text-ink-soft">
            Resolutions are nominal product specifications. Satellites see wide areas and the soil surface, which is why
            VoidHarvest pairs them with local readings at 30 cm.
          </p>
        </StoryIntro>
      </div>
    </section>
  );
}
