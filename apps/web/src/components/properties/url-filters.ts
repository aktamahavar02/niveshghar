import { type SortKey, sortOptions, TYPE_ORDER } from "./constants";
import { EMPTY_FILTERS, type FilterState } from "./filters";

/**
 * The filter panel and sort in the query string, shared by the map and the home list. A link that names any
 * of them is followed exactly, with everything it leaves out at the default; with none named, the filters
 * remembered in this browser apply, and are written into the URL so the page can be shared as seen.
 */
const KEYS = ["type", "budget", "size", "unit", "by", "hide", "sort"] as const;
const SORTS = new Set<string>(sortOptions("sqm").map((o) => o.value));
const HIDE = { booked: "hideFullyBooked", old: "recentOnly", problems: "hideProblems" } as const;

const positive = (s: string | undefined) => {
  const n = Number(s);
  return s && Number.isFinite(n) && n > 0 ? n : null;
};
/** "min-max", either side empty. */
const range = (s: string | null) => {
  const [lo, hi] = (s ?? "").split("-");
  return { min: positive(lo), max: positive(hi) };
};
const rangeText = (min: number | null, max: number | null) => (min == null && max == null ? null : `${min ?? ""}-${max ?? ""}`);

export function readUrlFilters(remembered: { filters: FilterState; sort: SortKey }): { filters: FilterState; sort: SortKey } {
  const p = new URLSearchParams(window.location.search);
  if (!KEYS.some((k) => p.has(k))) return remembered;
  const budget = range(p.get("budget"));
  const size = range(p.get("size"));
  const unit = p.get("unit");
  const by = Number(p.get("by"));
  const hide = new Set((p.get("hide") ?? "").split(","));
  const sort = p.get("sort") ?? "";
  return {
    filters: {
      ...EMPTY_FILTERS,
      types: (p.get("type") ?? "").split(",").filter((t) => TYPE_ORDER.includes(t)),
      budgetMin: budget.min,
      budgetMax: budget.max,
      sizeUnit: unit === "sqft" || unit === "sqyd" ? unit : "sqm",
      sizeMin: size.min,
      sizeMax: size.max,
      possessionBy: Number.isInteger(by) && by > 2000 ? by : null,
      hideFullyBooked: hide.has("booked"),
      recentOnly: hide.has("old"),
      hideProblems: hide.has("problems"),
    },
    sort: SORTS.has(sort) ? (sort as SortKey) : "relevance",
  };
}

export function filterParams(f: FilterState, sort: SortKey): Record<(typeof KEYS)[number], string | null> {
  const size = rangeText(f.sizeMin, f.sizeMax);
  return {
    type: f.types.length ? f.types.join(",") : null,
    budget: rangeText(f.budgetMin, f.budgetMax),
    size,
    unit: size ? f.sizeUnit : null,
    by: f.possessionBy != null ? String(f.possessionBy) : null,
    hide:
      (Object.keys(HIDE) as (keyof typeof HIDE)[])
        .filter((k) => f[HIDE[k]])
        .join(",") || null,
    sort: sort === "relevance" ? null : sort,
  };
}
