/**
 * Fetch booked/unbooked unit counts per block for every project in
 * apps/web/public/data/ahmedabad-projects.json and save them to
 * apps/web/public/data/ahmedabad-inventory.json.
 *
 *   pnpm fetch:gujrera:inventory
 *
 * Counts are the promoter's own latest quarterly filing (Form 3). `asOf` is the date of
 * that filing, taken from GujRERA's last-submitted-date endpoint. Only block-level totals
 * are stored; the per-unit endpoint returns allottee names and is deliberately not used.
 */
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const PROJECTS_FILE = resolve(ROOT, "apps/web/public/data/ahmedabad-projects.json");
const OUT_FILE = resolve(ROOT, "apps/web/public/data/ahmedabad-inventory.json");

const BASE = "https://gujrera.gujarat.gov.in/";
const CONCURRENCY = 6;

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:159.0) Gecko/20100101 Firefox/159.0",
  Accept: "application/json, text/plain, */*",
  Origin: "https://gujrera.gujarat.gov.in",
  Referer: "https://gujrera.gujarat.gov.in/",
};

type Inventory = {
  total: number;
  booked: number;
  unbooked: number;
  /** ISO date (YYYY-MM-DD) of the promoter's latest quarterly filing, or null if unknown. */
  asOf: string | null;
  blocks: { name: string; booked: number; unbooked: number }[];
};

async function get<T>(path: string, attempts = 3): Promise<T | null> {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(BASE + path, { headers: HEADERS, signal: AbortSignal.timeout(20_000) });
      if (res.status >= 500) return null; // "No value present": project has no such data
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (e) {
      if (i === attempts - 1) {
        console.warn(`failed ${path}: ${(e as Error).message}`);
        return null;
      }
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  return null;
}

async function inventoryFor(id: number): Promise<Inventory | null> {
  const [chart, last] = await Promise.all([
    get<{ data: { bname: string; booked: string; unbooked: string }[] | null }>(
      `dashboard/get-all-block-chart-details-by-id/${id}`,
    ),
    get<{ data: string | null }>(`project_reg/project/last-submitted-date/${id}`),
  ]);
  const rows = chart?.data ?? [];
  if (rows.length === 0) return null;
  const blocks = rows.map((r) => ({
    name: r.bname,
    booked: Number(r.booked) || 0,
    unbooked: Number(r.unbooked) || 0,
  }));
  const booked = blocks.reduce((a, b) => a + b.booked, 0);
  const unbooked = blocks.reduce((a, b) => a + b.unbooked, 0);
  const asOf = last?.data && /^\d{4}-\d{2}-\d{2}/.test(last.data) ? last.data.slice(0, 10) : null;
  return { total: booked + unbooked, booked, unbooked, asOf, blocks };
}

async function main() {
  const { projects } = JSON.parse(await readFile(PROJECTS_FILE, "utf8")) as { projects: { id: number }[] };
  const ids = projects.map((p) => p.id);
  const items: Record<string, Inventory> = {};
  let next = 0;
  let done = 0;

  async function worker() {
    while (next < ids.length) {
      const id = ids[next++]!;
      const inv = await inventoryFor(id);
      if (inv) items[id] = inv;
      if (++done % 250 === 0) console.log(`${done}/${ids.length} done, ${Object.keys(items).length} with inventory`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  await writeFile(OUT_FILE, JSON.stringify({ fetchedAt: new Date().toISOString(), items }));
  console.log(`saved inventory for ${Object.keys(items).length} of ${ids.length} projects -> ${OUT_FILE}`);
}

await main();
