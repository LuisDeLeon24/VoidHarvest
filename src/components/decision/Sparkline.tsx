import { useId } from "react";

/**
 * Tiny SVG trend line. Decorative: the value and trend are always in text beside it.
 * `area` adds a soft fill under the line for the larger chart on Environment cards.
 */
export function Sparkline({
  values,
  className,
  stroke = "#3e6b45",
  area = false,
}: {
  values: number[];
  className?: string;
  stroke?: string;
  area?: boolean;
}) {
  const gid = useId();
  if (values.length < 2) return null;
  const w = 120;
  const h = 36;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });
  const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className ?? "h-9 w-28"}
      preserveAspectRatio={area ? "none" : undefined}
      aria-hidden="true"
      focusable="false"
    >
      {area && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L${pts[pts.length - 1][0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z`} fill={`url(#${gid})`} />
        </>
      )}
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={area ? 1.6 : 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {!area && <circle cx={last[0]} cy={last[1]} r={3} fill={stroke} />}
    </svg>
  );
}
