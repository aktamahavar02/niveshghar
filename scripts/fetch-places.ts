/**
 * Load Gujarat's place names from OpenStreetMap into the `place` table, for the map's place search. Run it from
 * your own machine now and then: names change slowly, and the public Overpass servers are often busy, so it
 * retries across servers with growing pauses.
 *
 *   pnpm fetch:places            # download, keep a copy in data/osm-places.json, replace the table
 *   pnpm fetch:places --cached   # rebuild the table from that copy without downloading
 *   pnpm fetch:places --cached --dry-run   # print the localities added from project addresses, change nothing
 *
 * OpenStreetMap misses some well-known localities (Shela, Bopal, Vesu, Adajan …). For those listed in
 * PROJECT_LOCALITIES, the place is set where the projects whose address names it cluster.
 *
 * Needs DATABASE_URL (read from apps/server/.env). The data is OpenStreetMap's (ODbL), so keep the attribution.
 */
import { config } from "dotenv";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const CACHE = resolve(import.meta.dirname, "../data/osm-places.json");
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const ROUNDS = 6;
const REQUEST_TIMEOUT_MS = 5 * 60_000;
/** Far fewer rows than this means a partial download, which must not replace a good table. */
const MIN_PLACES = 3000;

const QUERY = `[out:json][timeout:240];
area["ISO3166-2"="IN-GJ"]["boundary"="administrative"]->.gujarat;
(
  nwr["place"~"^(city|town|suburb|quarter|neighbourhood|village|hamlet|locality)$"]["name"](area.gujarat);
  nwr["railway"="station"]["name"](area.gujarat);
  nwr["aeroway"="aerodrome"]["name"](area.gujarat);
  nwr["shop"="mall"]["name"](area.gujarat);
  nwr["amenity"="university"]["name"](area.gujarat);
  nwr["tourism"="attraction"]["name"](area.gujarat);
);
out bb center tags;`;

type Element = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number };
  tags?: Record<string, string>;
};

/** How much a kind counts when ranking, and how wide to frame it (degrees) when OSM has only a point. */
const KINDS: Record<string, { weight: number; radius: number }> = {
  city: { weight: 100, radius: 0.08 },
  town: { weight: 80, radius: 0.04 },
  suburb: { weight: 60, radius: 0.02 },
  quarter: { weight: 50, radius: 0.012 },
  neighbourhood: { weight: 45, radius: 0.008 },
  airport: { weight: 50, radius: 0.015 },
  "railway station": { weight: 40, radius: 0.004 },
  village: { weight: 30, radius: 0.012 },
  mall: { weight: 25, radius: 0.004 },
  university: { weight: 25, radius: 0.006 },
  attraction: { weight: 20, radius: 0.004 },
  hamlet: { weight: 10, radius: 0.006 },
  locality: { weight: 10, radius: 0.006 },
};

/** Names people use that OSM may not list, for the city they mean. */
const LOCAL_NAMES: Record<string, string[]> = {
  Ahmedabad: ["Amdavad", "Ahmadabad"],
  Vadodara: ["Baroda"],
};

/**
 * Localities people search for that OpenStreetMap has no place for. Each is placed from our own projects'
 * addresses, and skipped when OpenStreetMap does list it nearby, so a later OSM fix wins.
 */
// Left out on purpose: names mostly seen in road names ("Dehgam Road", "Chiloda Road") or inside a longer name
// ("Mota Varachha"), and roads (SG Highway), which the address method would place in the wrong spot.
const PROJECT_LOCALITIES = [
  // Ahmedabad and Gandhinagar
  "Shela", "Bopal", "Ambli", "Satellite", "Nikol", "Narol", "Ghatlodia", "Science City", "Jagatpur", "Vaishnodevi",
  "Ellisbridge", "Gurukul", "Sindhu Bhavan", "Naroda Road", "Odhav", "Bapunagar", "Ramol", "Vavol", "Sughad",
  // Surat
  "Vesu", "Pal", "Adajan", "Althan", "Katargam", "Mota Varachha", "Dabholi", "Jahangirpura",
  // Vadodara
  "Vasna Bhayli", "Sevasi", "Tarsali", "Akota", "Sama", "Harni",
  // Rajkot
  "Kalawad Road", "Raiya", "Mavdi",
];
/** Projects must sit within this many degrees (about 3 km) of the locality's centre to count. */
const LOCALITY_SPREAD = 0.03;
const MIN_LOCALITY_PROJECTS = 8;

const kindOf = (tags: Record<string, string>): string | null => {
  if (tags.place && KINDS[tags.place]) return tags.place;
  if (tags.aeroway === "aerodrome") return "airport";
  if (tags.railway === "station") return "railway station";
  if (tags.shop === "mall") return "mall";
  if (tags.amenity === "university") return "university";
  if (tags.tourism === "attraction") return "attraction";
  return null;
};

