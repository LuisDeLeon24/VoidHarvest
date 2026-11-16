import { defaultStress, defaultZones, type Pt, type SceneZone } from "@/components/three/terrain";
import { cn } from "@/lib/utils";

/** Rounded, organic outline through the edge midpoints (no ruler-straight corners). */
function softPath(pts: Pt[]) {
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = "";
  for (let i = 0; i < n; i++) {
    const prev = pts[(i + n - 1) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const a = mid(prev, cur);
    const b = mid(cur, next);
    d += `${i === 0 ? "M" : "L"}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${cur[0].toFixed(1)} ${cur[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

function mix(a: [number, number, number], b: [number, number, number], t: number) {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

const soilMoist: [number, number, number] = [96, 70, 48];
const soilDry: [number, number, number] = [186, 150, 106];
const cropLush: [number, number, number] = [84, 128, 52];
const cropDry: [number, number, number] = [176, 150, 78];

const angles = [3, -5, 0, 11, -8];

/**
 * Static 2D stand-in for the 3D farm: textured grass, furrowed irregular parcels, planted rows.
 * Same zones and stress colours as the 3D scene, no WebGL needed. Conceptual schematic, not a map.
 */
export function SceneFallback({
  className,
  caption = true,
  zones = defaultZones,
  zoneStress = defaultStress,
}: {
  className?: string;
  caption?: boolean;
  zones?: SceneZone[];
  zoneStress?: number[];
}) {
  return (
    <div className={cn("relative flex h-full w-full items-center justify-center overflow-hidden bg-surface-inset", className)}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Conceptual schematic of five farm zones with planted rows"
      >
        <defs>
          <radialGradient id="sf-grass" cx="50%" cy="45%" r="75%">
            <stop offset="0%" stopColor="#9bb066" />
            <stop offset="70%" stopColor="#7c9556" />
            <stop offset="100%" stopColor="#f1ecdc" />
          </radialGradient>
          <filter id="sf-noise" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
            <feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.28  0 0 0 0 0.1  0 0 0 0.35 0" in="n" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <filter id="sf-lift" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0.9" dy="1.1" stdDeviation="1.1" floodColor="#2a2412" floodOpacity="0.35" />
          </filter>
          {zones.map((_, i) => {
            const s = zoneStress[i] ?? 0.4;
            const soil = mix(soilMoist, soilDry, s);
            const crop = mix(cropLush, cropDry, Math.min(1, s * 1.15));
            return (
              <pattern
                key={i}
                id={`sf-rows-${i}`}
                width="2.6"
                height="2.6"
                patternUnits="userSpaceOnUse"
                patternTransform={`rotate(${angles[i % angles.length]})`}
              >
                <rect width="2.6" height="2.6" fill={soil} />
                <rect y="0" width="2.6" height="0.7" fill="#000" opacity="0.14" />
                <rect y="1.3" width="2.6" height="0.45" fill="#fff" opacity="0.08" />
                <path d="M0.2 1.05h0.7M1.2 1.05h0.7M2.2 1.05h0.4" stroke={crop} strokeWidth="0.55" strokeLinecap="round" />
              </pattern>
            );
          })}
        </defs>

        <rect width="100" height="100" fill="url(#sf-grass)" />
        <rect width="100" height="100" fill="#6d8648" filter="url(#sf-noise)" opacity="0.6" />

        {zones.map((z, i) => (
          <path
            key={i}
            d={softPath(z.schematic)}
            fill={`url(#sf-rows-${i})`}
            filter="url(#sf-lift)"
            stroke="#3a2f1c"
            strokeOpacity="0.25"
            strokeWidth="0.35"
          />
        ))}

        {zones.map((z, i) => {
          const cx = z.schematic.reduce((a, p) => a + p[0], 0) / z.schematic.length;
          const cy = z.schematic.reduce((a, p) => a + p[1], 0) / z.schematic.length;
          return (
            <g key={`l${i}`}>
              <rect x={cx - 7} y={cy - 2.6} width="14" height="5.2" rx="2.6" fill="#f6f2e6" opacity="0.92" />
              <text x={cx} y={cy + 1.1} textAnchor="middle" fontSize="3.2" fontWeight="600" fill="#1f1d18">
                Zone {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      {caption && (
        <p className="absolute bottom-3 left-3 rounded-full bg-surface-raised/90 px-3 py-1 text-[11.5px] text-ink-soft">
          2D view · conceptual schematic
        </p>
      )}
    </div>
  );
}
