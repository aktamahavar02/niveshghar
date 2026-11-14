import type { DetailData } from "./detail-fetch";
import { isCurrentNearby, NEARBY_TTL_MS, type NearbyData } from "./nearby";
import {
  getDetailMeta,
  readDetail,
  readNearby,
  recentNearbyCount,
  recentSubmissionCount,
  saveDetail,
  saveNearby,
} from "./store";
import { DETAIL_REFRESH_DAYS, type DetailView } from "./types";

/** A project's detail is refreshed at most once a week. */
export const DETAIL_TTL_MS = DETAIL_REFRESH_DAYS * 24 * 60 * 60 * 1000;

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

export type NearbyView = {
  /** The project has a usable map point, so there is something to look up. */
  located: boolean;
  data: NearbyData | null;
  fetchedAt: string | null;
  /** Missing or older than a month: a signed-in browser should fetch it. */
  needsRefresh: boolean;
};

/** The saved nearby places, and whether the viewer's browser should refresh them. Null if the project is unknown. */
export async function getNearbyView(id: number): Promise<NearbyView | null> {
  const n = await readNearby(id);
  if (!n) return null;
  const fresh = !!n.fetchedAt && Date.now() - n.fetchedAt.getTime() < NEARBY_TTL_MS;
  return {
    located: n.located,
    data: n.data,
    fetchedAt: n.fetchedAt?.toISOString() ?? null,
    // An older copy without map points or the newer categories is looked up again even within its month.
    needsRefresh: n.located && (!fresh || !isCurrentNearby(n.data)),
  };
}

export type NearbyOutcome = "saved" | "already-fresh" | "not-found" | "no-location" | "rate-limited";

/** Per user, like project details: one account cannot rewrite many projects quickly. */
export const NEARBY_SUBMIT_LIMIT = 30;

export async function submitNearby(userId: string, id: number, data: NearbyData): Promise<NearbyOutcome> {
  const n = await readNearby(id);
  if (!n) return "not-found";
  if (!n.located) return "no-location";
  if (n.fetchedAt && Date.now() - n.fetchedAt.getTime() < NEARBY_TTL_MS && isCurrentNearby(n.data)) return "already-fresh";
  if ((await recentNearbyCount(userId, SUBMIT_WINDOW_MS)) >= NEARBY_SUBMIT_LIMIT) return "rate-limited";
  await saveNearby(id, data, userId);
  return "saved";
}
