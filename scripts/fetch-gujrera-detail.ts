/**
 * Fetch the full GujRERA project view (details, progress, compliance, units, photos) for projects and
 * save it to the database. Run this from a network GujRERA accepts (e.g. your own machine): some
 * hosts, Vercel among them, cannot reach gujrera.gujarat.gov.in at all.
 *
 *   pnpm fetch:gujrera:detail                # not fully booked, updated on RERA in 2025+; skips <7 days old
 *   pnpm fetch:gujrera:detail --limit 200    # at most 200 projects
 *   pnpm fetch:gujrera:detail --all          # every project
 *   pnpm fetch:gujrera:detail 19154 8976     # specific project ids (always refetched)
 *
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const CONCURRENCY = 25;
const BATCH = 25;
/** Most requests open at once across all workers. Each project opens 16 together, so 25 could reach 400 without this. */
const MAX_IN_FLIGHT = 48;
/** A batch saving less than this share means GujRERA is struggling, so the run stops rather than pushing harder. */
const MIN_SAVED_SHARE = 0.5;

function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;
  const explicit = args.filter((a, i) => /^\d+$/.test(a) && (li < 0 || i !== li + 1)).map(Number);

  const { setResponseSink } = await import("../packages/api/src/rera/gujrera.ts");
  const { archive } = await import("./gujrera-archive.ts");
  setResponseSink(archive);
  const { fetchDetail } = await import("../packages/api/src/rera/detail-fetch.ts");
  const { gujreraBlocked, setMaxInFlight, totalApiCalls, totalFailures, totalRetryWaitMs } = await import("../packages/api/src/rera/gujrera.ts");
  setMaxInFlight(MAX_IN_FLIGHT);
  const { saveDetail, projectsNeedingDetail, getDetailMeta } = await import("../packages/api/src/rera/store.ts");
  const { closeDb, db } = await import("../packages/db/src/index.ts");
  const { guardDbConnections, withDbRetry } = await import("./db-retry.ts");
  guardDbConnections(db.$client);

  try {
    let todo: { id: number; coverUid: string | null }[];
    if (explicit.length) {
      todo = [];
      for (const id of explicit) {
        const m = await withDbRetry(() => getDetailMeta(id));
        if (m) todo.push({ id, coverUid: m.coverImageUid });
        else console.warn(`project ${id} is not in the database, skipped`);
      }
    } else {
      todo = await withDbRetry(() => projectsNeedingDetail({ all, limit }));
    }
    console.log(`${todo.length} projects to fetch, ${CONCURRENCY} at a time, at most ${MAX_IN_FLIGHT} requests open, with no pause between projects`);
    const startedAt = Date.now();
    let batchStartedAt = startedAt;
    let batchRetryWaitMs = 0;
    let batchApiCalls = 0;
    let batchSavedFrom = 0;
    let struggling = false;

    let next = 0;
    let done = 0;
    let saved = 0;
    async function worker() {
      while (next < todo.length && !gujreraBlocked() && !struggling) {
        const { id, coverUid } = todo[next++]!;
        try {
          const data = await fetchDetail(id, coverUid);
          if (data) {
            await withDbRetry(() => saveDetail(id, data));
            saved++;
          }
        } catch (e) {
          // One bad record must not stop the batch.
          console.warn(`project ${id} failed: ${(e as Error).message.split("\n")[0]}`);
        }
        if (++done % BATCH === 0) {
          const now = Date.now();
          const left = ((now - startedAt) / done) * (todo.length - done);
          // Workers wait at the same time, so retry waits can add up to more than the batch took.
          const waited = totalRetryWaitMs() - batchRetryWaitMs;
          console.log(
            `${done}/${todo.length} done, ${saved} saved · batch of ${BATCH} took ${duration(now - batchStartedAt)}` +
              ` · ${totalApiCalls() - batchApiCalls} API calls (${totalApiCalls()} total)` +
              ` · retry waits ${duration(waited)} · elapsed ${duration(now - startedAt)} · about ${duration(left)} left`,
          );
          batchStartedAt = now;
          batchRetryWaitMs = totalRetryWaitMs();
          batchApiCalls = totalApiCalls();
          if (saved - batchSavedFrom < BATCH * MIN_SAVED_SHARE) {
            struggling = true;
            console.error(`Only ${saved - batchSavedFrom} of the last ${BATCH} saved: stopping. Lower CONCURRENCY and rerun later.`);
          }
          batchSavedFrom = saved;
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (gujreraBlocked()) console.error("GujRERA is unreachable from this network: stopped early.");
    console.log(`saved ${saved} of ${done} attempted in ${duration(Date.now() - startedAt)}, ${totalApiCalls()} API calls, retry waits ${duration(totalRetryWaitMs())}`);
    // Exit 75 ("try again later") when the run stopped early, or when projects went unsaved because requests
    // failed. Unsaved projects stay due, so a rerun picks them up. scripts/sync-gujrera.ts relies on this.
    const stoppedEarly = gujreraBlocked() || struggling || done < todo.length;
    if (stoppedEarly || (saved < done && totalFailures() > 0)) process.exitCode = 75;
  } finally {
    await closeDb();
  }
}

await main();
