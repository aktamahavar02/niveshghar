import { gget, gpost } from "./gujrera";
import type { Inventory, Property } from "./types";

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
  promotorName: string | null;
  projectType: string | null;
  promotorType: string | null;
  coordinates: { lat: string; lang: string }[];
};

/** Gujarat's extent. Promoters sometimes enter garbage coordinates: those are flagged, not dropped. */
const GUJARAT_BBOX = { south: 20.1, north: 24.7, west: 68.1, east: 74.5 };

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * The search also matches registration numbers (PR/GJ/<DISTRICT>/<TALUKA>/<AUTHORITY>/<TYPE CODE><no>/...),
 * so "RAA" or "PR/GJ/SURAT" lists thousands of projects in one call. Each result reveals more districts and
 * type codes to ask for, until nothing new turns up.
 */
function followUps(rows: Iterable<SearchRow>, done: Set<string>): string[] {
  const out = new Set<string>();
  for (const r of rows) {
    const [pr, gj, district] = r.regNo.split("/");
    if (pr === "PR" && gj === "GJ" && district) out.add(`PR/GJ/${district}`);
    const code = /\/([A-Z]{3})\d{3,6}(?:\/|$)/.exec(r.regNo)?.[1];
    if (code) out.add(code);
    // Older numbers look like .../RN42AA09942/...: the type letter plus N is the code to ask for.
    const old = /\/([A-Z]N)\d+AA\d+(?:\/|$)/.exec(r.regNo)?.[1];
    if (old) out.add(`/${old}`);
  }
  return [...out].filter((q) => !done.has(q.toLowerCase()));
}

/**
 * Search GujRERA for each query, then fetch map polygons and merge into projects. Every project found is
 * kept: one with no map location comes back with null coordinates. With `expand`, also asks for the
 * districts and type codes seen in the results.
 */
export async function fetchProjects(
  queries: string[],
  log: (msg: string) => void = () => {},
  opts: { expand?: boolean } = {},
): Promise<{ projects: (Property & { district: string })[]; flagged: number; unlocated: number }> {
  const search = new Map<number, SearchRow>();
  const done = new Set<string>();
  let queue = queries;
  while (queue.length) {
    for (const query of queue) {
      done.add(query.toLowerCase());
      const json = await gpost<{ data: SearchRow[] | null }>("project_reg/public/global-search", {
        query,
        startWith: 0,
        dataSize: 25,
      });
      const projects = (json?.data ?? []).filter((r) => r.entityType === "PROJECT");
      const before = search.size;
      for (const r of projects) search.set(r.entityId, r);
      // "new" here is new to this run (not returned by an earlier query), not new to the database.
      log(`search "${query}": ${projects.length} projects, ${search.size - before} not seen earlier this run`);
    }
    queue = opts.expand ? followUps(search.values(), done) : [];
  }

  const ids = [...search.keys()];
  const mapped = new Map<number, MapRow>();
  for (let i = 0; i < ids.length; i += 100) {
    const json = await gpost<{ data: MapRow[] }>("maplocation/public/getProjectMapView", ids.slice(i, i + 100));
    for (const m of json?.data ?? []) mapped.set(m.projectId, m);
  }

  let flagged = 0;
  let unlocated = 0;
  const projects = [...search.values()].map((s) => {
    const m = mapped.get(s.entityId);
    const polygon = (m?.coordinates ?? [])
      .map((c) => [round6(Number(c.lat)), round6(Number(c.lang))] as [number, number])
      .filter(([la, ln]) => Number.isFinite(la) && Number.isFinite(ln));
    const located = polygon.length > 0;
    const lat = located ? polygon.reduce((a, p) => a + p[0], 0) / polygon.length : null;
    const lng = located ? polygon.reduce((a, p) => a + p[1], 0) / polygon.length : null;
    const box = GUJARAT_BBOX;
    const badCoordinates =
      lat != null && lng != null && (lat < box.south || lat > box.north || lng < box.west || lng > box.east);
    if (!located) unlocated++;
    if (badCoordinates) {
      flagged++;
      log(`flagged ${s.entityName} (${s.regNo}): ${lat!.toFixed(4)},${lng!.toFixed(4)}`);
    }
    return {
      id: s.entityId,
      name: s.entityName,
      regNo: s.regNo,
      promoter: m?.promotorName ?? null,
      promoterType: m?.promotorType ?? null,
      projectType: s.ptype ?? m?.projectType ?? null,
      description: s.description?.trim() || null,
      address: s.address,
      pinCode: s.pinCode,
      imageUid: s.imageUid ?? null,
      period: s.pdate,
      areaRange: [s.minarea, s.maxarea] as [number | null, number | null],
      costRange: [s.mincost, s.maxcost] as [number | null, number | null],
      lat,
      lng,
      badCoordinates,
      polygon: located ? polygon : null,
      source: "gujrera" as const,
      district: s.distName,
    };
  });
  return { projects, flagged, unlocated };
}

/**
 * Booked / unbooked counts per block from the promoter's latest quarterly filing (Form 3).
 * Only block totals are read; the per-unit endpoint with allottee names is never used here.
 */
export async function fetchInventory(id: number): Promise<Inventory | null> {
  const [chart, last] = await Promise.all([
    gget<{ data: { bname: string; booked: string; unbooked: string }[] | null }>(
      `dashboard/get-all-block-chart-details-by-id/${id}`,
    ),
    gget<{ data: string | null }>(`project_reg/project/last-submitted-date/${id}`),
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
