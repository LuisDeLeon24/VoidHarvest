import { cn } from "@/lib/utils";

/* Lightweight SVG/HTML charts. No client JS needed. */

export const chartColors = {
  ink: "#3b372c",
  harvest: "#d9780f",
  harvestSoft: "#f2b66c",
  leaf: "#5f8f58",
  river: "#5b7fe0",
  crimson: "#b03a48",
  sand: "#c8bd99",
  sandDark: "#857a58",
};

export function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const f = value / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * base;
}

interface Series {
  name: string;
  color: string;
  values: number[];
}

function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-soft">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

export function BarChart({
  labels,
  series,
  height = 200,
  format = (v) => String(v),
  referenceLine,
  referenceLabel,
  labelEvery = 1,
  className,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  format?: (v: number) => string;
  referenceLine?: number;
  referenceLabel?: string;
  labelEvery?: number;
  className?: string;
}) {
  const width = 640;
  const pad = { top: 12, right: 8, bottom: 26, left: 46 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values), referenceLine ?? 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const groupW = innerW / labels.length;
  const barW = Math.min(26, (groupW * 0.72) / series.length);

  return (
    <div className={className}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Bar chart">
        {ticks.map((t) => {
          const y = pad.top + innerH - (t / max) * innerH;
          return (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#ece6d4" strokeWidth={1} />
              <text x={pad.left - 6} y={y + 3.5} textAnchor="end" fontSize={10} fill="#8a8574">
                {format(t)}
              </text>
            </g>
          );
        })}
        {labels.map((label, i) => {
          const cx = pad.left + groupW * i + groupW / 2;
          const startX = cx - (barW * series.length) / 2;
          return (
            <g key={`${label}-${i}`}>
              {series.map((s, si) => {
                const h = (s.values[i] / max) * innerH;
                return (
                  <rect
                    key={s.name}
                    x={startX + si * barW}
                    y={pad.top + innerH - h}
                    width={barW - 2}
                    height={Math.max(h, 0)}
                    rx={2}
                    fill={s.color}
                  >
                    <title>{`${label} · ${s.name}: ${format(s.values[i])}`}</title>
                  </rect>
                );
              })}
              {i % labelEvery === 0 && (
                <text x={cx} y={height - 8} textAnchor="middle" fontSize={10} fill="#8a8574">
                  {label}
                </text>
              )}
            </g>
          );
        })}
        {referenceLine !== undefined && (
          <g>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={pad.top + innerH - (referenceLine / max) * innerH}
              y2={pad.top + innerH - (referenceLine / max) * innerH}
              stroke={chartColors.crimson}
              strokeDasharray="5 4"
              strokeWidth={1.2}
            />
            {referenceLabel && (
              <text
                x={width - pad.right}
                y={pad.top + innerH - (referenceLine / max) * innerH - 4}
                textAnchor="end"
                fontSize={10}
                fill={chartColors.crimson}
              >
                {referenceLabel}
              </text>
            )}
          </g>
        )}
      </svg>
      {series.length > 1 && <Legend series={series} />}
    </div>
  );
}

export function LineChart({
  labels,
  series,
  height = 200,
  yMin,
  yMax,
  format = (v) => String(v),
  labelEvery = 1,
  referenceLine,
  referenceLabel,
  className,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  yMin?: number;
  yMax?: number;
  format?: (v: number) => string;
  labelEvery?: number;
  referenceLine?: number;
  referenceLabel?: string;
  className?: string;
}) {
  const width = 640;
  const pad = { top: 12, right: 10, bottom: 26, left: 46 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const all = series.flatMap((s) => s.values);
  const min = yMin ?? Math.floor(Math.min(...all) * 10) / 10;
  const max = yMax ?? Math.ceil(Math.max(...all, referenceLine ?? -Infinity) * 10) / 10;
  const span = max - min || 1;
  const x = (i: number) => pad.left + (labels.length === 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
  const y = (v: number) => pad.top + innerH - ((v - min) / span) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + t * span);

  return (
    <div className={className}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Line chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#ece6d4" />
            <text x={pad.left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill="#8a8574">
              {format(t)}
            </text>
          </g>
        ))}
        {labels.map(
          (label, i) =>
            i % labelEvery === 0 && (
              <text key={`${label}-${i}`} x={x(i)} y={height - 8} textAnchor="middle" fontSize={10} fill="#8a8574">
                {label}
              </text>
            ),
        )}
        {referenceLine !== undefined && (
          <g>
            <line x1={pad.left} x2={width - pad.right} y1={y(referenceLine)} y2={y(referenceLine)} stroke={chartColors.crimson} strokeDasharray="5 4" strokeWidth={1.2} />
            {referenceLabel && (
              <text x={width - pad.right} y={y(referenceLine) - 4} textAnchor="end" fontSize={10} fill={chartColors.crimson}>
                {referenceLabel}
              </text>
            )}
          </g>
        )}
        {series.map((s) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
            />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={2.4} fill="#fff" stroke={s.color} strokeWidth={1.4}>
                <title>{`${labels[i]} · ${s.name}: ${format(v)}`}</title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      {series.length > 1 && <Legend series={series} />}
    </div>
  );
}

export function HBarList({
  items,
  format = (v) => String(v),
  color = chartColors.harvest,
  max,
  className,
}: {
  items: Array<{ label: string; value: number; note?: string; color?: string }>;
  format?: (v: number) => string;
  color?: string;
  max?: number;
  className?: string;
}) {
  const top = max ?? Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className={cn("space-y-2.5", className)}>
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="truncate text-ink-soft">{item.label}</span>
            <span className="shrink-0 tabular-nums text-ink">
              {format(item.value)}
              {item.note && <span className="ml-1.5 text-ink-muted">{item.note}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-sand-100">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${Math.max(2, (item.value / top) * 100)}%`,
                background: item.color ?? color,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Donut({
  segments,
  centerValue,
  centerLabel,
  size = 150,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  centerValue?: string;
  centerLabel?: string;
  size?: number;
}) {
  const total = segments.reduce((n, s) => n + s.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const lengths = segments.map((s) => (s.value / total) * c);
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((n, l) => n + l, 0));
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Donut chart">
        <circle cx={70} cy={70} r={r} fill="none" stroke="#f2eddd" strokeWidth={16} />
        {segments.map((s, i) => {
          const len = Math.max(lengths[i] - 1.5, 0);
          return (
            <circle
              key={s.label}
              cx={70}
              cy={70}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={16}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offsets[i]}
              transform="rotate(-90 70 70)"
            >
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          );
        })}
        {centerValue && (
          <text x={70} y={centerLabel ? 68 : 75} textAnchor="middle" fontSize={20} fontWeight={300} fill="#1f1d18">
            {centerValue}
          </text>
        )}
        {centerLabel && (
          <text x={70} y={84} textAnchor="middle" fontSize={9} fill="#8a8574">
            {centerLabel}
          </text>
        )}
      </svg>
      <ul className="min-w-[140px] flex-1 space-y-1.5 text-[12.5px]">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ink-soft">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="tabular-nums text-ink">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline({
  values,
  color = chartColors.harvest,
  width = 90,
  height = 26,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (width - 4) + 2;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}

export function ProgressBar({
  value,
  tone = "harvest",
  className,
}: {
  value: number;
  tone?: "harvest" | "leaf" | "crimson" | "river";
  className?: string;
}) {
  const color = { harvest: "bg-harvest", leaf: "bg-leaf", crimson: "bg-crimson", river: "bg-river" }[tone];
  return (
    <div className={cn("h-2 w-full rounded-full bg-sand-100", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-2 rounded-full", color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
