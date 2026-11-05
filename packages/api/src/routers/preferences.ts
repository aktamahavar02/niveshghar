import { db } from "@niveshghar/db";
import { userPreferences } from "@niveshghar/db/schema/preferences";
import { eq } from "drizzle-orm";
import z from "zod";

import { protectedProcedure, router } from "../index";
import { AREA_UNITS, DEFAULT_AREA_UNIT } from "../preferences";

export const preferencesRouter = router({
  get: protectedProcedure.query(async ({ ctx }) => {
    const [row] = await db
      .select({ areaUnit: userPreferences.areaUnit })
      .from(userPreferences)
      .where(eq(userPreferences.userId, ctx.session.user.id));
    return { areaUnit: row?.areaUnit ?? DEFAULT_AREA_UNIT };
  }),

  set: protectedProcedure.input(z.object({ areaUnit: z.enum(AREA_UNITS) })).mutation(async ({ ctx, input }) => {
    await db
      .insert(userPreferences)
      .values({ userId: ctx.session.user.id, areaUnit: input.areaUnit })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: { areaUnit: input.areaUnit, updatedAt: new Date() },
      });
    return { areaUnit: input.areaUnit };
  }),
});
