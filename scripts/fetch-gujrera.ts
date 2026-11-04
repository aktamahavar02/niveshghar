/**
 * Fetch Ahmedabad (and Gandhinagar) district projects from the public GujRERA APIs and upsert
 * them into the database (project list, polygons, cover image). No JSON files are written.
 *
 *   pnpm fetch:gujrera                # default area list; skipped if fetched within the last 24h
 *   pnpm fetch:gujrera vatva bopal    # custom queries
 *   pnpm fetch:gujrera --force        # ignore the 24h guard
 *
 * Needs DATABASE_URL (read from apps/server/.env).
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_QUERIES = [
  // West / SG Highway / SP Ring Road belt
  "satellite", "jodhpur", "vejalpur", "makarba", "sarkhej", "juhapura", "bopal", "south bopal", "ghuma",
  "shela", "ambli", "sola", "science city", "thaltej", "bodakdev", "vastrapur", "sg highway", "iscon",
  "prahlad nagar", "gota", "chanakyapuri", "ranip", "new ranip", "motera", "sabarmati", "vadaj", "naranpura",
  "navrangpura", "paldi", "ellisbridge", "ambawadi", "memnagar", "gurukul", "drive in road", "ghatlodia",
  "nava vadaj", "usmanpura", "income tax", "ashram road", "stadium",
  // North
  "chandkheda", "nikol", "naroda", "sardarnagar", "kubernagar", "saijpur", "bapunagar", "thakkarbapa nagar",
  "hansol", "ognaj", "vasna", "bhadaj", "tragad", "sanathal", "jagatpur", "koteshwar", "zundal", "adalaj",
  // East / South
  "maninagar", "vastral", "odhav", "isanpur", "vatva", "ramol", "rakhial", "gomtipur", "amraivadi", "ghodasar",
  "khokhra", "kankaria", "jasodanagar", "nikol gam", "hathijan", "narol", "lambha", "aslali", "piplaj",
  "ramol hathijan", "kathwada", "kamod",
  // Ring road & outskirts
  "changodar", "sanand", "bavla", "dholka", "dholera", "kalol", "kadi", "sarkhej sanand", "moraiya", "matoda",
  "sachana", "nana chiloda", "chiloda", "kathwada gidc", "rancharda", "godhavi", "vinzol", "gandhinagar highway",
  "ahmedabad", "ahmedabad city", "auda", "gandhinagar", "sargasan", "randesan", "pethapur", "kudasan", "sector",
];

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const custom = args.filter((a) => !a.startsWith("--"));
  const queries = custom.length ? custom : DEFAULT_QUERIES;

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
    const { projects, flagged } = await fetchProjects(queries, console.log);
    await upsertProjects(projects);
    console.log(`upserted ${projects.length} projects (${flagged} flagged for bad coordinates)`);
  } finally {
    await closeDb();
  }
}

await main();
