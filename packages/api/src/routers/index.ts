import { protectedProcedure, publicProcedure, router } from "../index";
import { developerRouter } from "./developer";
import { preferencesRouter } from "./preferences";
import { reraRouter } from "./rera";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  privateData: protectedProcedure.query(({ ctx }) => {
    return {
      message: "This is private",
      user: ctx.session.user,
    };
  }),
  developer: developerRouter,
  preferences: preferencesRouter,
  rera: reraRouter,
});
export type AppRouter = typeof appRouter;
