import type { CaseStudyLocation } from "@/types/case-study";

/**
 * Municipality-level OpenStreetMap embed. It frames the Jocotenango area only.
 * The holes were not surveyed, so the map has no marker and no parcel outline.
 */
export function LocationMap({ location }: { location: CaseStudyLocation }) {
  const [w, s, e, n] = location.mapBbox;
  const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${w}%2C${s}%2C${e}%2C${n}&layer=mapnik`;
  const full = `https://www.openstreetmap.org/#map=14/${location.mapCenter.lat}/${location.mapCenter.lng}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <figure>
        <div className="neu-inset overflow-hidden p-1.5">
          <iframe
            title={`OpenStreetMap view of the ${location.municipality} area, ${location.department}, ${location.country}`}
            src={embed}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="block h-[360px] w-full rounded-lg border-0"
          />
        </div>
        <figcaption className="mt-2 text-[12.5px] leading-snug text-ink-soft">
          General area of {location.municipality} only. No plot is marked.{" "}
          <a
            href={full}
            target="_blank"
            rel="noreferrer noopener"
            className="focus-ring rounded-sm text-ink underline"
          >
            Open in OpenStreetMap
          </a>{" "}
          · © OpenStreetMap contributors
        </figcaption>
      </figure>

      <div className="space-y-4">
        <dl className="neu-raised grid grid-cols-2 gap-3 p-5 text-[13.5px]">
          <div>
            <dt className="text-ink-muted">Municipality</dt>
            <dd className="font-medium text-ink">{location.municipality}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Department</dt>
            <dd className="font-medium text-ink">{location.department}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Country</dt>
            <dd className="font-medium text-ink">{location.country}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Precision</dt>
            <dd className="font-medium capitalize text-ink">{location.precision} level</dd>
          </div>
        </dl>

        <p className="text-[13.5px] leading-relaxed text-ink-soft">{location.note}</p>
      </div>
    </div>
  );
}
