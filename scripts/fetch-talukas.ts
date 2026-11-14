/**
 * Download Gujarat's taluka (sub-district) borders from geoBoundaries into apps/web/public/geo/talukas/, which the
 * map loads when "Talukas" is switched on.
 *
 * The borders are written at three levels of detail. The coarse one covers the whole state in one small file; the
 * finer ones are cut into grid cells, so the map fetches only the cells in view and only the detail the zoom needs.
 * `index.json` lists the taluka names and, per level, each cell's file and the box its lines cover.
 *
 *   pnpm fetch:talukas
 *
 * geoBoundaries IND ADM3 (sub-districts) is ODbL and dates from 2018, so talukas created since then are missing
 * and the map must credit "geoBoundaries". Its sub-districts carry no state or district, so each one is placed by
 * testing a point inside it against the ADM1 (state) and ADM2 (district) borders from the same release.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT_DIR = resolve(import.meta.dirname, "../apps/web/public/geo/talukas");
const API = "https://www.geoboundaries.org/api/current/gbOpen/IND";
const STATE = "Gujarat";
/**
 * Levels of detail. `tolerance` is how far, in degrees, a simplified line may stray from the source (0.01° ≈ 1 km);
 * `cell` is the grid size in degrees, or null for one file.
 */
const LEVELS = [
  { minZoom: 0, tolerance: 0.01, cell: null },
  { minZoom: 9, tolerance: 0.003, cell: 1 },
  { minZoom: 11, tolerance: 0.0005, cell: 0.5 },
] as const;

type Ring = [number, number][]; // [lng, lat], as GeoJSON stores it
type Geometry = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
type Feature = { properties: { shapeName: string; shapeID: string }; geometry: Geometry };
type Meta = { simplifiedGeometryGeoJSON: string; boundaryYearRepresented: string; boundaryLicense: string };

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function level(adm: "ADM1" | "ADM2" | "ADM3") {
  const meta = await getJson<Meta>(`${API}/${adm}/`);
  console.log(`${adm}: downloading ${meta.simplifiedGeometryGeoJSON}`);
  const data = await getJson<{ features: Feature[] }>(meta.simplifiedGeometryGeoJSON);
  return { meta, features: data.features };
}

/** Outer rings only; holes in a taluka are too rare to matter for a border line or a containment test. */
const polygons = (g: Geometry): Ring[][] => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

function ringArea(r: Ring) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i]!;
    const [x2, y2] = r[(i + 1) % r.length]!;
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

function inRing([x, y]: [number, number], r: Ring) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i]!;
    const [xj, yj] = r[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const inGeometry = (p: [number, number], g: Geometry) => polygons(g).some((poly) => inRing(p, poly[0]!));

/**
 * A point inside the shape: the centroid of its largest part, or, when that falls outside (a crescent-shaped
 * taluka), the middle of the longest horizontal run through that part.
 */
function insidePoint(g: Geometry): [number, number] {
  const outer = polygons(g)
    .map((p) => p[0]!)
    .sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0]!;
  const a = ringArea(outer);
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < outer.length; i++) {
    const [x1, y1] = outer[i]!;
    const [x2, y2] = outer[(i + 1) % outer.length]!;
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  const c: [number, number] = [cx / (6 * a), cy / (6 * a)];
  if (inRing(c, outer)) return c;
  const y = c[1];
  const xs: number[] = [];
  for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
    const [xi, yi] = outer[i]!;
    const [xj, yj] = outer[j]!;
    if (yi > y !== yj > y) xs.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
  }
  xs.sort((p, q) => p - q);
  let best: [number, number] = [outer[0]![0], outer[0]![1]];
  let width = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1]! - xs[i]! > width) {
      width = xs[i + 1]! - xs[i]!;
      best = [(xs[i]! + xs[i + 1]!) / 2, y];
    }
  }
  return best;
}

type Pt = [number, number]; // [lat, lng], as the map takes it
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const key = (p: Pt) => `${p[0]},${p[1]}`;

