/**
 * Download Gujarat's metro lines, metro stations and BRTS corridors from OpenStreetMap into
 * apps/web/public/geo/transit.json, a small static file the map loads when the transit layer is switched on.
 * Run it from your own machine now and then (lines open slowly); the public Overpass servers are often busy,
 * so it retries across servers with growing pauses.
 *
 *   pnpm fetch:transit
 *
 * The data is OpenStreetMap's (ODbL), so the map must keep the "© OpenStreetMap contributors" attribution.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const OUT = resolve(import.meta.dirname, "../apps/web/public/geo/transit.json");
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const ROUNDS = 6;
const REQUEST_TIMEOUT_MS = 3 * 60_000;

/** The cities with a metro or BRTS, as south,west,north,east. Boxes keep the query light for the servers. */
const BOXES = {
  "Ahmedabad and Gandhinagar": "22.85,72.40,23.35,72.80",
  Surat: "21.05,72.65,21.35,73.00",
  Rajkot: "22.20,70.70,22.38,70.90",
} as const;

const query = (box: string) => `[out:json][timeout:150];
relation["route"~"^(subway|light_rail|monorail)$"](${box})->.metro;
(
  relation["route"="bus"]["network"~"BRTS|Janmarg|Sitilink|Rajpath",i](${box});
  relation["route"="bus"]["name"~"BRTS|Janmarg|Sitilink",i](${box});
)->.brts;
(.metro; .brts;);
out tags geom;
(
  way["railway"="construction"]["construction"~"^(subway|light_rail)$"](${box});
  way["railway"="subway"](${box});
  way["highway"="busway"](${box});
);
out tags geom;
// A metro station is whatever named stop a metro route lists, plus anything tagged as one.
(
  node(r.metro)["name"];
  nwr["railway"="station"]["station"~"^(subway|light_rail)$"](${box});
  nwr["railway"="station"]["subway"="yes"](${box});
  nwr["public_transport"="station"]["subway"="yes"](${box});
  nwr["railway"="station"]["network"~"Metro",i](${box});
);
out tags center;`;

type Point = { lat: number; lon: number };
type Member = { type: string; ref: number; role: string; geometry?: Point[] };
type Element = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: Point;
  tags?: Record<string, string>;
  geometry?: Point[];
  members?: Member[];
};

