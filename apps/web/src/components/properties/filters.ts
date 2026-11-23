import type { AreaUnit } from "@niveshghar/api/preferences";
import type { ProjectCriteria } from "@niveshghar/api/rera/types";
import { toast } from "sonner";
import { z } from "zod";

import { AREA_UNIT_INFO, TYPE_ORDER } from "./constants";

/** What the filter panel holds. Sizes stay in the unit they were picked in, so the choices shown still match. */
export const filterState = z.object({
  types: z.array(z.string()).transform((types) => types.filter((t) => TYPE_ORDER.includes(t))),
  budgetMin: z.number().positive().nullable(),
  budgetMax: z.number().positive().nullable(),
  sizeUnit: z.enum(["sqm", "sqft", "sqyd"]),
  sizeMin: z.number().positive().nullable(),
  sizeMax: z.number().positive().nullable(),
  possessionBy: z.number().int().nullable(),
  hideFullyBooked: z.boolean(),
  recentOnly: z.boolean(),
  // Defaulted so filters remembered before this existed still load.
  hideProblems: z.boolean().default(false),
});
export type FilterState = z.infer<typeof filterState>;

export const EMPTY_FILTERS: FilterState = {
  types: [],
  budgetMin: null,
  budgetMax: null,
  sizeUnit: "sqm",
  sizeMin: null,
  sizeMax: null,
  possessionBy: null,
  hideFullyBooked: false,
  recentOnly: false,
  hideProblems: false,
};

export { BUDGET_STEPS, possessionYears, SIZE_STEPS } from "@niveshghar/api/rera/format";

/** A size picked in another unit is dropped, because the panel could no longer show it as a choice. */
const sizeApplies = (f: FilterState, unit: AreaUnit) => f.sizeUnit === unit;

export function activeFilterCount(f: FilterState, unit: AreaUnit): number {
  return [
    f.types.length > 0,
    f.budgetMin != null || f.budgetMax != null,
    sizeApplies(f, unit) && (f.sizeMin != null || f.sizeMax != null),
    f.possessionBy != null,
    f.hideFullyBooked,
    f.recentOnly,
    f.hideProblems,
  ].filter(Boolean).length;
}

export function toCriteria(f: FilterState, unit: AreaUnit): ProjectCriteria {
  const toM2 = (n: number | null) =>
    n != null && sizeApplies(f, unit) ? n / AREA_UNIT_INFO[unit].perSqm : null;
  return {
    types: [...f.types].sort(),
    budgetMin: f.budgetMin,
    budgetMax: f.budgetMax,
    sizeMinM2: toM2(f.sizeMin),
    sizeMaxM2: toM2(f.sizeMax),
    possessionByYear: f.possessionBy,
    hideFullyBooked: f.hideFullyBooked,
    recentOnly: f.recentOnly,
    hideProblems: f.hideProblems,
  };
}

/** Clears every filter at once, with an Undo, since setting several back by hand is tedious. */
export function clearFilters(current: FilterState, set: (next: FilterState) => void) {
  set(EMPTY_FILTERS);
  toast("Filters cleared", { action: { label: "Undo", onClick: () => set(current) } });
}
