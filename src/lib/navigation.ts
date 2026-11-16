import type { IconName } from "@/components/ui/Icon";

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  description: string;
  /** Only active on an exact pathname match. */
  exact?: boolean;
  /** Pathname prefixes that should not light this item up. */
  excludes?: string[];
}

export interface NavGroup {
  /** Stable id used for the disclosure panel and state. */
  id: string;
  label: string;
  items: NavItem[];
  /** Icon shown when the sidebar is collapsed to icons. */
  icon: IconName;
  /** Collapsed by default unless a child route is active. */
  collapsible?: boolean;
}

/** Decision platform: the six screens a farmer uses first, in reading order. */
export const primaryNav: NavItem[] = [
  { label: "Overview", href: "/app", icon: "overview", exact: true, description: "Farm intelligence summary and top rotation suggestion." },
  { label: "Rotations", href: "/app/rotations", icon: "rotation", excludes: ["/app/rotations/compare"], description: "Three crop rotation strategies with benefits, risks and uncertainty." },
  { label: "Compare", href: "/app/rotations/compare", icon: "compare", description: "Drag your priorities, then compare demonstration strategies side by side." },
  { label: "Environment", href: "/app/environment", icon: "environment", description: "Rain, soil moisture, heat, greenness, stress and slope in plain language." },
  { label: "Field Zones", href: "/app/zones", icon: "zones", description: "Explore parcels in 3D, reshape them in 2D, and see surface and 30 cm readings." },
  { label: "Planting Calendar", href: "/app/calendar", icon: "calendar", description: "Best planting windows by crop and month." },
];

/** Supporting reference: the single session farm and crop catalog. */
export const supportingNav: NavItem[] = [
  { label: "Farm Settings", href: "/app/farm", icon: "farms", excludes: ["/app/farm/setup"], description: "Session farm profile. Reshape parcels in Field Zones." },
  { label: "Plants", href: "/app/plants", icon: "plants", description: "Crop catalog with agronomic parameters." },
];

export const navGroups: NavGroup[] = [
  { id: "decision", label: "Decision platform", icon: "overview", items: primaryNav },
  { id: "supporting", label: "Supporting", icon: "farms", items: supportingNav },
];

export const allNavItems = navGroups.flatMap((g) => g.items);

export function isActive(item: NavItem, pathname: string) {
  if (item.excludes?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** True when any item of a group matches the pathname. */
export function isGroupActive(group: NavGroup, pathname: string) {
  return group.items.some((item) => isActive(item, pathname));
}

/** Public site navigation. */
export const publicNav: Array<{ label: string; href: string }> = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Case Study", href: "/case-study" },
  { label: "Technical Background", href: "/technical-background" },
];
