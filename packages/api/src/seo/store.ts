import { db } from "@niveshghar/db";
import { sql } from "drizzle-orm";

export type SitemapEntries = {
  /** Every project, with when its saved copy last changed. */
  projects: { id: number; updated: string }[];
  /** Every developer with at least one project. */
  developers: { id: number }[];
};

/** Ids for the sitemap. Public: the same projects and developers anyone can search. */
export async function readSitemapEntries(): Promise<SitemapEntries> {
  const [projects, developers] = await Promise.all([
    db.execute(sql`select id, greatest(fetched_at, coalesce(detail_fetched_at, fetched_at)) as updated from project order by id`),
    db.execute(sql`select distinct promoter_id as id from project where promoter_id is not null order by 1`),
  ]);
  return {
    projects: (projects.rows as { id: number; updated: Date | string }[]).map((r) => ({
      id: Number(r.id),
      updated: new Date(r.updated).toISOString(),
    })),
    developers: (developers.rows as { id: number }[]).map((r) => ({ id: Number(r.id) })),
  };
}
