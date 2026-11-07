import type { PlaceSuggestion } from "@niveshghar/api/rera/types";
import { z } from "zod";

import { sortOptions, type SortKey } from "./constants";
import { EMPTY_FILTERS, filterState } from "./filters";

const KEY = "niveshghar:map-state";

/** A place picked just before opening the map, kept until the map has loaded and can fly there. */
const PENDING_PLACE_MS = 10_000;
let pendingPlace: { place: PlaceSuggestion; at: number } | null = null;

export function setPendingPlace(place: PlaceSuggestion) {
  pendingPlace = { place, at: Date.now() };
}

/** Does not clear it, because React may run the reading effect twice. It expires on its own. */
export function readPendingPlace(): PlaceSuggestion | null {
  return pendingPlace && Date.now() - pendingPlace.at < PENDING_PLACE_MS ? pendingPlace.place : null;
}

const mapView = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  zoom: z.number().min(0).max(19),
});
export type MapView = z.infer<typeof mapView>;

const slot = z.object({ view: mapView.optional(), selectedId: z.number().int().positive().nullable().optional() });
type Slot = z.infer<typeof slot>;

const preferences = z.object({
  collapsed: z.boolean().catch(false),
  sort: z.enum(sortOptions("sqm").map((o) => o.value) as [SortKey, ...SortKey[]]).catch("relevance"),
  panelOpen: z.boolean().catch(false),
  // Anything saved by an older version of the filters is dropped rather than misread.
  filters: filterState.catch(EMPTY_FILTERS),
});
export type MapPreferences = z.infer<typeof preferences>;

const DEFAULT_PREFERENCES: MapPreferences = {
  collapsed: false,
  sort: "relevance",
  panelOpen: false,
  filters: EMPTY_FILTERS,
};

// Only the latest search is kept, so old queries do not pile up in the browser.
const stored = z.object({
  all: slot.optional(),
  saved: slot.optional(),
  search: slot.extend({ scope: z.string() }).optional(),
  preferences: preferences.optional(),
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

export const readPreferences = (): MapPreferences => load().preferences ?? DEFAULT_PREFERENCES;

export const savePreferences = (next: MapPreferences) => save({ ...load(), preferences: next });
