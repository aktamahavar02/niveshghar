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

/** Per-district sanity boxes. Promoters sometimes enter garbage coordinates: flagged, not dropped. */
const DISTRICT_BBOX: Record<string, { south: number; north: number; west: number; east: number }> = {
  Ahmedabad: { south: 22.1, north: 23.6, west: 71.8, east: 73.0 },
  Gandhinagar: { south: 22.9, north: 23.6, west: 72.3, east: 72.95 },
};

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Search GujRERA for each query, then fetch map polygons and merge into map-ready projects. */
export async function fetchProjects(
  queries: string[],
  log: (msg: string) => void = () => {},
): Promise<{ projects: (Property & { district: string })[]; flagged: number }> {
  const search = new Map<number, SearchRow>();
  for (const query of queries) {
    const json = await gpost<{ data: SearchRow[] | null }>("project_reg/public/global-search", {
      query,
      startWith: 0,
      dataSize: 25,
    });
    const projects = (json?.data ?? []).filter((r) => r.entityType === "PROJECT");
    for (const r of projects) search.set(r.entityId, r);
    log(`search "${query}": ${json?.data?.length ?? 0} rows, ${projects.length} projects`);
  }

  const ids = [...search.keys()];
  const mapped: MapRow[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const json = await gpost<{ data: MapRow[] }>("maplocation/public/getProjectMapView", ids.slice(i, i + 100));
    mapped.push(...(json?.data ?? []));
  }

  let flagged = 0;
  const projects = mapped.flatMap((m) => {
    const s = search.get(m.projectId);
    const polygon = m.coordinates
      .map((c) => [round6(Number(c.lat)), round6(Number(c.lang))] as [number, number])
      .filter(([la, ln]) => Number.isFinite(la) && Number.isFinite(ln));
    if (!s || !(s.distName in DISTRICT_BBOX) || polygon.length === 0) return [];
    const lat = polygon.reduce((a, p) => a + p[0], 0) / polygon.length;
    const lng = polygon.reduce((a, p) => a + p[1], 0) / polygon.length;
    const box = DISTRICT_BBOX[s.distName]!;
    const badCoordinates = lat < box.south || lat > box.north || lng < box.west || lng > box.east;
    if (badCoordinates) {
      flagged++;
      log(`flagged ${s.entityName} (${s.regNo}): ${lat.toFixed(4)},${lng.toFixed(4)}`);
    }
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
        imageUid: s.imageUid ?? null,
        period: s.pdate,
        areaRange: [s.minarea, s.maxarea] as [number | null, number | null],
        costRange: [s.mincost, s.maxcost] as [number | null, number | null],
        lat,
        lng,
        badCoordinates,
        polygon,
        source: "gujrera" as const,
        district: s.distName,
      },
    ];
  });
  return { projects, flagged };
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
