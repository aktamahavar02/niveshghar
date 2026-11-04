import type { DetailData } from "./detail-fetch";
import { getDetailMeta, readDetail, recentSubmissionCount, saveDetail } from "./store";
import type { DetailView } from "./types";

/** A project's detail is refreshed at most once per 24 hours. */
export const DETAIL_TTL_MS = 24 * 60 * 60 * 1000;

/** Per user, so one account cannot rewrite the whole database quickly. */
export const SUBMIT_LIMIT = 60;
export const SUBMIT_WINDOW_MS = 10 * 60 * 1000;

const isFresh = (at: Date | null) => !!at && Date.now() - at.getTime() < DETAIL_TTL_MS;

/** The saved copy, and whether the viewer's browser should refresh it. Null if the project is unknown. */
export async function getDetailView(id: number): Promise<DetailView | null> {
  const meta = await getDetailMeta(id);
  if (!meta) return null;
  return { detail: await readDetail(id), needsRefresh: !isFresh(meta.detailFetchedAt) };
}

export type SubmitOutcome = "saved" | "already-fresh" | "not-found" | "rate-limited" | "rejected";

/**
 * Save detail fetched by a signed-in user's browser. Refuses fresh projects, so a saved copy can only be
 * replaced once it is due, and submissions that do not look like this project.
 */
export async function submitDetail(
  userId: string,
  id: number,
  data: DetailData,
  limit = SUBMIT_LIMIT,
): Promise<SubmitOutcome> {
  const meta = await getDetailMeta(id);
  if (!meta) return "not-found";
  if (isFresh(meta.detailFetchedAt)) return "already-fresh";
  if ((await recentSubmissionCount(userId, SUBMIT_WINDOW_MS)) >= limit) return "rate-limited";

  // An empty submission must not wipe a good copy, and a project keeps its promoter.
  const p = data.project;
  if (p.totalCost == null && p.certificateUid == null && p.startDate == null) return "rejected";
  if (meta.promoterId != null && data.promoter?.id !== meta.promoterId) return "rejected";

  // The cover image comes from the bulk list, which the browser does not have.
  const photos = [...new Set([...(meta.coverImageUid ? [meta.coverImageUid] : []), ...data.photos])];
  await saveDetail(id, { ...data, photos }, userId);
  return "saved";
}
