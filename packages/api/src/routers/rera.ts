import { TRPCError } from "@trpc/server";
import z from "zod";

import { publicProcedure, router } from "../index";
import { getProjectDetail } from "../rera/service";
import { countFlagged, readPolygons, searchScope } from "../rera/store";
import { RECENT_FROM, typeKey, type Inventory, type SearchResult } from "../rera/types";

const searchInput = z.object({
  bbox: z.object({ south: z.number(), north: z.number(), west: z.number(), east: z.number() }).optional(),
  query: z.string().max(100).optional(),
  zoom: z.number(),
  hiddenTypes: z.array(z.string()).max(10),
  hideFullyBooked: z.boolean(),
  recentOnly: z.boolean(),
});

export const reraRouter = router({
  /**
   * Projects for the current map view (or a text search across everything), with the sidebar filters
   * applied on the server so only matching projects are sent. Served from the database.
   */
  search: publicProcedure.input(searchInput).query(async ({ input }): Promise<SearchResult> => {
    const [scope, flagged] = await Promise.all([searchScope(input), countFlagged()]);

    const byType: Record<string, number> = {};
    let fullyBooked = 0;
    let recent = 0;
    for (const { project, inventory } of scope) {
      const k = typeKey(project.projectType);
      byType[k] = (byType[k] ?? 0) + 1;
      if (inventory && inventory.total > 0 && inventory.unbooked === 0) fullyBooked++;
      if (inventory?.asOf && inventory.asOf >= RECENT_FROM) recent++;
    }

    const hidden = new Set(input.hiddenTypes);
    const kept = scope.filter(
      ({ project, inventory }) =>
        !hidden.has(typeKey(project.projectType)) &&
        !(input.hideFullyBooked && inventory && inventory.total > 0 && inventory.unbooked === 0) &&
        !(input.recentOnly && !(inventory?.asOf && inventory.asOf >= RECENT_FROM)),
    );

    // Polygons only for markers inside the viewport (a text search can match projects far outside it).
    const b = input.bbox;
    const inView = b
      ? kept.filter(({ project: p }) => p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east)
      : kept;
    const polygons = await readPolygons(
      inView.map((x) => x.project.id),
      input.zoom,
    );

    const inventory: Record<string, Inventory> = {};
    for (const { project, inventory: inv } of kept) if (inv) inventory[project.id] = inv;

    return {
      markers: kept.map((x) => x.project),
      inventory,
      polygons,
      counts: { total: scope.length, byType, fullyBooked, recent },
      flagged,
    };
  }),

  /** Full project view. Saved copy if under 24h old, otherwise refreshed from GujRERA first. */
  detail: publicProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const d = await getProjectDetail(input.id);
    if (!d) throw new TRPCError({ code: "NOT_FOUND", message: "Project details are not available right now" });
    return d;
  }),
});
