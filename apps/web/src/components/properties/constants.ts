import type { AreaUnit } from "@niveshghar/api/preferences";
import { AREA_UNIT_INFO, pricePerSqft, soldPercent, startingCost, TYPE_COLORS } from "@niveshghar/api/rera/format";
import { OTHER_TYPE } from "@niveshghar/api/rera/types";

import type { Inventory, Property } from "./types";

// Formatting and pricing helpers are shared with the mobile app; this file adds what only the web uses.
export {
  AREA_UNIT_INFO,
  colorFor,
  colorForKey,
  formatArea,
  formatAsOf,
  inr,
  inrCompact,
  monthsSince,
  OTHER_COLOR,
  OTHER_TYPE,
  pricePerArea,
  pricePerSqft,
  soldPercent,
  startingCost,
  TYPE_COLORS,
  TYPE_ORDER,
} from "@niveshghar/api/rera/format";

export const typeKey = (p: Property) =>
  p.projectType && TYPE_COLORS[p.projectType] ? p.projectType : OTHER_TYPE;

/** A project with map coordinates. Others still appear in search and lists. */
export const hasLocation = (p: Property): p is Property & { lat: number; lng: number } =>
  p.lat != null && p.lng != null;

export type SortKey =
  | "relevance"
  | "cost-asc"
  | "cost-desc"
  | "ppsf-asc"
  | "ppsf-desc"
  | "sold-desc"
  | "sold-asc";

/** Projects the compare page shows side by side. */
export const MAX_COMPARED = 3;

/** From this zoom the map draws each project as its own pin; below it, dots and grouped counts. */
export const PIN_ZOOM = 15;

/** Projects listed at a time in the sidebar; "Show more" adds this many again. */
export const PAGE_SIZE = 50;

/** Offered when a search is empty. */
export const AREA_SHORTCUTS = ["Bopal", "Satellite", "Gota", "Adajan", "Alkapuri", "Kalawad Road"];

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
