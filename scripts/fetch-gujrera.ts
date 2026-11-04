/**
 * Fetch Ahmedabad (and Gandhinagar) district projects from the public GujRERA APIs and save them as JSON.
 *
 *   pnpm fetch:gujrera              # default area list
 *   pnpm fetch:gujrera vatva bopal  # custom queries
 *
 * Writes raw responses to data/gujrera/raw/ and the merged, map-ready file to
 * apps/web/public/data/ahmedabad-projects.json.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const RAW_DIR = resolve(ROOT, "data/gujrera/raw");
const OUT_FILE = resolve(ROOT, "apps/web/public/data/ahmedabad-projects.json");

const SEARCH_URL = "https://gujrera.gujarat.gov.in/project_reg/public/global-search";
const MAP_URL = "https://gujrera.gujarat.gov.in/maplocation/public/getProjectMapView";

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

// Per-district sanity boxes (district incl. Dholera, Sanand, Viramgam, Mansa, ...). Promoters
// sometimes enter garbage coordinates; anything outside its district box is flagged, not dropped.
const DISTRICT_BBOX: Record<string, { south: number; north: number; west: number; east: number }> = {
  Ahmedabad: { south: 22.1, north: 23.6, west: 71.8, east: 73.0 },
  Gandhinagar: { south: 22.9, north: 23.6, west: 72.3, east: 72.95 },
};

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:159.0) Gecko/20100101 Firefox/159.0",
  Accept: "application/json, text/plain, */*",
  "Content-Type": "application/json",
  Origin: "https://gujrera.gujarat.gov.in",
  Referer: "https://gujrera.gujarat.gov.in/",
};

type SearchRow = {
  entityId: number;
  entityType: string;
  entityName: string;
  distName: string;
  regNo: string;
  address: string | null;
  pinCode: string | null;
  ptype: string | null;
  description: string | null;
  pdate: string | null;
  minarea: number | null;
  maxarea: number | null;
  mincost: number | null;
  maxcost: number | null;
  imageUid: string | null;
};

type MapRow = {
  projectId: number;
  projectName: string;
  promotorName: string | null;
  projectType: string | null;
  promotorType: string | null;
  districtName: string | null;
  coordinates: { lat: string; lang: string }[];
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: HEADERS, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

async function main() {
  const queries = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_QUERIES;
  await mkdir(RAW_DIR, { recursive: true });
  await mkdir(resolve(OUT_FILE, ".."), { recursive: true });

  const search = new Map<number, SearchRow>();
  for (const query of queries) {
    let json: { data: SearchRow[] | null };
    try {
      json = await post<{ data: SearchRow[] | null }>(SEARCH_URL, { query, startWith: 0, dataSize: 25 });
    } catch (e) {
      console.warn(`search "${query}": failed (${(e as Error).message}), skipped`);
      continue;
    }
    const rows = json.data ?? [];
    await writeFile(resolve(RAW_DIR, `search-${slug(query)}.json`), JSON.stringify(json, null, 2));
    const projects = rows.filter((r) => r.entityType === "PROJECT");
    for (const r of projects) search.set(r.entityId, r);
    console.log(`search "${query}": ${rows.length} rows, ${projects.length} projects`);
  }

  const ids = [...search.keys()];
  const mapped: MapRow[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const json = await post<{ data: MapRow[] }>(MAP_URL, ids.slice(i, i + 100));
    mapped.push(...json.data);
  }
  await writeFile(resolve(RAW_DIR, "mapview.json"), JSON.stringify(mapped, null, 2));

  const projects = mapped.flatMap((m) => {
    const s = search.get(m.projectId);
    const polygon = m.coordinates
      .map((c) => [round6(Number(c.lat)), round6(Number(c.lang))] as [number, number])
      .filter(([la, ln]) => Number.isFinite(la) && Number.isFinite(ln));
    if (!s || !(s.distName in DISTRICT_BBOX) || polygon.length === 0) return [];
    const lat = polygon.reduce((a, p) => a + p[0], 0) / polygon.length;
    const lng = polygon.reduce((a, p) => a + p[1], 0) / polygon.length;
    // Some promoters enter garbage coordinates. Keep the project but flag it so the map can skip it.
    const box = DISTRICT_BBOX[s.distName]!;
    const badCoordinates = lat < box.south || lat > box.north || lng < box.west || lng > box.east;
    if (badCoordinates) console.warn(`flagged ${s.entityName} (${s.regNo}): ${lat.toFixed(4)},${lng.toFixed(4)}`);
    return [
      {
        id: m.projectId,
        name: s.entityName,
        regNo: s.regNo,
        promoter: m.promotorName,
        promoterType: m.promotorType,
        projectType: s.ptype ?? m.projectType,
        description: s.description?.trim() || null,
        address: s.address,
        pinCode: s.pinCode,
        period: s.pdate,
        areaRange: [s.minarea, s.maxarea],
        costRange: [s.mincost, s.maxcost],
        lat,
        lng,
        badCoordinates,
        polygon,
        source: "gujrera",
      },
    ];
  });

  await writeFile(OUT_FILE, JSON.stringify({ fetchedAt: new Date().toISOString(), queries, projects }, null, 2));
  console.log(`saved ${projects.length} projects -> ${OUT_FILE}`);
}

await main();