/** Douglas–Peucker: keep the points that bend the line by more than the tolerance; the ends always stay. */
function simplify(line: Pt[], tolerance: number): Pt[] {
  if (line.length < 3) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ay, ax] = line[a]!;
    const [by, bx] = line[b]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let far = -1;
    let best = tolerance;
    for (let i = a + 1; i < b; i++) {
      const [py, px] = line[i]!;
      const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > best) {
        best = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/**
 * Every taluka border once. Neighbouring talukas share their border, so drawing each outline would draw it twice;
 * instead each ring is cut into runs of segments not drawn yet. Each run is later simplified on its own, so both
 * neighbours keep the same simplified line.
 */
function borderLines(rings: Ring[]): Pt[][] {
  const seen = new Set<string>();
  const runs: Pt[][] = [];
  for (const ring of rings) {
    const pts: Pt[] = [];
    for (const [x, y] of ring) {
      const p: Pt = [r4(y), r4(x)];
      const last = pts.at(-1);
      if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
    }
    let run: Pt[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const ka = key(pts[i]!);
      const kb = key(pts[i + 1]!);
      const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      if (seen.has(k)) {
        if (run.length > 1) runs.push(run);
        run = [];
        continue;
      }
      seen.add(k);
      if (!run.length) run.push(pts[i]!);
      run.push(pts[i + 1]!);
    }
    if (run.length > 1) runs.push(run);
  }
  return runs;
}

type Box = [number, number, number, number]; // south, west, north, east

function boxOf(paths: Pt[][]): Box {
  let [s, w, n, e] = [90, 180, -90, -180];
  for (const path of paths)
    for (const [lat, lng] of path) {
      s = Math.min(s, lat);
      n = Math.max(n, lat);
      w = Math.min(w, lng);
      e = Math.max(e, lng);
    }
  return [s, w, n, e];
}

/**
 * One level: simplify every line, then group lines into grid cells by the middle of their box. A line can reach
 * past its cell, so each cell records the box of all its lines, and the map fetches every cell whose box is in view.
 */
function writeLevel(runs: Pt[][], level: (typeof LEVELS)[number], index: number) {
  const lines = runs.map((r) => simplify(r, level.tolerance)).filter((p) => p.length >= 2);
  const groups = new Map<string, Pt[][]>();
  for (const line of lines) {
    const [s, w, n, e] = boxOf([line]);
    const id = level.cell
      ? `${Math.floor((s + n) / 2 / level.cell)}_${Math.floor((w + e) / 2 / level.cell)}`
      : "all";
    groups.set(id, [...(groups.get(id) ?? []), line]);
  }
  const cells = [...groups].map(([id, paths]) => {
    const file = `l${index}-${id}.json`;
    writeFileSync(resolve(OUT_DIR, file), JSON.stringify({ borders: paths }));
    return { file, box: boxOf(paths), points: paths.reduce((n, p) => n + p.length, 0) };
  });
  const points = cells.reduce((n, c) => n + c.points, 0);
  const biggest = Math.max(...cells.map((c) => c.points));
  console.log(`level ${index} (zoom ${level.minZoom}+): ${cells.length} files, ${points} points, largest file ${biggest}`);
  return { minZoom: level.minZoom, cells: cells.map(({ file, box }) => ({ file, box })) };
}

/** "Ghograpar (Pt)" is the source's mark for a sub-district split across a district line. */
const cleanName = (s: string) => s.replace(/\s*\(Pt\)\s*$/i, "").trim();
/** The source spells some names with diacritics ("Gujarāt"), so compare without them. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

async function main() {
  const [adm1, adm2, adm3] = [await level("ADM1"), await level("ADM2"), await level("ADM3")];
  const state = adm1.features.find((f) => plain(f.properties.shapeName) === plain(STATE));
  if (!state) throw new Error(`${STATE} not found in ADM1`);
  const districts = adm2.features
    .filter((f) => inGeometry(insidePoint(f.geometry), state.geometry))
    .map((f) => ({ name: cleanName(f.properties.shapeName), geometry: f.geometry }));
  console.log(`${districts.length} districts in ${STATE}`);

  const inState = adm3.features.filter((f) => inGeometry(insidePoint(f.geometry), state.geometry));
  const talukas = inState.map((f) => {
    const at = insidePoint(f.geometry);
    const district = districts.find((d) => inGeometry(at, d.geometry))?.name ?? null;
    return { id: f.properties.shapeID, name: cleanName(f.properties.shapeName), district, lat: r4(at[1]), lng: r4(at[0]) };
  });
  if (talukas.length < 150) throw new Error(`Only ${talukas.length} talukas found; refusing to overwrite the files`);
  talukas.sort((a, b) => (a.district ?? "").localeCompare(b.district ?? "") || a.name.localeCompare(b.name));
  const runs = borderLines(inState.flatMap((f) => polygons(f.geometry).map((p) => p[0]!)));

  // The folder holds only what this script writes, so old cells from a different grid do not linger.
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  const levels = LEVELS.map((level, i) => writeLevel(runs, level, i));
  const index = {
    attribution: "geoBoundaries (ODbL), sub-districts as of 2018",
    source: "https://www.geoboundaries.org",
    year: Number(adm3.meta.boundaryYearRepresented),
    fetchedOn: new Date().toISOString().slice(0, 10),
    talukas,
    levels,
  };
  const json = JSON.stringify(index);
  writeFileSync(resolve(OUT_DIR, "index.json"), json);
  console.log(`${talukas.length} talukas; index ${(json.length / 1024).toFixed(0)} KB → ${OUT_DIR}`);
  const missing = talukas.filter((t) => !t.district).map((t) => t.name);
  if (missing.length) console.log(`No district found for: ${missing.join(", ")}`);
}

await main();
