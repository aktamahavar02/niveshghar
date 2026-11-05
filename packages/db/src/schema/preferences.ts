import { pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

import { user } from "./auth";

/** Units a user can see areas in. GujRERA reports everything in square metres. */
export const AREA_UNITS = ["sqm", "sqft", "sqyd"] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];

/** One row per user who changed a setting; no row means every default. More settings get their own columns. */
export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  areaUnit: varchar("area_unit").$type<AreaUnit>().notNull().default("sqm"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
