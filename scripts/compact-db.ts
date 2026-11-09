/**
 * Rewrite the GujRERA detail tables compactly, giving back the space that dead rows and swollen indexes hold.
 * Every detail save deletes and re-inserts a project's child rows, so a bulk fetch or replay leaves tens of MB of
 * bloat. Autovacuum lets Postgres reuse it but never shrinks the files, and the Supabase free plan counts file size
 * against its 500 MB limit. Run this after `fetch:gujrera:detail` or `replay:gujrera:detail` over many projects.
 *
 *   pnpm db:compact
 *
 * VACUUM FULL locks each table while it runs: a few seconds each at the current size, so the site may stall briefly.
 * project_unit is left out: detail saves only touch it when units change, and it is the largest table to lock.
 *
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env"), quiet: true });

const TABLES = [
  "project_document", "project", "block_stage", "filing_certificate", "quarter_filing", "project_amenity",
  "progress_point", "annual_filing", "promoter_partner", "project_photo", "inventory_block_snapshot",
  "project_block", "previous_project", "promoter",
];

async function main() {
  const { closeDb, db } = await import("../packages/db/src/index.ts");
  const c = await db.$client.connect();
  const size = async () =>
    (await c.query("select round(pg_database_size(current_database()) / 1e6) as mb")).rows[0].mb as string;
  try {
    // Over the limit, Supabase makes new transactions read-only by default; this session opts back out.
    await c.query("set session characteristics as transaction read write");
    console.log(`before: ${await size()} MB`);
    for (const t of TABLES) {
      const t0 = Date.now();
      await c.query(`vacuum (full, analyze) ${t}`);
      console.log(`${t}: ${Date.now() - t0} ms, db ${await size()} MB`);
    }
  } finally {
    c.release();
    await closeDb();
  }
}

await main();
