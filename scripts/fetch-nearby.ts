/**
 * Look up what is around projects (schools, hospitals, transport, ...) on OpenStreetMap and save it to the
 * database, so visitors see it without waiting. Run it from your own machine: the public Overpass servers are
 * slow (up to a minute a lookup) and limit requests per address, so it goes one at a time with a pause.
 *
 *   pnpm fetch:nearby                # not fully booked, updated on RERA in 2025+; skips ones under 30 days old
 *   pnpm fetch:nearby --limit 100    # at most 100 projects
 *   pnpm fetch:nearby --all          # every project with a map location
 *
 * Needs DATABASE_URL (read from apps/server/.env). Safe to stop and rerun: it resumes where it left off.
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const PAUSE_MS = 3000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;

  const { fetchNearby } = await import("../packages/api/src/rera/nearby.ts");
  const { projectsNeedingNearby, saveNearby } = await import("../packages/api/src/rera/store.ts");
  const { closeDb } = await import("../packages/db/src/index.ts");

  try {
    const todo = await projectsNeedingNearby({ all, limit });
    console.log(`${todo.length} projects to look up`);
    let saved = 0;
    let failures = 0;
    for (const [i, p] of todo.entries()) {
      const data = await fetchNearby(p.lat, p.lng, { "User-Agent": "niveshghar-bulk/1.0" });
      if (data) {
        await saveNearby(p.id, data, null);
        saved++;
        failures = 0;
      } else if (++failures >= 5) {
        console.error("Overpass keeps failing: stopping. Rerun later to resume.");
        break;
      }
      if ((i + 1) % 10 === 0) console.log(`${i + 1}/${todo.length} done, ${saved} saved`);
      await sleep(PAUSE_MS);
    }
    console.log(`saved ${saved} of ${todo.length}`);
  } finally {
    await closeDb();
  }
}

await main();
