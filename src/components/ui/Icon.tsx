import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "home"
  | "profitability"
  | "metrics"
  | "farms"
  | "plus"
  | "plants"
  | "erosion"
  | "irrigation"
  | "iso"
  | "gap"
  | "traceability"
  | "quality"
  | "catalogs"
  | "user"
  | "search"
  | "check"
  | "alert"
  | "spark"
  | "arrow-right"
  | "menu"
  | "close"
  | "overview"
  | "rotation"
  | "compare"
  | "environment"
  | "zones"
  | "calendar"
  | "chevron-down"
  | "layers"
  | "satellite"
  | "sensor"
  | "model"
  | "pending"
  | "info"
  | "sidebar-collapse"
  | "sidebar-expand"
  | "mill"
  | "arrow-up-right"
  | "leaf"
  | "reset"
  | "play"
  | "pause"
  | "cube"
  | "pencil"
  | "grip";

const paths: Record<IconName, ReactNode> = {
  home: <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5" />,
  profitability: (
    <>
      <ellipse cx="10" cy="6.5" rx="6" ry="2.5" />
      <path d="M4 6.5v4c0 1.4 2.7 2.5 6 2.5M4 10.5v4c0 1.4 2.7 2.5 6 2.5" />
      <circle cx="16.5" cy="15.5" r="4.5" />
    </>
  ),
  metrics: <path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6M20 16V6" />,
  farms: <path d="M3 8.5 9 5l6 3 6-3v10.5L15 19l-6-3-6 3zM9 5v11M15 8v11" />,
  plus: <path d="M12 5v14M5 12h14" />,
  plants: <path d="M12 21v-9M12 12c0-4 2.5-6.5 7-7 0 4.5-2.5 7-7 7zM12 15c0-3-2-5-6-5.5 0 3.5 2 5.5 6 5.5z" />,
  erosion: <path d="M3 19 9 8l4 6 2.5-4L21 19zM4 21.5c2-1 4-1 6 0s4 1 6 0 3-1 4-.5" />,
  irrigation: <path d="M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.300 6-10.500 6-10.500zM9.500 14.500a2.700 2.700 0 0 0 2.500 2.700" />,
  iso: <path d="M12 3 4.500 6v5.500c0 4.500 3 8 7.500 9.500 4.500-1.500 7.500-5 7.500-9.500V6zM8.500 12l2.500 2.500 4.500-5" />,
  gap: <path d="M6 3.500h9l3 3V20.500H6zM15 3.500v3h3M9 11.500l1.500 1.500 3-3M9 16.500h6" />,
  traceability: <path d="M5 6.500a2 2 0 1 0 0 .01M19 17.500a2 2 0 1 0 0 .01M7 6.500h6a3 3 0 0 1 0 6h-2a3 3 0 0 0 0 6h6" />,
  quality: <path d="M9 3.500h6M10 3.500v6L5 19a1.500 1.500 0 0 0 1.300 2h11.400A1.500 1.500 0 0 0 19 19l-5-9.500v-6M7.500 15.500h9" />,
  catalogs: <path d="M5 4.500h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8.500h5" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  alert: <path d="M12 4 2.500 20h19zM12 10v4.500M12 17.300v.2" />,
  spark: <path d="M3 17l5-6 4 4 8-9" />,
  "arrow-right": <path d="M5 12h14M13 6l6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  overview: <path d="M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z" />,
  rotation: <path d="M20 12a8 8 0 0 1-14 5.300M4 12a8 8 0 0 1 14-5.300M18 3v4h-4M6 21v-4h4" />,
  compare: <path d="M8 4v16M16 4v16M4 8h8M12 16h8" />,
  environment: <path d="M12 3v2M4.500 7 6 8.500M19.500 7 18 8.500M7 17a5 5 0 1 1 9.600-2H17a3 3 0 0 1 0 6H8a3 3 0 0 1-1-4z" />,
  zones: <path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h4v6H4zM10 13h10v6H10z" />,
  calendar: <path d="M5 6h14v14H5zM5 10h14M9 3.500v4M15 3.500v4M9 14h2M13 14h2M9 17h2" />,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  layers: <path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" />,
  satellite: <path d="m13 7 4 4-6 6-4-4zM17 3l4 4-2 2-4-4zM3 17l4 4 2-2-4-4zM9.500 14.500 12 12M15 15c1 .8 2 .8 3 0" />,
  sensor: <path d="M12 21v-9M8 12h8M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 21h14" />,
  model: <path d="M4 18c3 0 3-12 6-12s3 12 6 12 2-6 4-6M4 21h16" />,
  pending: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.500V12l3 2" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.700v.2" />,
  "sidebar-collapse": <path d="M4 5h16v14H4zM9 5v14M16 10l-2 2 2 2" />,
  "sidebar-expand": <path d="M4 5h16v14H4zM9 5v14M14 10l2 2-2 2" />,
  mill: <path d="M4 20V10l5 3V10l5 3V6h6v14zM8 20v-3M13 20v-3M17 20v-3" />,
  "arrow-up-right": <path d="M7 17 17 7M9 7h8v8" />,
  leaf: <path d="M5 19c0-8 4-13 14-14 0 9-4 14-12 14M5 19l7-7" />,
  /** RotateCcw */
  reset: <path d="M3.500 12a8.500 8.500 0 1 0 2.600-6.100L3.500 8.500M3.500 3.500v5h5" />,
  play: <path d="M7.500 4.500v15l12-7.500z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  cube: <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12 4 7.500" />,
  pencil: <path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500l3.500 3.500" />,
  grip: (
    <>
      <circle cx="9" cy="7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="17" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="17" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
};

export function Icon({
  name,
  className,
  ...props
}: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-5 w-5"}
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

/** Filled coin stack used on the Profitability module card (mockup style). */
export function CoinStackIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className ?? "h-14 w-14"}>
      <g fill="#E07B00">
        <path d="M10 18c0-4.400 8.500-8 19-8s19 3.600 19 8v26c0 4.400-8.500 8-19 8s-19-3.600-19-8z" />
      </g>
      <g fill="#C45F00">
        <path d="M10 30c0 4.400 8.500 8 19 8s19-3.600 19-8v6c0 4.400-8.500 8-19 8s-19-3.600-19-8z" />
      </g>
      <ellipse cx="29" cy="18" rx="19" ry="8" fill="#F29A1F" />
      <ellipse cx="29" cy="18" rx="12" ry="4.600" fill="#FFB347" />
      <path d="M29 13.400c-6.600 0-12 2-12 4.600s5.400 4.600 12 4.600z" fill="#FFCB7A" />
      <circle cx="44" cy="42" r="14" fill="#C45F00" />
      <circle cx="44" cy="42" r="11.500" fill="#FFA73A" />
      <circle cx="44" cy="42" r="7.500" fill="#FFB95C" />
    </svg>
  );
}

export function AvatarSilhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className ?? "h-8 w-8"}>
      <ellipse cx="16" cy="9" rx="5.500" ry="6.500" fill="currentColor" />
      <path d="M3 30c0-7 5.500-11 13-11s13 4 13 11z" fill="currentColor" />
    </svg>
  );
}
