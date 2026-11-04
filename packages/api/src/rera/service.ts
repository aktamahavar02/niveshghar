import { fetchDetail } from "./detail-fetch";
import { getDetailMeta, readDetail, saveDetail } from "./store";
import type { ProjectDetail } from "./types";

/** GujRERA data is refreshed at most once per 24 hours per project. */
export const DETAIL_TTL_MS = 24 * 60 * 60 * 1000;

const inflight = new Map<number, Promise<ProjectDetail | null>>();

/**
 * Returns the saved project view if it is under 24h old. Otherwise fetches from GujRERA, saves
 * it, and returns the fresh copy. If the refresh fails, returns the older saved copy marked
 * `stale`. Returns null if the project is unknown, or was never fetched and GujRERA is unreachable.
 * Concurrent requests for the same project share one GujRERA fetch.
 */
export async function getProjectDetail(id: number): Promise<ProjectDetail | null> {
  const meta = await getDetailMeta(id);
  if (!meta) return null;
  if (meta.detailFetchedAt && Date.now() - meta.detailFetchedAt.getTime() < DETAIL_TTL_MS) {
    return readDetail(id);
  }
  let run = inflight.get(id);
  if (!run) {
    run = (async () => {
      try {
        const data = await fetchDetail(id, meta.coverImageUid);
        if (data) {
          await saveDetail(id, data);
          return readDetail(id);
        }
      } catch (e) {
        console.error(`[rera] detail refresh failed for ${id}:`, e);
      }
      return meta.detailFetchedAt ? readDetail(id, true) : null;
    })().finally(() => inflight.delete(id));
    inflight.set(id, run);
  }
  return run;
}
