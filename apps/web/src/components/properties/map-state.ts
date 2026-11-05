import { z } from "zod";

import { sortOptions, type SortKey, TYPE_ORDER } from "./constants";

const KEY = "niveshghar:map-state";

const mapView = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  zoom: z.number().min(0).max(19),
});
export type MapView = z.infer<typeof mapView>;

const slot = z.object({ view: mapView.optional(), selectedId: z.number().int().positive().nullable().optional() });
type Slot = z.infer<typeof slot>;

const filters = z.object({
  collapsed: z.boolean(),
  hideFullyBooked: z.boolean(),
  recency: z.enum(["all", "recent"]),
  sort: z.enum(sortOptions("sqm").map((o) => o.value) as [SortKey, ...SortKey[]]),
  hiddenTypes: z.array(z.string()).transform((types) => types.filter((t) => TYPE_ORDER.includes(t))),
});
export type MapFilters = z.infer<typeof filters>;

const DEFAULT_FILTERS: MapFilters = {
  collapsed: false,
  hideFullyBooked: true,
  recency: "all",
  sort: "relevance",
  hiddenTypes: [],
};

// Only the latest search is kept, so old queries do not pile up in the browser.
const stored = z.object({
  all: slot.optional(),
  saved: slot.optional(),
  search: slot.extend({ scope: z.string() }).optional(),
  filters: filters.optional(),
});
type Stored = z.infer<typeof stored>;

function load(): Stored {
  try {
    const parsed = stored.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function save(next: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked or full: the map still works, it just will not be remembered.
  }
}

/** `all` is the whole map, `saved` the Saved tab, and anything else one search. */
export function scopeFor(mode: "map" | "saved", q: string): string {
  if (mode === "saved") return "saved";
  return q ? `q:${q}` : "all";
}

export function readSlot(scope: string): Slot {
  const s = load();
  if (scope === "all" || scope === "saved") return s[scope] ?? {};
  return s.search?.scope === scope ? s.search : {};
}

export function patchSlot(scope: string, patch: Slot) {
  const s = load();
  const next = { ...readSlot(scope), ...patch };
  save(scope === "all" || scope === "saved" ? { ...s, [scope]: next } : { ...s, search: { ...next, scope } });
}

export const readFilters = (): MapFilters => load().filters ?? DEFAULT_FILTERS;

export const saveFilters = (next: MapFilters) => save({ ...load(), filters: next });
