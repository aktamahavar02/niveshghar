import { sql } from "drizzle-orm";
import { index, integer, numeric, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

const coord = (name: string) => numeric(name, { precision: 9, scale: 6, mode: "number" });

/**
 * Gujarat place names from OpenStreetMap (ODbL), for the map's place search. `pnpm fetch:places` replaces
 * the whole table, so nothing else may reference these rows.
 */
export const place = pgTable(
  "place",
  {
    id: varchar("id").primaryKey(), // OSM id, e.g. "node/123"
    name: varchar("name").notNull(),
    /** Other spellings OSM knows, searched but not shown. */
    altNames: text("alt_names"),
    /** city, town, suburb, village, railway station, mall, ... */
    kind: varchar("kind").notNull(),
    /** Nearest city or town, so two places with one name can be told apart. */
    context: varchar("context"),
    lat: coord("lat").notNull(),
    lng: coord("lng").notNull(),
    /** The area to frame on the map. Estimated from `kind` when OSM has only a point. */
    south: coord("south").notNull(),
    north: coord("north").notNull(),
    west: coord("west").notNull(),
    east: coord("east").notNull(),
    /** Ranks equal matches: bigger places and areas with more RERA projects first. */
    weight: integer("weight").notNull().default(0),
    /** Lower-case words separated by single spaces. Maintained by the database. */
    searchText: text("search_text").generatedAlwaysAs(
      sql`regexp_replace(lower(coalesce(name, '') || ' ' || coalesce(alt_names, '') || ' ' || coalesce(context, '')), '[^[:alnum:]]+', ' ', 'g')`,
    ),
    fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("place_search_trgm_idx").using("gin", t.searchText.op("gin_trgm_ops"))],
);
