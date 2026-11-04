import { protectedProcedure, publicProcedure, router } from "../index";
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
  rera: reraRouter,
});
export type AppRouter = typeof appRouter;
