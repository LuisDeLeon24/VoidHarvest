import type { Metadata } from "next";
import Image from "next/image";
import { CaseSection } from "@/components/case-study/CaseSection";
import { CaseStatusBadge } from "@/components/case-study/CaseStatusBadge";
import { LocationMap } from "@/components/case-study/LocationMap";
import { MeasurementsTable } from "@/components/case-study/MeasurementsTable";
import { MethodologyBlock } from "@/components/case-study/MethodologyBlock";
import { StateNotice } from "@/components/decision/StateNotice";
import { ButtonLink } from "@/components/ui/Button";
import { Table, TableWrap, Td, Th, THead, Tr } from "@/components/ui/Table";
import { getCaseStudy } from "@/lib/data/client";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Case Study · Jocotenango, Sacatepéquez",
  description:
    "Field day at a Jocotenango farm on 15 November 2026: three quadrants, relative soil moisture, infiltration and a qualitative pH screen.",
};

const sections = [
  { id: "overview", label: "Overview" },
  { id: "location", label: "Location" },
  { id: "methodology", label: "Methodology" },
  { id: "measurements", label: "Measurements" },
  { id: "satellite-vs-ground", label: "Satellite vs Ground" },
  { id: "gallery", label: "Gallery" },
  { id: "research", label: "Research" },
  { id: "interview", label: "Interview" },
  { id: "findings", label: "Findings" },
];

export default async function CaseStudyPage() {
  const study = await getCaseStudy();
  const status = study.sectionStatus;

  return (
    <>
      <div className="hero-glow">
        <div className="mx-auto max-w-6xl px-5 py-12 md:py-16">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.2em] text-harvest">Case study</p>
          <h1 className="mt-2 text-[34px] font-light leading-tight tracking-wide text-ink md:text-[44px]">
            {study.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-[14px] text-ink-soft">
            <CaseStatusBadge status={study.status} />
            <span>Field day {formatDate(study.visit.plannedDate)}</span>
            <span aria-hidden="true">·</span>
            <span>{study.visit.note}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 pb-16">
        <nav
          aria-label="Case study sections"
          className="sticky top-16 z-30 -mx-5 mb-2 overflow-x-auto bg-surface-base/95 px-5 shadow-[0_6px_14px_var(--neu-dark-soft)] backdrop-blur"
        >
          <ul className="flex gap-1 py-2">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="focus-ring block whitespace-nowrap rounded-xl px-3 py-1.5 text-[13.5px] text-ink-soft hover:bg-surface-inset/70 hover:text-ink"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <CaseSection id="overview" title="Overview" status={status.overview}>
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <p className="text-[16px] leading-relaxed text-ink-soft">{study.overview}</p>
            <dl className="neu-raised grid grid-cols-2 gap-4 p-5 text-[13.5px]">
              {study.knownFacts.map((f) => (
                <div key={f.label}>
                  <dt className="text-ink-muted">{f.label}</dt>
                  <dd className="mt-0.5 font-medium text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </CaseSection>

        <CaseSection id="location" title="Location" status={status.location}>
          <LocationMap location={study.location} />
        </CaseSection>

        <CaseSection id="methodology" title="Methodology" status={status.methodology}>
          <MethodologyBlock design={study.methodology} />
        </CaseSection>

        <CaseSection id="measurements" title="Measurements" status={status.measurements}>
          <MeasurementsTable design={study.methodology} measurements={study.measurements} />
        </CaseSection>

        <CaseSection id="satellite-vs-ground" title="Satellite vs Ground" status={status.satelliteVsGround}>
          {study.satelliteVsGround.length === 0 ? (
            <StateNotice variant="empty" title="Nothing to compare yet">
              The comparison needs two sets of numbers: ground readings from the visit and satellite values for the
              same dates. Neither exists yet, so no chart or figure is shown.
            </StateNotice>
          ) : (
            <TableWrap>
              <Table className="min-w-[560px]">
                <THead>
                  <tr>
                    <Th>Variable</Th>
                    <Th numeric>Satellite</Th>
                    <Th numeric>Ground</Th>
                    <Th>Source</Th>
                  </tr>
                </THead>
                <tbody>
                  {study.satelliteVsGround.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-medium text-ink">{r.variable}</Td>
                      <Td numeric>{r.satelliteValue === null ? "—" : `${r.satelliteValue} ${r.unit}`}</Td>
                      <Td numeric>{r.groundValue === null ? "—" : `${r.groundValue} ${r.unit}`}</Td>
                      <Td>{r.source}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}        </CaseSection>

        <CaseSection id="gallery" title="Gallery" status={status.gallery}>
          {study.gallery.length === 0 ? (
            <StateNotice variant="empty" title="No photos yet">
              Photos from the field visit will appear here with a caption and the date they were taken.
            </StateNotice>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {study.gallery.map((g) => (
                <li key={g.id}>
                  <figure>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-inset shadow-soft-sm">
                      <Image
                        src={g.src}
                        alt={g.alt}
                        fill
                        sizes="(min-width: 1024px) 480px, 100vw"
                        className={g.id === "map" ? "object-contain" : "object-cover"}
                      />
                    </div>
                    <figcaption className="mt-1.5 text-[13px] text-ink-soft">
                      {g.caption} · {formatDate(g.takenAt)}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          )}        </CaseSection>

        <CaseSection id="research" title="Research in Jocotenango" status={status.research}>
          <p className="max-w-3xl text-[16px] leading-relaxed text-ink-soft">
            The morning in the orchard is one piece of the work. These notes are from building the project and applying
            it in Jocotenango: how the pieces were meant to connect, and a satellite view the team was using. They are
            not readings from the holes.
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {study.research.map((note) => (
              <li key={note.id}>
                <figure>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-inset shadow-soft-sm">
                    <Image
                      src={note.src}
                      alt={note.alt}
                      fill
                      sizes="(min-width: 1024px) 480px, 100vw"
                      className="object-contain"
                    />
                  </div>
                  <figcaption className="mt-1.5 text-[13px] text-ink-soft">
                    {note.caption} · {formatDate(note.takenAt)}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </CaseSection>

        <CaseSection id="interview" title="Interview" status={status.interview}>
          <div className="overflow-hidden rounded-xl bg-black shadow-soft-sm">
            <div className="relative aspect-video">
              <iframe
                className="absolute inset-0 h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${study.interview.youtubeId}`}
                title={study.interview.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
          <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
            {study.interview.title}.{" "}
            <a href={study.interview.url} className="text-harvest underline-offset-2 hover:underline">
              Watch on YouTube
            </a>
          </p>
        </CaseSection>

        <CaseSection id="findings" title="Findings" status={status.findings}>
          {study.findings.length === 0 ? (
            <StateNotice variant="insufficient" title="Findings are pending">
              We will not draw conclusions before there is data. Findings will be published here after the visit and
              the comparison with satellite context, including cases where they disagree.
            </StateNotice>
          ) : (
            <ul className="space-y-4">
              {study.findings.map((f) => (
                <li key={f.id} className="neu-raised p-5">
                  <h3 className="text-[16px] font-medium text-ink">{f.title}</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{f.body}</p>
                  <p className="mt-2 text-[12.5px] capitalize text-ink-muted">Confidence: {f.confidence}</p>
                </li>
              ))}
            </ul>
          )}        </CaseSection>

        <div className="mt-6 flex flex-wrap gap-3 pt-8">
          <ButtonLink href="/app">Explore Platform</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
