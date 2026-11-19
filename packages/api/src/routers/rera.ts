import { TRPCError } from "@trpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure, router } from "../index";
import { detailDataSchema } from "../rera/detail-schema";
import { nearbyDataSchema } from "../rera/nearby";
import { allowPlaceSearch, searchPlaces } from "../rera/places";
import {
  getDetailView,
  getNearbyView,
  submitDetail,
  submitNearby,
} from "../rera/service";
import {
  countFlagged,
  readBasic,
  readAreaPrice,
  readMapData,
  readPriceGrid,
  readProjectList,
  readSavedIds,
  readSavedProjects,
  setProjectSaved,
} from "../rera/store";
import { LIST_SORTS, type SearchResult } from "../rera/types";

const projectId = z.object({ id: z.number().int().positive() });

const searchInput = z.object({
  bbox: z
    .object({
      south: z.number(),
      north: z.number(),
      west: z.number(),
      east: z.number(),
    })
    .optional(),
  query: z.string().max(100).optional(),
  zoom: z.number(),
  compact: z.boolean().optional(),
  criteria: z.object({
    types: z.array(z.string()).max(10),
    budgetMin: z.number().positive().nullable(),
    budgetMax: z.number().positive().nullable(),
    sizeMinM2: z.number().positive().nullable(),
    sizeMaxM2: z.number().positive().nullable(),
    possessionByYear: z.number().int().min(2000).max(2100).nullable(),
    hideFullyBooked: z.boolean(),
    recentOnly: z.boolean(),
    // Optional: phone apps already installed do not send it.
    hideProblems: z.boolean().optional(),
  }),
});

const listInput = searchInput.omit({ zoom: true, compact: true }).extend({
  sort: z.enum(LIST_SORTS),
  cursor: z.number().int().min(0).nullish(),
});

export const reraRouter = router({
  /**
   * What the map draws for the current view (or a text search across everything), with the sidebar filters
   * applied on the server, plus the sidebar's counts. Grouped counts stand in for projects when there are many.
   */
  search: publicProcedure
    .input(searchInput)
    .query(async ({ input }): Promise<SearchResult> => {
      const [data, flagged] = await Promise.all([
        readMapData(input),
        countFlagged(),
      ]);
      return { ...data, flagged };
    }),

  /** The map's price layer: median ₹ per m² per grid cell in the view, with the same filters as `search`. */
  priceGrid: publicProcedure
    .input(searchInput.pick({ zoom: true, criteria: true }).extend({ bbox: searchInput.shape.bbox.unwrap() }))
    .query(({ input }) => readPriceGrid(input)),

  /** A project's price against the median of similar projects around it, for its page. */
  areaPrice: publicProcedure.input(projectId).query(({ input }) => readAreaPrice(input.id)),

  /** One page of the sidebar list, sorted on the server. Same scope and filters as `search`. */
  list: publicProcedure
    .input(listInput)
    .query(({ input }) =>
      readProjectList({ ...input, offset: input.cursor ?? 0 }),
    ),

  /** Suggestions for the map's place search, from our own copy of OpenStreetMap's names. */
  places: publicProcedure
    .input(z.object({ query: z.string().max(80) }))
    .query(async ({ input, ctx }) => {
      if (!allowPlaceSearch(ctx.ip)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many searches. Try again in a minute.",
        });
      }
      return searchPlaces(input.query);
    }),

  /** Saved facts for one project. Public: needs no login and no GujRERA call. */
  basic: publicProcedure.input(projectId).query(async ({ input }) => {
    const b = await readBasic(input.id);
    if (!b)
      throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return b;
  }),

  /** Full project view, signed-in users only, even when a saved copy exists. Never calls GujRERA. */
  detail: protectedProcedure.input(projectId).query(async ({ input }) => {
    const view = await getDetailView(input.id);
    if (!view)
      throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return view;
  }),

  /** Detail a signed-in user's browser fetched from GujRERA, because `detail` said it needs a refresh. */
  submitDetail: protectedProcedure
    .input(projectId.extend({ data: detailDataSchema }))
    .mutation(async ({ input, ctx }) => {
      const outcome = await submitDetail(
        ctx.session.user.id,
        input.id,
        input.data,
      );
      if (outcome === "not-found")
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      if (outcome === "rate-limited") {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many project refreshes. Try again in a few minutes.",
        });
      }
      if (outcome === "rejected")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Project data was not accepted",
        });
      return { outcome };
    }),

  /** What is around a project (saved copy; public, it is OpenStreetMap data). */
  nearby: publicProcedure.input(projectId).query(async ({ input }) => {
    const view = await getNearbyView(input.id);
    if (!view)
      throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
    return view;
  }),

  /** Nearby places a signed-in user's browser fetched from OpenStreetMap, because `nearby` said it is due. */
  submitNearby: protectedProcedure
    .input(projectId.extend({ data: nearbyDataSchema }))
    .mutation(async ({ input, ctx }) => {
      const outcome = await submitNearby(
        ctx.session.user.id,
        input.id,
        input.data,
      );
      if (outcome === "not-found")
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      if (outcome === "no-location")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Project has no map location",
        });
      if (outcome === "rate-limited") {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many lookups. Try again in a few minutes.",
        });
      }
      return { outcome };
    }),

  /** Ids the signed-in user has saved, to mark them across the map and list. */
  savedIds: protectedProcedure.query(({ ctx }) =>
    readSavedIds(ctx.session.user.id),
  ),

  /** The signed-in user's saved projects, for the Saved tab. */
  saved: protectedProcedure.query(({ ctx }) =>
    readSavedProjects(ctx.session.user.id),
  ),

  setSaved: protectedProcedure
    .input(projectId.extend({ saved: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const ok = await setProjectSaved(
        ctx.session.user.id,
        input.id,
        input.saved,
      );
      if (!ok)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found",
        });
      return { saved: input.saved };
    }),
});
