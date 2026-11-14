/**
 * What is around a project, from OpenStreetMap (Overpass API). Browser-safe: no database code here. A signed-in
 * user's browser runs `fetchNearby` (the public servers are slow and rate limited per IP, so the deployed server
 * does not) and submits the result; everyone then reads the saved copy. Distances are straight-line metres from
 * the project's map point, and OpenStreetMap coverage differs from area to area.
 */
import z from "zod";

type Tags = Record<string, string>;

/** `lat`/`lng` is the place's point nearest the project; copies saved before November 2026 lack it. */
export type NearbyPlace = { name: string | null; m: number; lat?: number; lng?: number };
export type NearbyCategory = { nearest: NearbyPlace[]; within: number };
/** Keyed by category key; every key is present, with `within: 0` when nothing is mapped nearby. */
export type NearbyData = Record<string, NearbyCategory>;

export const NEARBY_GROUPS = [
  { key: "commute", label: "Getting around" },
  { key: "education", label: "Education" },
  { key: "health", label: "Health" },
  { key: "daily", label: "Daily needs" },
  { key: "lifestyle", label: "Lifestyle" },
  { key: "caution", label: "Worth knowing" },
] as const;

type Category = {
  key: string;
  label: string;
  group: (typeof NEARBY_GROUPS)[number]["key"];
  /** Metres. Places further than this are ignored. */
  radius: number;
  /** Overpass tag filters; any one matching is enough. */
  selectors: string[];
  match: (t: Tags) => boolean;
};

const isMetro = (t: Tags) =>
  t.railway === "station" && (t.station === "subway" || /metro/i.test(t.network ?? "") || /metro/i.test(t.name ?? ""));

export const NEARBY_CATEGORIES: Category[] = [
  { key: "metro", label: "Metro station", group: "commute", radius: 5000, selectors: ["[railway=station]"], match: isMetro },
  {
    key: "rail",
    label: "Railway station",
    group: "commute",
    radius: 6000,
    selectors: ["[railway=station]"],
    match: (t) => t.railway === "station" && !isMetro(t),
  },
  { key: "bus", label: "Bus stop", group: "commute", radius: 800, selectors: ["[highway=bus_stop]"], match: (t) => t.highway === "bus_stop" },
  {
    key: "brts",
    label: "BRTS stop",
    group: "commute",
    radius: 1500,
    selectors: ["[highway=bus_stop]", "[public_transport=station]", "[amenity=bus_station]"],
    match: (t) => /\b(brts|janmarg|sitilink)\b/i.test(`${t.name ?? ""} ${t["name:en"] ?? ""} ${t.network ?? ""}`),
  },
  {
    key: "airport",
    label: "Airport",
    group: "commute",
    radius: 40000,
    selectors: ["[aeroway=aerodrome][iata]"],
    match: (t) => t.aeroway === "aerodrome" && !!t.iata,
  },
  { key: "school", label: "School", group: "education", radius: 2500, selectors: ["[amenity=school]"], match: (t) => t.amenity === "school" },
  {
    key: "college",
    label: "College / university",
    group: "education",
    radius: 4000,
    selectors: ["[amenity~'^(college|university)$']"],
    match: (t) => t.amenity === "college" || t.amenity === "university",
  },
  { key: "hospital", label: "Hospital", group: "health", radius: 3000, selectors: ["[amenity=hospital]"], match: (t) => t.amenity === "hospital" },
  { key: "pharmacy", label: "Pharmacy", group: "health", radius: 1500, selectors: ["[amenity=pharmacy]"], match: (t) => t.amenity === "pharmacy" },
  { key: "supermarket", label: "Supermarket", group: "daily", radius: 2500, selectors: ["[shop=supermarket]"], match: (t) => t.shop === "supermarket" },
  { key: "mall", label: "Mall", group: "daily", radius: 4000, selectors: ["[shop=mall]"], match: (t) => t.shop === "mall" },
  { key: "fuel", label: "Petrol pump", group: "daily", radius: 2000, selectors: ["[amenity=fuel]"], match: (t) => t.amenity === "fuel" },
  {
    key: "bank",
    label: "Bank / ATM",
    group: "daily",
    radius: 1500,
    selectors: ["[amenity~'^(bank|atm)$']"],
    match: (t) => t.amenity === "bank" || t.amenity === "atm",
  },
  {
    key: "temple",
    label: "Temple",
    group: "daily",
    radius: 1500,
    selectors: ["[amenity=place_of_worship][religion=hindu]"],
    match: (t) => t.amenity === "place_of_worship" && t.religion === "hindu",
  },
  {
    key: "derasar",
    label: "Jain derasar",
    group: "daily",
    radius: 2500,
    selectors: ["[amenity=place_of_worship][religion=jain]"],
    match: (t) => t.amenity === "place_of_worship" && t.religion === "jain",
  },
  { key: "park", label: "Park", group: "lifestyle", radius: 1500, selectors: ["[leisure=park]"], match: (t) => t.leisure === "park" },
  { key: "gym", label: "Gym", group: "lifestyle", radius: 1500, selectors: ["[leisure=fitness_centre]"], match: (t) => t.leisure === "fitness_centre" },
  { key: "cinema", label: "Cinema", group: "lifestyle", radius: 4000, selectors: ["[amenity=cinema]"], match: (t) => t.amenity === "cinema" },
  {
    key: "industrial",
    label: "Industrial area",
    group: "caution",
    radius: 1200,
    selectors: ["[landuse=industrial]"],
    match: (t) => t.landuse === "industrial",
  },
  {
    key: "waste",
    label: "Landfill / waste site",
    group: "caution",
    radius: 3000,
    selectors: ["[landuse=landfill]", "[amenity=waste_disposal]"],
    match: (t) => t.landuse === "landfill" || t.amenity === "waste_disposal",
  },
  { key: "track", label: "Railway line", group: "caution", radius: 250, selectors: ["[railway=rail]"], match: (t) => t.railway === "rail" },
  {
    key: "power",
    label: "High-tension power line",
    group: "caution",
    radius: 300,
    selectors: ["[power=line]"],
    match: (t) => t.power === "line",
  },
];

