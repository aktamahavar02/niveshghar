import { TRPCError } from "@trpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure, router } from "../index";
import { detailDataSchema } from "../rera/detail-schema";
import { nearbyDataSchema } from "../rera/nearby";
import { allowPlaceSearch, searchPlaces } from "../rera/places";
import { getDetailView, getNearbyView, submitDetail, submitNearby } from "../rera/service";
import {
  countFlagged,
  readBasic,
  readPolygons,
  readSavedIds,
  readSavedProjects,
  searchScope,
  setProjectSaved,
} from "../rera/store";
import { RECENT_FROM, typeKey, type Inventory, type SearchResult } from "../rera/types";

const projectId = z.object({ id: z.number().int().positive() });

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
    const [{ rows: scope, closeMatch }, flagged] = await Promise.all([searchScope(input), countFlagged()]);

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
      ? kept.filter(({ project: p }) => p.lat != null && p.lng != null && p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east)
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
      closeMatch,
    };
  }),

  /** Suggestions for the map's place search, from our own copy of OpenStreetMap's names. */
  places: publicProcedure.input(z.object({ query: z.string().max(80) })).query(async ({ input, ctx }) => {
    if (!allowPlaceSearch(ctx.ip)) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many searches. Try again in a minute." });
    }
    return searchPlaces(input.query);
  }),

  /** Saved facts for one project. Public: needs no login and no GujRERA call. */
  basic: publicProcedure.input(projectId).query(async ({ input }) => {
    const b = await readBasic(input.id);
    if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return b;
  }),

  /** Full project view, signed-in users only, even when a saved copy exists. Never calls GujRERA. */
  detail: protectedProcedure.input(projectId).query(async ({ input }) => {
    const view = await getDetailView(input.id);
    if (!view) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return view;
  }),

  /** Detail a signed-in user's browser fetched from GujRERA, because `detail` said it needs a refresh. */
  submitDetail: protectedProcedure
    .input(projectId.extend({ data: detailDataSchema }))
    .mutation(async ({ input, ctx }) => {
      const outcome = await submitDetail(ctx.session.user.id, input.id, input.data);
      if (outcome === "not-found") throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
      if (outcome === "rate-limited") {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many project refreshes. Try again in a few minutes." });
      }
      if (outcome === "rejected") throw new TRPCError({ code: "BAD_REQUEST", message: "Project data was not accepted" });
      return { outcome };
    }),

  /** What is around a project (saved copy; public, it is OpenStreetMap data). */
  nearby: publicProcedure.input(projectId).query(async ({ input }) => {
    const view = await getNearbyView(input.id);
    if (!view) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return view;
  }),

  /** Nearby places a signed-in user's browser fetched from OpenStreetMap, because `nearby` said it is due. */
  submitNearby: protectedProcedure
    .input(projectId.extend({ data: nearbyDataSchema }))
    .mutation(async ({ input, ctx }) => {
      const outcome = await submitNearby(ctx.session.user.id, input.id, input.data);
      if (outcome === "not-found") throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
      if (outcome === "no-location") throw new TRPCError({ code: "BAD_REQUEST", message: "Project has no map location" });
      if (outcome === "rate-limited") {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many lookups. Try again in a few minutes." });
      }
      return { outcome };
    }),

  /** Ids the signed-in user has saved, to mark them across the map and list. */
  savedIds: protectedProcedure.query(({ ctx }) => readSavedIds(ctx.session.user.id)),

  /** The signed-in user's saved projects, for the Saved tab. */
  saved: protectedProcedure.query(({ ctx }) => readSavedProjects(ctx.session.user.id)),

  setSaved: protectedProcedure
    .input(projectId.extend({ saved: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const ok = await setProjectSaved(ctx.session.user.id, input.id, input.saved);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
      return { saved: input.saved };
    }),
});
