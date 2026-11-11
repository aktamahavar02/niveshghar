import { publicProcedure, router } from "../index";
import { readSitemapEntries } from "../seo/store";

export const seoRouter = router({
  /** Project and developer ids for the web app's sitemap. */
  sitemap: publicProcedure.query(() => readSitemapEntries()),
});
