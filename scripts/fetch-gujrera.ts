/**
 * Fetch every Gujarat project from the public GujRERA APIs and upsert them into the database
 * (project list, polygons, cover image). Projects with no map location are kept, with empty coordinates. Raw responses also go to data/gujrera-raw/.
 *
 *   pnpm fetch:gujrera                # whole state, found by registration number; skipped if fetched within 24h
 *   pnpm fetch:gujrera vatva bopal    # custom queries (matches names, addresses and registration numbers)
 *   pnpm fetch:gujrera --force        # ignore the 24h guard
 *
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const DAY_MS = 24 * 60 * 60 * 1000;

// The search matches registration numbers too, so these four type codes list most of the state in a few
// calls. fetchProjects then follows every district and type code it sees (see `followUps`).
// The older "/RN42AA09942" style numbers (R, M, C, P + N) need their own queries.
const DEFAULT_QUERIES = ["RAA", "PAA", "MAA", "CAA", "/RN", "/MN", "/CN", "/PN", "PR/GJ"];

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const custom = args.filter((a) => !a.startsWith("--"));
  const queries = custom.length ? custom : DEFAULT_QUERIES;

  const { setResponseSink, totalFailures } = await import("../packages/api/src/rera/gujrera.ts");
  const { archive } = await import("./gujrera-archive.ts");
  setResponseSink(archive);
  // Imported after dotenv so @niveshghar/env sees DATABASE_URL.
  const { fetchProjects } = await import("../packages/api/src/rera/list.ts");
  const { upsertProjects, latestProjectFetch } = await import("../packages/api/src/rera/store.ts");
  const { closeDb } = await import("../packages/db/src/index.ts");

  try {
    if (!force && !custom.length) {
      const fetchedAt = await latestProjectFetch();
      if (fetchedAt && Date.now() - fetchedAt.getTime() < DAY_MS) {
        console.log(`project list fetched ${fetchedAt.toISOString()}, under 24h ago: skipping (use --force)`);
        return;
      }
    }
    const { projects, flagged, unlocated } = await fetchProjects(queries, console.log, { expand: !custom.length });
    const { inserted, updated } = await upsertProjects(projects);
    console.log(
      `upserted ${projects.length} projects: ${inserted} new to the database, ${updated} updated ` +
        `(${unlocated} without map location, ${flagged} with bad coordinates)`,
    );
    // A failed search or map call leaves the list short. Exit 75 so scripts/sync-gujrera.ts runs it again.
    if (totalFailures() > 0) {
      console.error(`${totalFailures()} GujRERA requests failed: the list may be incomplete, rerun with --force`);
      process.exitCode = 75;
    }
  } finally {
    await closeDb();
  }
}

await main();
