import type { AreaUnit } from "@niveshghar/api/preferences";
import type { ProjectCriteria } from "@niveshghar/api/rera/types";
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
};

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

export const SIZE_STEPS: Record<AreaUnit, number[]> = {
  sqm: [25, 50, 75, 100, 125, 150, 200, 300, 500, 1000],
  sqft: [250, 500, 750, 1000, 1250, 1500, 2000, 3000, 5000, 10000],
  sqyd: [25, 50, 75, 100, 150, 200, 300, 500, 1000],
};

const POSSESSION_YEARS_AHEAD = 5;
export const possessionYears = (now = new Date()) =>
  Array.from({ length: POSSESSION_YEARS_AHEAD }, (_, i) => now.getFullYear() + i);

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
  };
}
