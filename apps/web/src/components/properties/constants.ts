import type { AreaUnit } from "@niveshghar/api/preferences";

import type { Inventory, Property } from "./types";

export const TYPE_COLORS: Record<string, string> = {
  "Residential/Group Housing": "#2563eb",
  "Mixed Development": "#9333ea",
  Commercial: "#ea580c",
  "Plotted Development": "#16a34a",
};
export const OTHER_TYPE = "Other";
export const OTHER_COLOR = "#64748b";

export const TYPE_ORDER = [...Object.keys(TYPE_COLORS), OTHER_TYPE];

export const colorFor = (type: string | null) => (type && TYPE_COLORS[type]) || OTHER_COLOR;
export const typeKey = (p: Property) =>
  p.projectType && TYPE_COLORS[p.projectType] ? p.projectType : OTHER_TYPE;
export const colorForKey = (key: string) => TYPE_COLORS[key] ?? OTHER_COLOR;

/** A project with map coordinates. Others still appear in search and lists. */
export const hasLocation = (p: Property): p is Property & { lat: number; lng: number } =>
  p.lat != null && p.lng != null;

export const inr = (n: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

/** Square metres are what GujRERA reports; every other unit is derived from them. */
export const AREA_UNIT_INFO: Record<AreaUnit, { label: string; short: string; perSqm: number; decimals: number }> = {
  sqm: { label: "Square metre", short: "m²", perSqm: 1, decimals: 2 },
  sqft: { label: "Square foot", short: "sq ft", perSqm: 10.7639, decimals: 0 },
  sqyd: { label: "Square yard", short: "sq yd", perSqm: 1.19599, decimals: 1 },
};

/** "1,076 sq ft", or an em dash when there is no area. */
export function formatArea(sqm: number | null, unit: AreaUnit, withUnit = true): string {
  if (sqm == null) return "—";
  const { perSqm, decimals, short } = AREA_UNIT_INFO[unit];
  const text = (sqm * perSqm).toLocaleString("en-IN", { maximumFractionDigits: decimals });
  return withUnit ? `${text} ${short}` : text;
}

/** Compact Indian format: ₹82.8 L, ₹1.2 Cr. */
export function inrCompact(n: number | null): string {
  if (n == null || n <= 0) return "—";
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** Starting price: the lowest positive unit cost, or null when GujRERA lists none. */
export function startingCost(p: Property): number | null {
  const costs = p.costRange.filter((c): c is number => c != null && c > 0);
  return costs.length ? Math.min(...costs) : null;
}

/**
 * Estimated ₹ per unit of area: mid unit cost / mid unit area (area is in m², converted to `unit`).
 * It is an estimate: GujRERA gives only min/max for cost and area, not per-unit pairs.
 */
export function pricePerArea(p: Property, unit: AreaUnit): number | null {
  const [c1, c2] = p.costRange;
  const [a1, a2] = p.areaRange;
  if (!(c1 && c2 && a1 && a2) || c1 <= 0 || c2 <= 0 || a1 <= 0 || a2 <= 0) return null;
  return Math.round((c1 + c2) / 2 / (((a1 + a2) / 2) * AREA_UNIT_INFO[unit].perSqm));
}

/** Ordering by price per area is the same in every unit, so sorting always uses sq ft. */
export const pricePerSqft = (p: Property) => pricePerArea(p, "sqft");

export type SortKey =
  | "relevance"
  | "cost-asc"
  | "cost-desc"
  | "ppsf-asc"
  | "ppsf-desc"
  | "sold-desc"
  | "sold-asc";

/** Projects listed at a time in the sidebar; "Show more" adds this many again. */
export const PAGE_SIZE = 50;

export const sortOptions = (unit: AreaUnit, searching = false): { value: SortKey; label: string }[] => [
  { value: "relevance", label: searching ? "Best match" : "Default" },
  { value: "cost-asc", label: "Cost: low to high" },
  { value: "cost-desc", label: "Cost: high to low" },
  { value: "ppsf-asc", label: `₹/${AREA_UNIT_INFO[unit].short}: low to high` },
  { value: "ppsf-desc", label: `₹/${AREA_UNIT_INFO[unit].short}: high to low` },
  { value: "sold-desc", label: "Units sold: high to low" },
  { value: "sold-asc", label: "Units sold: low to high" },
];

export type InventoryMap = Record<string, Inventory>;

/** Share of units booked, 0-100, or null when no inventory data or no units. */
export function soldPercent(inv: Inventory | undefined): number | null {
  if (!inv || inv.total <= 0) return null;
  return Math.round((inv.booked / inv.total) * 100);
}

/** True when the project has unit data and no unbooked units are left. */
export function isFullyBooked(inv: Inventory | undefined): boolean {
  return !!inv && inv.total > 0 && inv.unbooked === 0;
}

export type Recency = "all" | "recent";
/** "Recent" means the promoter's latest RERA filing is from 2025 or later. */
export const RECENT_FROM = "2025-01-01";

/** True when unit data exists and was last updated on RERA in 2025 or later. */
export function isRecent(inv: Inventory | undefined): boolean {
  return !!inv?.asOf && inv.asOf >= RECENT_FROM;
}

/** "7 Jul 2025" */
export function formatAsOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Whole months between the ISO date and now. */
export function monthsSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / (30.44 * 24 * 3600 * 1000)));
}

export const STALE_AFTER_MONTHS = 12;
/** No RERA update for this long is flagged in red in the map preview. */
export const OVERDUE_AFTER_MONTHS = 24;

/** Returns a sorted copy. Projects without the sort value always go last. */
export function sortProperties(list: Property[], key: SortKey, inventory: InventoryMap): Property[] {
  if (key === "relevance") return list;
  const by: (p: Property) => number | null = key.startsWith("cost")
    ? startingCost
    : key.startsWith("ppsf")
      ? pricePerSqft
      : (p) => soldPercent(inventory[p.id]);
  const dir = key.endsWith("asc") ? 1 : -1;
  return [...list].sort((a, b) => {
    const x = by(a);
    const y = by(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (x - y) * dir;
  });
}