const KEYS = new Set(NEARBY_CATEGORIES.map((c) => c.key));

/** Shape and limits of a submission; the values themselves cannot be verified. */
export const nearbyDataSchema = z
  .record(
    z.string(),
    z.object({
      nearest: z
        .array(
          z.object({
            name: z.string().max(120).nullable(),
            m: z.number().int().min(0).max(60_000),
            lat: z.number().min(-90).max(90).optional(),
            lng: z.number().min(-180).max(180).optional(),
          }),
        )
        .max(3),
      within: z.number().int().min(0).max(5000),
    }),
  )
  .refine((d) => Object.keys(d).length <= KEYS.size && Object.keys(d).every((k) => KEYS.has(k)), "Unknown category");

export const NEARBY_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Whether a saved copy has every current category and a map point for each place. Older copies are looked up
 * again before their month is up, so new categories and the map markers appear without waiting.
 */
export function isCurrentNearby(data: NearbyData | null): boolean {
  if (!data) return false;
  return NEARBY_CATEGORIES.every((c) => {
    const d = data[c.key];
    return !!d && d.nearest.every((p) => p.lat != null && p.lng != null);
  });
}

export function buildQuery(lat: number, lng: number): string {
  const parts = NEARBY_CATEGORIES.flatMap((c) =>
    c.selectors.map((s) => `nwr(around:${c.radius},${lat},${lng})${s};`),
  );
  // Full shapes, not centre points: a power line or industrial estate is near where its closest edge is.
  return `[out:json][timeout:60];(${parts.join("")});out tags geom qt 4000;`;
}

const R = 6_371_000;
function metres(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

type Point = { lat: number; lon: number };
type Element = {
  lat?: number;
  lon?: number;
  center?: Point;
  geometry?: (Point | null)[];
  members?: { geometry?: (Point | null)[] }[];
  tags?: Tags;
};

/** Every point of an element's shape: the node itself, a way's points, or all of a relation's member ways. */
function pointsOf(e: Element): Point[] {
  if (e.lat != null && e.lon != null) return [{ lat: e.lat, lon: e.lon }];
  const all = [...(e.geometry ?? []), ...(e.members ?? []).flatMap((m) => m.geometry ?? [])];
  const pts = all.filter((p): p is Point => !!p);
  return pts.length ? pts : e.center ? [e.center] : [];
}
const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

/** Nearest few places per category, with a count of what is within its radius. */
export function summarize(elements: Element[], lat: number, lng: number): NearbyData {
  const out: NearbyData = {};
  for (const c of NEARBY_CATEGORIES) {
    const found: { name: string | null; m: number; lat: number; lng: number }[] = [];
    for (const e of elements) {
      const t = e.tags;
      if (!t || !c.match(t)) continue;
      // The shape's point closest to the project stands for the place.
      let best: Point | null = null;
      let bestM = Infinity;
      for (const p of pointsOf(e)) {
        const d = metres(lat, lng, p.lat, p.lon);
        if (d < bestM) [best, bestM] = [p, d];
      }
      if (!best) continue;
      const elat = best.lat;
      const elng = best.lon;
      const m = Math.round(bestM);
      if (m > c.radius) continue;
      found.push({ name: (t["name:en"] ?? t.name ?? null)?.trim().slice(0, 120) || null, m, lat: elat, lng: elng });
    }
    found.sort((a, b) => a.m - b.m);
    // One place is often mapped several times (a point, its building, an unnamed copy). Anything within
    // 120 m of a place already kept, with the same name or no name, is the same place.
    const unique: typeof found = [];
    for (const f of found) {
      const dup = unique.some(
        (u) =>
          (!u.name || !f.name || u.name.toLowerCase() === f.name.toLowerCase()) &&
          metres(u.lat, u.lng, f.lat, f.lng) < 120,
      );
      if (!dup) unique.push(f);
    }
    out[c.key] = {
      nearest: unique.slice(0, 3).map(({ name, m, lat: plat, lng: plng }) => ({ name, m, lat: round5(plat), lng: round5(plng) })),
      within: unique.length,
    };
  }
  return out;
}

const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

/** Null if no Overpass server answered (they are busy at times). Takes up to a minute. */
export async function fetchNearby(lat: number, lng: number, headers?: Record<string, string>): Promise<NearbyData | null> {
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        body: new URLSearchParams({ data: buildQuery(lat, lng) }),
        headers,
        signal: AbortSignal.timeout(75_000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: Element[] };
      if (Array.isArray(json.elements)) return summarize(json.elements, lat, lng);
    } catch {
      // Try the next server.
    }
  }
  return null;
}