const isLatin = (s: string) => /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u.test(s) && /\p{Script=Latin}/u.test(s);
const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function download(): Promise<Element[]> {
  for (let round = 0; round < ROUNDS; round++) {
    for (const url of ENDPOINTS) {
      try {
        console.log(`asking ${url}`);
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "niveshghar-bulk/1.0" },
          body: new URLSearchParams({ data: QUERY }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { elements: Element[]; remark?: string };
        // Overpass answers 200 with a remark when a query is cut short.
        if (body.remark) throw new Error(body.remark);
        mkdirSync(dirname(CACHE), { recursive: true });
        writeFileSync(CACHE, JSON.stringify(body.elements));
        return body.elements;
      } catch (error) {
        console.warn(`  failed: ${String(error).slice(0, 150)}`);
      }
    }
    const wait = 30_000 * 2 ** round;
    console.log(`all servers busy, waiting ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error("Overpass kept failing. Run this again later.");
}

type Candidate = {
  id: string;
  name: string;
  altNames: string | null;
  kind: string;
  lat: number;
  lng: number;
  south: number;
  north: number;
  west: number;
  east: number;
  hasArea: boolean;
};

function toCandidate(e: Element): Candidate | null {
  const tags = e.tags ?? {};
  const kind = kindOf(tags);
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  if (!kind || lat == null || lng == null) return null;
  const spellings = [tags["name:en"], tags.name, tags.int_name, tags.official_name, tags.alt_name, tags.old_name, tags.loc_name]
    .flatMap((s) => s?.split(";") ?? [])
    .map((s) => s.trim())
    .filter((s) => s && isLatin(s));
  const name = spellings[0];
  // Everything is searched in English letters, so a name in Gujarati script alone could never be found.
  if (!name) return null;
  const local = kind === "city" ? (LOCAL_NAMES[name] ?? []) : [];
  const others = [...new Set([...spellings.slice(1), ...local])].filter((s) => normal(s) !== normal(name));
  const r = KINDS[kind]!.radius;
  return {
    id: `${e.type}/${e.id}`,
    name,
    altNames: others.length ? others.join("; ") : null,
    kind,
    lat,
    lng,
    south: e.bounds?.minlat ?? lat - r,
    north: e.bounds?.maxlat ?? lat + r,
    west: e.bounds?.minlon ?? lng - r,
    east: e.bounds?.maxlon ?? lng + r,
    hasArea: !!e.bounds,
  };
}

/** OSM often maps one place twice, as a point and as an area. Keeps the better one of a name within about 3 km. */
function dedupe(list: Candidate[]): Candidate[] {
  const NEAR = 0.03;
  const ordered = [...list].sort(
    (a, b) => KINDS[b.kind]!.weight - KINDS[a.kind]!.weight || Number(b.hasArea) - Number(a.hasArea),
  );
  const byName = new Map<string, Candidate[]>();
  const kept: Candidate[] = [];
  for (const c of ordered) {
    const key = normal(c.name);
    const same = byName.get(key) ?? [];
    if (same.some((o) => Math.abs(o.lat - c.lat) < NEAR && Math.abs(o.lng - c.lng) < NEAR)) continue;
    same.push(c);
    byName.set(key, same);
    kept.push(c);
  }
  return kept;
}

/** The city a place sits inside, or else the nearest city or town within about 50 km. */
function contextFor(c: Candidate, cities: Candidate[], towns: Candidate[]): string | null {
  if (c.kind === "city") return null;
  const dist = (o: Candidate) => (o.lat - c.lat) ** 2 + (o.lng - c.lng) ** 2;
  const nearest = (list: Candidate[]) => {
    let best: Candidate | null = null;
    for (const o of list) if (o.id !== c.id && normal(o.name) !== normal(c.name) && (!best || dist(o) < dist(best))) best = o;
    return best;
  };
  const inside = cities.filter((o) => c.lat >= o.south && c.lat <= o.north && c.lng >= o.west && c.lng <= o.east);
  const home = nearest(inside);
  if (home) return home.name;
  const near = nearest(c.kind === "town" ? cities : [...cities, ...towns]);
  return near && dist(near) <= 0.5 ** 2 ? near.name : null;
}

/** Counts how many projects fall inside a box, using a grid so 17k projects times many places stays quick. */
function projectCounter(projects: { lat: number; lng: number }[]) {
  const CELL = 0.02;
  const key = (lat: number, lng: number) => `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;
  const grid = new Map<string, { lat: number; lng: number }[]>();
  for (const p of projects) {
    const k = key(p.lat, p.lng);
    const cell = grid.get(k);
    if (cell) cell.push(p);
    else grid.set(k, [p]);
  }
  return (c: Candidate) => {
    let n = 0;
    for (let y = Math.floor(c.south / CELL); y <= Math.floor(c.north / CELL); y++) {
      for (let x = Math.floor(c.west / CELL); x <= Math.floor(c.east / CELL); x++) {
        for (const p of grid.get(`${y}:${x}`) ?? []) {
          if (p.lat >= c.south && p.lat <= c.north && p.lng >= c.west && p.lng <= c.east) n++;
        }
      }
    }
    return n;
  };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};
const percentile = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
};

/**
 * Places for PROJECT_LOCALITIES that OpenStreetMap lacks: the middle of the projects whose address names the
 * locality, ignoring ones far from that cluster (another place sharing the word), framed by where most of them sit.
 */
function localitiesFromProjects(projects: { lat: number; lng: number; address: string }[], known: Candidate[]): Candidate[] {
  const addresses = projects.map((p) => ({ ...p, words: ` ${normal(p.address)} ` }));
  const squash = (s: string) => normal(s).replace(/ /g, "");
  const out: Candidate[] = [];
  for (const name of PROJECT_LOCALITIES) {
    const hits = addresses.filter((p) => p.words.includes(` ${normal(name)} `));
    if (hits.length < MIN_LOCALITY_PROJECTS) continue;
    const lat0 = median(hits.map((p) => p.lat));
    const lng0 = median(hits.map((p) => p.lng));
    const near = hits.filter((p) => Math.abs(p.lat - lat0) < LOCALITY_SPREAD && Math.abs(p.lng - lng0) < LOCALITY_SPREAD);
    if (near.length < MIN_LOCALITY_PROJECTS) continue;
    const lat = median(near.map((p) => p.lat));
    const lng = median(near.map((p) => p.lng));
    if (known.some((k) => squash(k.name) === squash(name) && Math.abs(k.lat - lat) < 0.05 && Math.abs(k.lng - lng) < 0.05)) continue;
    const r = KINDS.suburb!.radius / 2;
    const lats = near.map((p) => p.lat);
    const lngs = near.map((p) => p.lng);
    out.push({
      id: `projects/${normal(name).replace(/ /g, "-")}`,
      name,
      altNames: null,
      kind: "suburb",
      lat,
      lng,
      south: Math.min(lat - r, percentile(lats, 0.1)),
      north: Math.max(lat + r, percentile(lats, 0.9)),
      west: Math.min(lng - r, percentile(lngs, 0.1)),
      east: Math.max(lng + r, percentile(lngs, 0.9)),
      hasArea: true,
    });
  }
  return out;
}

async function main() {
  const cached = process.argv.includes("--cached");
  if (cached && !existsSync(CACHE)) throw new Error(`${CACHE} does not exist. Run without --cached first.`);
  const elements = cached ? (JSON.parse(readFileSync(CACHE, "utf8")) as Element[]) : await download();
  console.log(`${elements.length} elements from OpenStreetMap`);

  const candidates = elements.map(toCandidate).filter((c): c is Candidate => !!c);
  const osmPlaces = dedupe(candidates);
  console.log(`${candidates.length} with an English name, ${osmPlaces.length} after merging duplicates`);
  if (osmPlaces.length < MIN_PLACES) throw new Error(`Only ${osmPlaces.length} places: refusing to replace the table.`);

  const { projectAddresses, projectPoints, replacePlaces } = await import("../packages/api/src/rera/places.ts");
  const { closeDb } = await import("../packages/db/src/index.ts");

  try {
    const extra = localitiesFromProjects(await projectAddresses(), osmPlaces);
    console.log(`${extra.length} localities added from project addresses`);
    const places = [...osmPlaces, ...extra];
    const countProjects = projectCounter(await projectPoints());

    const cities = places.filter((c) => c.kind === "city");
    const towns = places.filter((c) => c.kind === "town");
    const rows = places.map(({ hasArea: _hasArea, ...c }) => ({
      ...c,
      lat: round6(c.lat),
      lng: round6(c.lng),
      south: round6(c.south),
      north: round6(c.north),
      west: round6(c.west),
      east: round6(c.east),
      context: contextFor(c, cities, towns),
      weight: KINDS[c.kind]!.weight + Math.min(100, Math.round(15 * Math.log1p(countProjects(c)))),
    }));

    if (process.argv.includes("--dry-run")) {
      for (const row of rows.filter((x) => x.id.startsWith("projects/"))) {
        console.log(`  ${row.name} (${row.context ?? "no city"}) ${row.lat}, ${row.lng} weight ${row.weight}`);
      }
      console.log("dry run: table not changed");
      return;
    }
    await replacePlaces(rows);
    console.log(`saved ${rows.length} places`);
  } finally {
    await closeDb();
  }
}

await main();
