/**
 * Fetch booked/unbooked unit counts per block from GujRERA and upsert them into the database
 * as inventory snapshots. Only projects with no snapshot, or one older than 24h, are fetched.
 *
 *   pnpm fetch:gujrera:inventory          # stale / missing only
 *   pnpm fetch:gujrera:inventory --force  # every project
 *
 * Counts are the promoter's own latest quarterly filing (Form 3). Only block totals are read;
 * the per-unit endpoint returns allottee names and is deliberately not used here.
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const CONCURRENCY = 6;

async function main() {
  const force = process.argv.includes("--force");

  const { setResponseSink, totalFailures } = await import("../packages/api/src/rera/gujrera.ts");
  const { archive } = await import("./gujrera-archive.ts");
  setResponseSink(archive);
  const { fetchInventory } = await import("../packages/api/src/rera/list.ts");
  const { upsertInventory, projectIdsNeedingInventory } = await import("../packages/api/src/rera/store.ts");
  const { closeDb } = await import("../packages/db/src/index.ts");

  try {
    const { ids, total } = await projectIdsNeedingInventory(force);
    console.log(`${ids.length} of ${total} projects need inventory`);

    let next = 0;
    let done = 0;
    let saved = 0;
    async function worker() {
      while (next < ids.length) {
        const id = ids[next++]!;
        const inv = await fetchInventory(id);
        if (inv) {
          await upsertInventory(id, inv);
          saved++;
        }
        if (++done % 250 === 0) console.log(`${done}/${ids.length} done, ${saved} with inventory`);
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    console.log(`saved inventory for ${saved} of ${ids.length} projects`);
    // Projects whose requests failed have no fresh snapshot, so a rerun picks up exactly those (and the empty ones).
    if (totalFailures() > 0) {
      console.error(`${totalFailures()} GujRERA requests failed: rerun to fill the gaps`);
      process.exitCode = 75;
    }
  } finally {
    await closeDb();
  }
}

await main();
