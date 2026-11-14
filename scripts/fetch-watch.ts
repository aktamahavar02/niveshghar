/**
 * Download what buyers want to know about before booking (industrial areas, landfills and waste sites, and
 * high-tension power lines) around Gujarat's main cities from OpenStreetMap into apps/web/public/geo/watch.json,
 * which the map loads when "Things to watch" is switched on. The public Overpass servers are often busy, so it
 * retries across servers with growing pauses.
 *
 *   pnpm fetch:watch
 *
 * The data is OpenStreetMap's (ODbL), so the map must keep the "© OpenStreetMap contributors" attribution.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../apps/web/public/geo/watch.json");
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const ROUNDS = 6;
const REQUEST_TIMEOUT_MS = 3 * 60_000;

/** The cities with most RERA projects, as south,west,north,east. Boxes keep each query light for the servers. */
const BOXES = {
  "Ahmedabad and Gandhinagar": "22.85,72.40,23.35,72.80",
  Surat: "21.05,72.65,21.35,73.00",
  Vadodara: "22.20,73.08,22.42,73.30",
  Rajkot: "22.20,70.70,22.38,70.90",
} as const;

const query = (box: string) => `[out:json][timeout:150];
(
  way["landuse"="industrial"](${box});
  relation["landuse"="industrial"](${box});
  way["landuse"="landfill"](${box});
  relation["landuse"="landfill"](${box});
  nwr["amenity"="waste_disposal"]["access"!="private"](${box});
  way["power"="line"](${box});
);
out tags geom;`;

type Point = { lat: number; lon: number };
type Element = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: (Point | null)[];
  members?: { type: string; role: string; geometry?: (Point | null)[] }[];
};
type Kind = "industrial" | "waste" | "power";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** About 11 m: plenty for a city map, and a third of the file size of full precision. */
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

/** Points rounded, with repeats from the rounding dropped. */
function simplify(points: (Point | null)[]): [number, number][] {
  const out: [number, number][] = [];
  for (const p of points) {
    if (!p) continue;
    const q: [number, number] = [round4(p.lat), round4(p.lon)];
    const last = out.at(-1);
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  return out;
}

/** Rough area in square degrees, to skip slivers too small to see on a city map. */
function area(ring: [number, number][]) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [y1, x1] = ring[i]!;
    const [y2, x2] = ring[(i + 1) % ring.length]!;
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}
/** About 50 m × 50 m. */
const MIN_AREA = 2e-7;

async function download(box: string): Promise<Element[]> {
  for (let round = 0; round < ROUNDS; round++) {
    for (const url of ENDPOINTS) {
      try {
        console.log(`  asking ${url}`);
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "niveshghar-bulk/1.0" },
          body: new URLSearchParams({ data: query(box) }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { elements: Element[]; remark?: string };
        // Overpass answers 200 with a remark when a query is cut short.
        if (body.remark) throw new Error(body.remark);
        return body.elements;
      } catch (error) {
        console.warn(`    failed: ${String(error).slice(0, 150)}`);
      }
    }
    const wait = 20_000 * 2 ** round;
    console.log(`  all servers busy, waiting ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error("Overpass kept failing. Run this again later.");
}

function kindOf(tags: Record<string, string>): Kind | null {
  if (tags.power === "line") return "power";
  if (tags.landuse === "landfill" || tags.amenity === "waste_disposal") return "waste";
  if (tags.landuse === "industrial") return "industrial";
  return null;
}

async function main() {
  const areas: { id: string; kind: Kind; rings: [number, number][][] }[] = [];
  const lines: { id: string; kind: Kind; paths: [number, number][][] }[] = [];
  const seen = new Set<string>();
  for (const [city, box] of Object.entries(BOXES)) {
    console.log(city);
    const before = areas.length + lines.length;
    for (const e of await download(box)) {
      const kind = kindOf(e.tags ?? {});
      const id = `${e.type[0]}${e.id}`;
      if (!kind || seen.has(id)) continue;
      seen.add(id);
      if (kind === "power") {
        const path = simplify(e.geometry ?? []);
        if (path.length >= 2) lines.push({ id, kind, paths: [path] });
        continue;
      }
      // A waste site mapped as a single point becomes a small square, so it still shows as an area.
      if (e.type === "node" && e.lat != null && e.lon != null) {
        const d = 0.0006;
        const [y, x] = [round4(e.lat), round4(e.lon)];
        areas.push({ id, kind, rings: [[[y - d, x - d], [y - d, x + d], [y + d, x + d], [y + d, x - d]]] });
        continue;
      }
      // A relation's outer ways are drawn as separate patches; joining them into rings is not worth it at this scale.
      const parts = e.type === "way" ? [e.geometry ?? []] : (e.members ?? []).filter((m) => m.role !== "inner").map((m) => m.geometry ?? []);
      const rings = parts.map(simplify).filter((r) => r.length >= 3 && area(r) >= MIN_AREA);
      if (rings.length) areas.push({ id, kind, rings });
    }
    console.log(`  ${areas.length + lines.length - before} shapes`);
  }
  if (!areas.length && !lines.length) throw new Error("Nothing came back, so the old file is kept.");
  mkdirSync(dirname(OUT), { recursive: true });
  const file = { attribution: "© OpenStreetMap contributors (ODbL)", fetchedOn: new Date().toISOString().slice(0, 10), areas, lines };
  writeFileSync(OUT, JSON.stringify(file));
  const count = (k: Kind) => [...areas, ...lines].filter((x) => x.kind === k).length;
  console.log(`wrote ${OUT}: ${count("industrial")} industrial, ${count("waste")} waste, ${count("power")} power lines`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
