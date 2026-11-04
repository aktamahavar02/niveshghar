import type { Property } from "./types";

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

export const inr = (n: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

const SQFT_PER_SQM = 10.7639;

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
 * Estimated ₹ per sq ft: mid unit cost / mid unit area (area is in m², converted to sq ft).
 * It is an estimate: GujRERA gives only min/max for cost and area, not per-unit pairs.
 */
export function pricePerSqft(p: Property): number | null {
  const [c1, c2] = p.costRange;
  const [a1, a2] = p.areaRange;
  if (!(c1 && c2 && a1 && a2) || c1 <= 0 || c2 <= 0 || a1 <= 0 || a2 <= 0) return null;
  return Math.round((c1 + c2) / 2 / ((a1 + a2) / 2) / SQFT_PER_SQM);
}

export type SortKey = "relevance" | "cost-asc" | "cost-desc" | "ppsf-asc" | "ppsf-desc";

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "Default" },
  { value: "cost-asc", label: "Cost: low to high" },
  { value: "cost-desc", label: "Cost: high to low" },
  { value: "ppsf-asc", label: "₹/sq ft: low to high" },
  { value: "ppsf-desc", label: "₹/sq ft: high to low" },
];

/** Returns a sorted copy. Projects without the sort value always go last. */
export function sortProperties(list: Property[], key: SortKey): Property[] {
  if (key === "relevance") return list;
  const by = key.startsWith("cost") ? startingCost : pricePerSqft;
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
