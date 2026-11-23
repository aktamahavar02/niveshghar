/**
 * Display helpers shared by the web app and the mobile app. Pure functions only: no DOM, no React Native, so
 * both can import them. UI-specific choices (sort labels, page sizes, shortcuts) stay in each app.
 */
import type { AreaUnit } from "../preferences";
import { MAX_RATE_PER_SQM, MIN_RATE_PER_SQM, OTHER_TYPE, type Inventory, type MapProject } from "./types";

export { OTHER_TYPE };

type Priced = Pick<MapProject, "costRange" | "areaRange">;

/** Map and list colour for each GujRERA project type. */
export const TYPE_COLORS: Record<string, string> = {
  "Residential/Group Housing": "#2563eb",
  "Mixed Development": "#9333ea",
  Commercial: "#ea580c",
  "Plotted Development": "#16a34a",
};
export const OTHER_COLOR = "#64748b";
export const TYPE_ORDER = [...Object.keys(TYPE_COLORS), OTHER_TYPE];

/** Short names, for chips and tight layouts. */
export const TYPE_LABELS: Record<string, string> = {
  "Residential/Group Housing": "Residential",
  "Mixed Development": "Mixed",
  Commercial: "Commercial",
  "Plotted Development": "Plots",
};

export const colorFor = (type: string | null) => (type && TYPE_COLORS[type]) || OTHER_COLOR;
export const colorForKey = (key: string) => TYPE_COLORS[key] ?? OTHER_COLOR;

/** A GujRERA file (photo, certificate, document) by its id. */
export const gujreraFileUrl = (uid: string) => `https://gujrera.gujarat.gov.in/vdms/download/${uid}`;

export const inr = (n: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

/** Compact Indian format: ₹82.8 L, ₹1.2 Cr. A no-break space keeps the number and unit on one line. */
export function inrCompact(n: number | null | undefined): string {
  if (n == null || n <= 0) return "—";
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(2)}\u00a0Cr`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)}\u00a0L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

/** Square metres are what GujRERA reports; every other unit is derived from them. */
export const AREA_UNIT_INFO: Record<AreaUnit, { label: string; short: string; perSqm: number; decimals: number }> = {
  sqm: { label: "Square metre", short: "m²", perSqm: 1, decimals: 2 },
  sqft: { label: "Square foot", short: "sq ft", perSqm: 10.7639, decimals: 0 },
  sqyd: { label: "Square yard", short: "sq yd", perSqm: 1.19599, decimals: 1 },
};

/** "1,076 sq ft", or an em dash when there is no area. */
export function formatArea(sqm: number | null | undefined, unit: AreaUnit, withUnit = true): string {
  if (sqm == null) return "—";
  const { perSqm, decimals, short } = AREA_UNIT_INFO[unit];
  const text = (sqm * perSqm).toLocaleString("en-IN", { maximumFractionDigits: decimals });
  return withUnit ? `${text} ${short}` : text;
}

/** Starting price: the lowest positive unit cost, or null when GujRERA lists none. */
export function startingCost(p: Pick<MapProject, "costRange">): number | null {
  const costs = p.costRange.filter((c): c is number => c != null && c > 0);
  return costs.length ? Math.min(...costs) : null;
}

/** "₹45 L – ₹1.2 Cr", one price when they match, or null when GujRERA lists no unit cost. */
export function priceRange(p: Pick<MapProject, "costRange">): string | null {
  const lo = startingCost(p);
  if (lo == null) return null;
  const hi = Math.max(...p.costRange.map((c) => c ?? 0));
  return lo === hi ? inrCompact(lo) : `${inrCompact(lo)} – ${inrCompact(hi)}`;
}

/**
 * Estimated ₹ per unit of area: mid unit cost / mid unit area (area is in m², converted to `unit`).
 * It is an estimate: GujRERA gives only min/max for cost and area, not per-unit pairs.
 */
export function pricePerArea(p: Priced, unit: AreaUnit): number | null {
  const [c1, c2] = p.costRange;
  const [a1, a2] = p.areaRange;
  if (!(c1 && c2 && a1 && a2) || c1 <= 0 || c2 <= 0 || a1 <= 0 || a2 <= 0) return null;
  const perSqm = (c1 + c2) / (a1 + a2);
  if (perSqm < MIN_RATE_PER_SQM || perSqm > MAX_RATE_PER_SQM) return null;
  return Math.round(perSqm / AREA_UNIT_INFO[unit].perSqm);
}

/** Ordering by price per area is the same in every unit, so sorting always uses sq ft. */
export const pricePerSqft = (p: Priced) => pricePerArea(p, "sqft");

/** Share of units booked, 0-100, or null when no inventory data or no units. */
export function soldPercent(inv: Inventory | null | undefined): number | null {
  if (!inv || inv.total <= 0) return null;
  return Math.round((inv.booked / inv.total) * 100);
}

/** "7 Jul 2025" from an ISO date (a timestamp works too); an em dash when missing or unreadable. */
export function formatAsOf(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "—";
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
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

/** Budget choices for the filters, in ₹. */
const LAKH = 100_000;
const CRORE = 10_000_000;
export const BUDGET_STEPS = [
  10 * LAKH,
  20 * LAKH,
  30 * LAKH,
  40 * LAKH,
  50 * LAKH,
  60 * LAKH,
  75 * LAKH,
  CRORE,
  1.5 * CRORE,
  2 * CRORE,
  3 * CRORE,
  5 * CRORE,
  10 * CRORE,
];

/** Size choices for the filters, per unit. */
export const SIZE_STEPS: Record<AreaUnit, number[]> = {
  sqm: [25, 50, 75, 100, 125, 150, 200, 300, 500, 1000],
  sqft: [250, 500, 750, 1000, 1250, 1500, 2000, 3000, 5000, 10000],
  sqyd: [25, 50, 75, 100, 150, 200, 300, 500, 1000],
};

const POSSESSION_YEARS_AHEAD = 5;
/** Possession-by years offered in the filters: this year and the next four. */
export const possessionYears = (now = new Date()) =>
  Array.from({ length: POSSESSION_YEARS_AHEAD }, (_, i) => now.getFullYear() + i);
