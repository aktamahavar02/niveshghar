/**
 * Fetch the full GujRERA project view (details, progress, compliance, units, photos) for projects and
 * save it to the database. Run this from a network GujRERA accepts (e.g. your own machine): some
 * hosts, Vercel among them, cannot reach gujrera.gujarat.gov.in at all.
 *
 *   pnpm fetch:gujrera:detail                # not fully booked, updated on RERA in 2025+; skips <24h old
 *   pnpm fetch:gujrera:detail --limit 200    # at most 200 projects
 *   pnpm fetch:gujrera:detail --all          # every project
 *   pnpm fetch:gujrera:detail 19154 8976     # specific project ids (always refetched)
 *
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const CONCURRENCY = 3;

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;
  const explicit = args.filter((a) => /^\d+$/.test(a) && args[li] !== "--limit" && a !== args[li + 1]).map(Number);

  const { setResponseSink } = await import("../packages/api/src/rera/gujrera.ts");
  const { archive } = await import("./gujrera-archive.ts");
  setResponseSink(archive);
  const { fetchDetail } = await import("../packages/api/src/rera/detail-fetch.ts");
  const { gujreraBlocked } = await import("../packages/api/src/rera/gujrera.ts");
  const { saveDetail, projectsNeedingDetail, getDetailMeta } = await import("../packages/api/src/rera/store.ts");
  const { closeDb } = await import("../packages/db/src/index.ts");

  try {
    let todo: { id: number; coverUid: string | null }[];
    if (explicit.length) {
      todo = [];
      for (const id of explicit) {
        const m = await getDetailMeta(id);
        if (m) todo.push({ id, coverUid: m.coverImageUid });
        else console.warn(`project ${id} is not in the database, skipped`);
      }
    } else {
      todo = await projectsNeedingDetail({ all, limit });
    }
    console.log(`${todo.length} projects to fetch`);

    let next = 0;
    let done = 0;
    let saved = 0;
    async function worker() {
      while (next < todo.length && !gujreraBlocked()) {
        const { id, coverUid } = todo[next++]!;
        try {
          const data = await fetchDetail(id, coverUid);
          if (data) {
            await saveDetail(id, data);
            saved++;
          }
        } catch (e) {
          // One bad record must not stop the batch.
          console.warn(`project ${id} failed: ${(e as Error).message.split("\n")[0]}`);
        }
        if (++done % 25 === 0) console.log(`${done}/${todo.length} done, ${saved} saved`);
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (gujreraBlocked()) console.error("GujRERA is unreachable from this network: stopped early.");
    console.log(`saved ${saved} of ${done} attempted`);
  } finally {
    await closeDb();
  }
}

await main();
