import { TRPCError } from "@trpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure, router } from "../index";
import { readDeveloper, readDeveloperList, readDeveloperRecords } from "../developer/store";
import { readTrackRecord } from "../developer/track";
import { DEVELOPER_SORTS } from "../developer/types";

/** At most this many developers side by side. */
export const MAX_COMPARED_DEVELOPERS = 3;

const developerId = z.number().int().positive();

/**
 * Public, like project search: everything here comes from GujRERA's public registry. Except `trackRecord`:
 * it names partners and directors next to other firms' projects, so it is login-only like `rera.detail`.
 */
export const developerRouter = router({
  list: publicProcedure
    .input(
      z.object({
        query: z.string().max(100).optional(),
        sort: z.enum(DEVELOPER_SORTS),
        cursor: z.number().int().min(0).max(100_000).optional(),
      }),
    )
    .query(({ input }) => readDeveloperList({ query: input.query, sort: input.sort, offset: input.cursor ?? 0 })),

  get: publicProcedure.input(z.object({ id: developerId })).query(async ({ input }) => {
    const developer = await readDeveloper(input.id);
    if (!developer) throw new TRPCError({ code: "NOT_FOUND", message: "Developer not found" });
    return developer;
  }),

  records: publicProcedure
    .input(z.object({ ids: z.array(developerId).min(1).max(MAX_COMPARED_DEVELOPERS) }))
    .query(({ input }) => readDeveloperRecords([...new Set(input.ids)])),

  /** GujRERA's "Promoter Track Records" for one promoter. Null when the promoter is unknown. */
  trackRecord: protectedProcedure
    .input(z.object({ id: developerId }))
    .query(({ input }) => readTrackRecord(input.id)),
});
