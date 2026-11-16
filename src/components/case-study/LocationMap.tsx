import { Badge } from "@/components/ui/Badge";
import type { CaseStudyLocation } from "@/types/case-study";

/**
 * Municipality-level OpenStreetMap embed. It frames the Jocotenango area only:
 * there is deliberately NO marker and NO parcel geometry, because the plot
 * location has not been recorded.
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

        <div className="rounded-xl border border-dashed border-sand-400 bg-surface-inset/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-medium text-ink">Parcel boundary</p>
            <Badge tone="muted" className="border-dashed">
              Pending
            </Badge>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{location.note}</p>
          <svg viewBox="0 0 200 90" className="mt-3 h-20 w-full" role="img" aria-label="Placeholder for the parcel boundary">
            <rect x="8" y="8" width="184" height="74" rx="8" fill="none" stroke="#a89c76" strokeWidth="2" strokeDasharray="6 5" />
            <text x="100" y="50" textAnchor="middle" fontSize="12" fill="#6b6653">
              Boundary to be recorded
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}