export type TransitLine = {
  id: string;
  name: string;
  kind: "metro" | "brts";
  status: "open" | "construction";
  color: string;
  /** One or more runs of [lat, lng]. */
  paths: [number, number][][];
};
export type TransitStation = { id: string; name: string; lat: number; lng: number; status: "open" | "construction" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const round5 = (n: number) => Math.round(n * 1e5) / 1e5;
const toPath = (g: Point[]) => g.map((p) => [round5(p.lat), round5(p.lon)] as [number, number]);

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

/** A metro line's own colour when OSM has one; BRTS in one shared colour so it reads as a single network. */
const METRO_FALLBACK = "#6b7280";
const BRTS_COLOR = "#0f766e";
/** OSM often writes a colour as a word, and line names usually carry it too ("Blue Line"). */
const NAMED: Record<string, string> = {
  blue: "#2563eb",
  red: "#dc2626",
  green: "#16a34a",
  violet: "#7c3aed",
  purple: "#7c3aed",
  yellow: "#ca8a04",
  orange: "#ea580c",
  pink: "#db2777",
  aqua: "#0891b2",
};
function lineColor(tags: Record<string, string>) {
  const c = (tags.colour ?? "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (NAMED[c]) return NAMED[c];
  const word = `${tags["name:en"] ?? ""} ${tags.name ?? ""}`.toLowerCase().match(/\b(blue|red|green|violet|purple|yellow|orange|pink|aqua)\b/);
  return word ? NAMED[word[1]!] : undefined;
}

function build(elements: Element[]) {
  const lines: TransitLine[] = [];
  const stations = new Map<string, TransitStation>();
  // A way often belongs to both directions of a route and to several BRTS routes: draw each way once per network.
  const drawn = new Set<string>();

  for (const e of elements) {
    const tags = e.tags ?? {};
    if (e.type === "relation") {
      const isMetro = /^(subway|light_rail|monorail)$/.test(tags.route ?? "");
      const kind = isMetro ? "metro" : "brts";
      const name = (tags["name:en"] ?? tags.name ?? (isMetro ? "Metro" : "BRTS")).trim();
      const paths: [number, number][][] = [];
      for (const m of e.members ?? []) {
        if (m.type !== "way" || !m.geometry || m.role === "platform") continue;
        const key = `${kind}:${m.ref}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        paths.push(toPath(m.geometry));
      }
      if (!paths.length) continue;
      lines.push({
        id: `r${e.id}`,
        name,
        kind,
        status: tags.state === "proposed" ? "construction" : "open",
        color: kind === "brts" ? BRTS_COLOR : (lineColor(tags) ?? METRO_FALLBACK),
        paths,
      });
    } else if (e.type === "way" && e.geometry && !tags.public_transport && tags.railway !== "station") {
      const busway = tags.highway === "busway";
      const kind = busway ? "brts" : "metro";
      const building = tags.railway === "construction";
      const key = `${kind}:${e.id}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      lines.push({
        id: `w${e.id}`,
        name: (tags["name:en"] ?? tags.name ?? (busway ? "BRTS" : building ? "Metro (being built)" : "Metro")).trim(),
        kind,
        status: building ? "construction" : "open",
        color: busway ? BRTS_COLOR : (lineColor(tags) ?? METRO_FALLBACK),
        paths: [toPath(e.geometry)],
      });
    } else {
      const at = e.type === "node" ? (e.lat !== undefined && e.lon !== undefined ? { lat: e.lat, lon: e.lon } : undefined) : e.center;
      const name = (tags["name:en"] ?? tags.name ?? "").trim();
      // Bus stops on a BRTS route and unnamed nodes are not metro stations.
      if (!at || !name || tags.highway === "bus_stop" || tags.bus === "yes") continue;
      // One dot per name: a station's platforms and entrances are often separate points a few metres apart.
      const key = name.toLowerCase().replace(/\s*(metro\s*)?station$/i, "");
      if ([...stations.values()].some((s) => s.name.toLowerCase().replace(/\s*(metro\s*)?station$/i, "") === key && Math.abs(s.lat - at.lat) < 0.005 && Math.abs(s.lng - at.lon) < 0.005)) continue;
      stations.set(`${e.type[0]}${e.id}`, {
        id: `${e.type[0]}${e.id}`,
        name,
        lat: round5(at.lat),
        lng: round5(at.lon),
        status: tags.construction || tags.disused || tags["railway"] === "construction" ? "construction" : "open",
      });
    }
  }
  return { lines, stations: [...stations.values()] };
}

async function main() {
  const lines: TransitLine[] = [];
  const stations: TransitStation[] = [];
  for (const [city, box] of Object.entries(BOXES)) {
    console.log(city);
    const got = build(await download(box));
    console.log(`  ${got.lines.length} lines or stretches, ${got.stations.length} stations`);
    // Boxes do not overlap, but a long line could cross two: keep the first copy.
    for (const l of got.lines) if (!lines.some((x) => x.id === l.id)) lines.push(l);
    for (const s of got.stations) if (!stations.some((x) => x.id === s.id)) stations.push(s);
  }
  if (!lines.length) throw new Error("No lines came back, so the old file is kept.");
  mkdirSync(dirname(OUT), { recursive: true });
  const file = {
    attribution: "© OpenStreetMap contributors (ODbL)",
    fetchedOn: new Date().toISOString().slice(0, 10),
    lines,
    stations,
  };
  writeFileSync(OUT, JSON.stringify(file));
  console.log(`wrote ${OUT}: ${lines.length} lines, ${stations.length} stations`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
