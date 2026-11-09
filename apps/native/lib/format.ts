import type { Inventory, MapProject } from "@niveshghar/api/rera/types";
import { MAX_RATE_PER_SQM, MIN_RATE_PER_SQM } from "@niveshghar/api/rera/types";

/** Same as the web app's apps/web/src/components/properties/constants.ts; keep them in step. */

export const TYPE_COLORS: Record<string, string> = {
  "Residential/Group Housing": "#2563eb",
  "Mixed Development": "#9333ea",
  Commercial: "#ea580c",
  "Plotted Development": "#16a34a",
};
export const OTHER_COLOR = "#64748b";
export const colorFor = (type: string | null) => (type && TYPE_COLORS[type]) || OTHER_COLOR;

/** Short names for the type chips. */
export const TYPE_LABELS: Record<string, string> = {
  "Residential/Group Housing": "Residential",
  "Mixed Development": "Mixed",
  Commercial: "Commercial",
  "Plotted Development": "Plots",
};

/** GujRERA file download, used for photos and documents. */
export const fileUrl = (uid: string) => `https://gujrera.gujarat.gov.in/vdms/download/${uid}`;

/** Compact Indian format: ₹82.8 L, ₹1.2 Cr. */
export function inrCompact(n: number | null | undefined): string {
  if (n == null || n <= 0) return "—";
  if (n >= 1e7) return `₹${+(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** "₹45 L – ₹1.2 Cr", or null when GujRERA lists no unit cost. */
export function priceRange(p: Pick<MapProject, "costRange">): string | null {
  const costs = p.costRange.filter((c): c is number => c != null && c > 0);
  if (!costs.length) return null;
  const lo = Math.min(...costs);
  const hi = Math.max(...costs);
  return lo === hi ? inrCompact(lo) : `${inrCompact(lo)} – ${inrCompact(hi)}`;
}

/** Estimated ₹ per sq ft: mid unit cost / mid unit area. GujRERA gives only min/max, not per-unit pairs. */
export function pricePerSqft(p: Pick<MapProject, "costRange" | "areaRange">): number | null {
  const [c1, c2] = p.costRange;
  const [a1, a2] = p.areaRange;
  if (!(c1 && c2 && a1 && a2) || c1 <= 0 || c2 <= 0 || a1 <= 0 || a2 <= 0) return null;
  const perSqm = (c1 + c2) / (a1 + a2);
  if (perSqm < MIN_RATE_PER_SQM || perSqm > MAX_RATE_PER_SQM) return null;
  return Math.round(perSqm / 10.7639);
}

/** Share of units booked, 0-100, or null when unknown. */
export function soldPercent(inv: Inventory | null | undefined): number | null {
  if (!inv || inv.total <= 0) return null;
  return Math.round((inv.booked / inv.total) * 100);
}

/** "7 Jul 2025" from an ISO date. */
export function formatDate(iso: string | null | undefined): string {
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

/** "1,076 sq ft" from square metres. */
export function sqft(m2: number | null | undefined): string {
  if (m2 == null) return "—";
  return `${Math.round(m2 * 10.7639).toLocaleString("en-IN")} sq ft`;
}
