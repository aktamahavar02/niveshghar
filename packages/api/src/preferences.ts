import type { AreaUnit } from "@niveshghar/db/schema/preferences";

/** Shared with the web app. Type-only import above, so no database code reaches the browser. */
export const AREA_UNITS = ["sqm", "sqft", "sqyd"] as const satisfies readonly AreaUnit[];
export const DEFAULT_AREA_UNIT: AreaUnit = "sqm";
export type { AreaUnit };
