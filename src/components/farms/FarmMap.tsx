import { centroid, polygonPoints } from "@/lib/geometry";
import type { Point } from "@/types";

export interface MapZone {
  id: string;
  label: string;
  points: Point[];
  fill: string;
  stroke: string;
  active?: boolean;
  dimmed?: boolean;
}

/**
 * SVG polygon map of a farm: blue outline over a grey base, zones inside.
 * Handlers are optional so the map can render on the server as a thumbnail.
 */
export function FarmMap({
  outline,
  zones,
  onZoneClick,
  onZoneHover,
  showLabels = true,
  className,
  label = "Farm map",
}: {
  outline: Point[];
  zones: MapZone[];
  onZoneClick?: (id: string) => void;
  onZoneHover?: (id: string | null) => void;
  showLabels?: boolean;
  className?: string;
  label?: string;
}) {
  const interactive = Boolean(onZoneClick);
  return (
    <svg
      viewBox="0 0 600 380"
      className={className ?? "w-full"}
      role="img"
      aria-label={label}
    >
      <polygon
        points={polygonPoints(outline)}
        fill="#d9d9d9"
        stroke="#5b7fe0"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      {zones.map((zone) => (
        <g
          key={zone.id}
          opacity={zone.dimmed ? 0.55 : 1}
          onClick={onZoneClick ? () => onZoneClick(zone.id) : undefined}
          onMouseEnter={onZoneHover ? () => onZoneHover(zone.id) : undefined}
          onMouseLeave={onZoneHover ? () => onZoneHover(null) : undefined}
          style={interactive ? { cursor: "pointer" } : undefined}
        >
          <polygon
            points={polygonPoints(zone.points)}
            fill={zone.fill}
            stroke={zone.stroke}
            strokeWidth={zone.active ? 3.5 : 2}
            strokeLinejoin="round"
          />
          {showLabels && (
            <text
              x={centroid(zone.points)[0]}
              y={centroid(zone.points)[1] + 4}
              textAnchor="middle"
              fontSize={13}
              fontWeight={zone.active ? 600 : 400}
              fill="#2a261c"
              style={{ pointerEvents: "none" }}
            >
              {zone.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Muted crop-category palette for zone fills. */
export const categoryFill: Record<string, { fill: string; stroke: string }> = {
  Sugar: { fill: "#cfe3c8", stroke: "#4f7a4a" },
  Grain: { fill: "#f1e2a6", stroke: "#a98a22" },
  Legume: { fill: "#d9e8b8", stroke: "#74902f" },
  "Tree crop": { fill: "#c9d9c0", stroke: "#3f6b45" },
  Fruit: { fill: "#f8d9b0", stroke: "#c2742a" },
  Industrial: { fill: "#d7cdb9", stroke: "#7b6c4a" },
  "Oil crop": { fill: "#f2e0a0", stroke: "#b08d1a" },
  Spice: { fill: "#e5cdd3", stroke: "#8f4b5a" },
};

/** Selected zone highlight, taken from the mockup (pink fill, crimson stroke). */
export const selectedZoneStyle = { fill: "#ffabab", stroke: "#a8234b" };
