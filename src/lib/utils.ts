export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const numberFormats = new Map<number, Intl.NumberFormat>();

function getFormat(digits: number) {
  let fmt = numberFormats.get(digits);
  if (!fmt) {
    fmt = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    numberFormats.set(digits, fmt);
  }
  return fmt;
}

/** Fixed-locale number formatting so server and client output match. */
export function formatNumber(value: number, digits = 0) {
  return getFormat(digits).format(value);
}

/** Guatemalan quetzal, e.g. "Q 1,234,567". */
export function formatQ(value: number, digits = 0) {
  const sign = value < 0 ? "-" : "";
  return `${sign}Q ${getFormat(digits).format(Math.abs(value))}`;
}

/** Compact quetzal, e.g. "Q 12.4M". */
export function formatQCompact(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}Q ${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}Q ${(abs / 1_000).toFixed(0)}K`;
  return `${sign}Q ${abs.toFixed(0)}`;
}

export function formatPct(value: number, digits = 1) {
  return `${getFormat(digits).format(value)}%`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(iso: string) {
  return dateFormat.format(new Date(`${iso}T00:00:00Z`));
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function sum(values: number[]) {
  return values.reduce((total, v) => total + v, 0);
}

export function round(value: number, digits = 0) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
