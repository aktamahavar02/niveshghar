import { db } from "@niveshghar/db";
import * as t from "@niveshghar/db/schema/rera";
import { and, asc, desc, eq, gt, inArray, type SQL, sql } from "drizzle-orm";

import { BEHIND_BAD } from "./health";
import type { DetailData } from "./detail-fetch";
import type { NearbyData } from "./nearby";
import type {
  Bounds,
  DeclaredProfile,
  Inventory,
  ListSort,
  MapCluster,
  MapProject,
  AreaPrice,
  PriceGrid,
  ProjectCriteria,
  Professional,
  ProjectListPage,
  Property,
  ProjectBasic,
  ProjectDetail,
  Quarter,
  QuarterStatus,
  SavedProjects,
  SearchInput,
  SearchResult,
} from "./types";
import {
  DETAIL_REFRESH_DAYS,
  KNOWN_TYPES,
  MAX_RATE_PER_SQM,
  MIN_RATE_PER_SQM,
  OTHER_TYPE,
  PRICE_MIN_PROJECTS,
  RECENT_FROM,
} from "./types";

type DbOrTx = typeof db;

const chunk = <T>(arr: T[], n: number) =>
  Array.from({ length: Math.ceil(arr.length / n) }, (_, i) =>
    arr.slice(i * n, i * n + n),
  );

/**
 * Insert-or-update list-level project data. Detail columns are left untouched.
 * Returns how many rows were new to the table and how many already existed.
 */
export async function upsertProjects(
  list: (Property & { district?: string })[],
): Promise<{ inserted: number; updated: number }> {
  const now = new Date();
  let inserted = 0;
  for (const part of chunk(list, 300)) {
    const rows = await db
      .insert(t.project)
      .values(
        part.map((p) => ({
          id: p.id,
          name: p.name,
          regNo: p.regNo,
          promoterName: p.promoter,
          promoterType: p.promoterType,
          projectType: p.projectType,
          description: p.description,
          address: p.address,
          pinCode: p.pinCode?.slice(0, 6) ?? null,
          district: p.district ?? null,
          lat: p.lat,
          lng: p.lng,
          badCoordinates: p.badCoordinates,
          polygon: p.polygon ?? null,
          registrationPeriod: p.period,
          unitAreaMinM2: p.areaRange[0],
          unitAreaMaxM2: p.areaRange[1],
          unitCostMin: p.costRange[0],
          unitCostMax: p.costRange[1],
          coverImageUid: p.imageUid,
          fetchedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: t.project.id,
        set: {
          name: sql`excluded.name`,
          regNo: sql`excluded.reg_no`,
          // A run where the map call failed must not blank what an earlier run found.
          promoterName: sql`coalesce(excluded.promoter_name, project.promoter_name)`,
          promoterType: sql`coalesce(excluded.promoter_type, project.promoter_type)`,
          projectType: sql`excluded.project_type`,
          description: sql`excluded.description`,
          address: sql`excluded.address`,
          pinCode: sql`excluded.pin_code`,
          district: sql`excluded.district`,
          lat: sql`coalesce(excluded.lat, project.lat)`,
          lng: sql`coalesce(excluded.lng, project.lng)`,
          badCoordinates: sql`case when excluded.lat is null then project.bad_coordinates else excluded.bad_coordinates end`,
          polygon: sql`coalesce(excluded.polygon, project.polygon)`,
          registrationPeriod: sql`excluded.registration_period`,
          unitAreaMinM2: sql`excluded.unit_area_min_m2`,
          unitAreaMaxM2: sql`excluded.unit_area_max_m2`,
          unitCostMin: sql`excluded.unit_cost_min`,
          unitCostMax: sql`excluded.unit_cost_max`,
          coverImageUid: sql`excluded.cover_image_uid`,
          fetchedAt: sql`excluded.fetched_at`,
        },
      })
      // xmax is 0 on a freshly inserted row and set on one the conflict branch updated.
      .returning({ isNew: sql<boolean>`(xmax = 0)` });
    inserted += rows.filter((r) => r.isNew).length;
  }
  return { inserted, updated: list.length - inserted };
}

/** Append (or refresh) the inventory snapshot for the project's current filing date. */
export async function upsertInventory(
  projectId: number,
  inv: Inventory,
  tx: DbOrTx = db,
) {
  const [snap] = await tx
    .insert(t.inventorySnapshot)
    .values({
      projectId,
      asOf: inv.asOf,
      total: inv.total,
      booked: inv.booked,
      unbooked: inv.unbooked,
    })
    .onConflictDoUpdate({
      target: [t.inventorySnapshot.projectId, t.inventorySnapshot.asOf],
      set: {
        total: inv.total,
        booked: inv.booked,
        unbooked: inv.unbooked,
        fetchedAt: new Date(),
      },
    })
    .returning({ id: t.inventorySnapshot.id });
  await tx
    .delete(t.inventoryBlockSnapshot)
    .where(eq(t.inventoryBlockSnapshot.snapshotId, snap!.id));
  if (inv.blocks.length) {
    await tx.insert(t.inventoryBlockSnapshot).values(
      inv.blocks.map((b) => ({
        snapshotId: snap!.id,
        blockName: b.name,
        booked: b.booked,
        unbooked: b.unbooked,
      })),
    );
  }
}

/**
 * Replace all detail data for a project in one transaction and stamp `detail_fetched_at`.
 * `fetchedBy` is the submitting user, or null for the bulk script. `keepUnits` leaves the unit grid as it is,
 * for re-reading saved responses: the grid lists allottee names, so it is never kept on disk to re-read.
 * `fetchedAt` is when GujRERA sent the data; a re-read passes the original time so the copy does not look newer.
 */
export async function saveDetail(
  projectId: number,
  d: DetailData,
  fetchedBy: string | null = null,
  { keepUnits = false, fetchedAt = new Date() }: { keepUnits?: boolean; fetchedAt?: Date } = {},
) {
  await db.transaction(async (tx) => {
    let promoterId: number | null = null;
    if (d.promoter) {
      const { partners, ...p } = d.promoter;
      promoterId = p.id;
      const firm = { ...p, pinCode: p.pinCode?.slice(0, 6) ?? null };
      await tx
        .insert(t.promoter)
        .values(firm)
        .onConflictDoUpdate({
          target: t.promoter.id,
          set: { ...firm, fetchedAt: new Date() },
        });
      await tx
        .delete(t.promoterPartner)
        .where(eq(t.promoterPartner.promoterId, p.id));
      if (partners.length) {
        await tx
          .insert(t.promoterPartner)
          .values(partners.map((x) => ({ promoterId: p.id, ...x })));
      }
      await tx
        .delete(t.previousProject)
        .where(eq(t.previousProject.promoterId, p.id));
      if (d.previous.length) {
        await tx
          .insert(t.previousProject)
          .values(d.previous.map((x) => ({ promoterId: p.id, ...x })));
      }
    }

    await tx
      .update(t.project)
      .set({
        ...d.project,
        promoterId,
        detailFetchedAt: fetchedAt,
        detailFetchedBy: fetchedBy,
      })
      .where(eq(t.project.id, projectId));

    // Blocks (stages cascade)
    await tx
      .delete(t.projectBlock)
      .where(eq(t.projectBlock.projectId, projectId));
    for (const b of d.blocks) {
      const [row] = await tx
        .insert(t.projectBlock)
        .values({
          projectId,
          name: b.name,
          startDate: b.startDate,
          endDate: b.endDate,
          progressPct: b.progressPct,
          floors: b.floors,
          lifts: b.lifts,
          slabs: b.slabs,
          slabsDone: b.slabsDone,
          unitsBooked: b.unitsBooked,
        })
        .onConflictDoNothing()
        .returning({ id: t.projectBlock.id });
      if (row && b.stages.length) {
        await tx
          .insert(t.blockStage)
          .values(b.stages.map((s) => ({ blockId: row.id, ...s })));
      }
    }

    const replace = async <T extends { projectId: number }>(
      table: any,
      rows: T[],
    ) => {
      await tx.delete(table).where(eq(table.projectId, projectId));
      for (const part of chunk(rows, 500))
        await tx.insert(table).values(part).onConflictDoNothing();
    };
    await replace(
      t.projectAmenity,
      d.amenities.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.progressPoint,
      d.trend.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.quarterFiling,
      d.quarters.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.annualFiling,
      d.annual.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.filingCertificate,
      d.certificates.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.projectDocument,
      d.docs.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.buildingUsePermission,
      d.permissions.map((x) => ({ projectId, ...x })),
    );
    await replace(
      t.projectProfessional,
      d.professionals.map((x) => ({ projectId, ...x })),
    );
    if (!keepUnits)
      await replace(
        t.projectUnit,
        d.units.map((x) => ({ projectId, ...x })),
      );
    await replace(
      t.projectPhoto,
      d.photos.map((fileUid, i) => ({ projectId, fileUid, sortOrder: i })),
    );

    if (d.inventory)
      await upsertInventory(projectId, d.inventory, tx as unknown as DbOrTx);
  });
}

const POLYGON_ZOOM = 14;
const MAX_POLYGONS = 400;

/** Letters and digits only, one space between words: "S.G. Highway" and "sg  highway" compare alike. */
const normalized = (col: SQL) =>
  sql`regexp_replace(lower(${col}), '[^[:alnum:]]+', ' ', 'g')`;
const haystack = sql`p.search_text`;

/** pg_trgm is optional: typo matching switches on by itself once the extension is installed. */
let trigram: { at: number; on: boolean } | null = null;
async function hasTrigram(): Promise<boolean> {
  if (trigram && Date.now() - trigram.at < 60_000) return trigram.on;
  const on = await db
    .execute(sql`select 1 from pg_extension where extname = 'pg_trgm'`)
    .then((r) => r.rows.length > 0)
    .catch(() => false);
  trigram = { at: Date.now(), on };
  return on;
}

/** Words of a search, lower case, letters and digits only. */
export function searchTokens(q: string): string[] {
  const out: string[] = [];
  let initials = "";
  // "S.G. Highway" is typed many ways; single letters in a row become one word ("sg").
  for (const w of q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)) {
    if ([...w].length === 1 && /\p{L}/u.test(w)) {
      initials += w;
      continue;
    }
    if (initials) out.push(initials);
    initials = "";
    out.push(w);
  }
  if (initials) out.push(initials);
  return out.slice(0, 8);
}

/** Which projects a request is about, before the type / booked / recent filters. */
type Scope = { where: SQL; rank: SQL | null; closeMatch: boolean };

/**
 * Projects in scope: inside the viewport, or matching the text search anywhere. The viewport test is a plain
 * lat/lng range on `project_geo_idx`: no PostGIS needed.
 *
 * A text search needs every word somewhere in the name, promoter, address or registration number, in any
 * order and ignoring punctuation and case ("shela west" finds "West Gate, Shela"). Best matches come first.
 * When nothing matches and pg_trgm is installed, it falls back to the closest spellings (`closeMatch`).
 */
async function resolveScope(
  input: Pick<SearchInput, "bbox" | "query">,
): Promise<Scope> {
  const tokens = searchTokens(input.query ?? "");
  if (!input.query?.trim()) {
    const b = input.bbox;
    return {
      where: b ? bboxWhere(b) : sql`true`,
      rank: null,
      closeMatch: false,
    };
  }
  // One letter would match nearly every project: the screen asks for more instead.
  if ([...tokens.join("")].length < 2)
    return { where: sql`false`, rank: null, closeMatch: false };

  const phrase = tokens.join(" ");
  const every = (text: SQL) =>
    sql.join(
      tokens.map((t) => sql`${text} like ${`%${t}%`}`),
      sql` and `,
    );
  const name = normalized(sql`p.name`);
  const where = sql`((${every(haystack)}) or replace(${haystack}, ' ', '') like ${`%${tokens.join("")}%`})`;
  const rank = sql`(
    (case when ${name} = ${phrase} then 1000 else 0 end)
    + (case when ${name} like ${`${phrase}%`} then 300 else 0 end)
    + (case when ${name} like ${`%${phrase}%`} then 200 else 0 end)
    + (case when ${every(name)} then 150 else 0 end)
    + (case when lower(p.reg_no) like ${`%${(input.query ?? "").trim().toLowerCase()}%`} then 120 else 0 end)
    + (case when ${normalized(sql`coalesce(p.promoter_name, '')`)} like ${`%${phrase}%`} then 60 else 0 end)
    + (case when p.lat is not null and not p.bad_coordinates then 5 else 0 end)
  )`;
  const found = await db.execute(
    sql`select exists (select 1 from project p where ${where}) as found`,
  );
  if ((found.rows[0] as { found: boolean }).found || !(await hasTrigram())) {
    return { where, rank, closeMatch: false };
  }

  const close = sql.join(
    tokens.map((t) => sql`word_similarity(${t}, ${haystack}) >= 0.5`),
    sql` and `,
  );
  const score = sql.join(
    tokens.map((t) => sql`word_similarity(${t}, ${haystack})`),
    sql` + `,
  );
  const any = await db.execute(
    sql`select exists (select 1 from project p where ${close}) as found`,
  );
  return {
    where: close,
    rank: sql`(${score})`,
    closeMatch: (any.rows[0] as { found: boolean }).found,
  };
}

const bboxWhere = (b: Bounds) =>
  sql`p.lat between ${b.south} and ${b.north} and p.lng between ${b.west} and ${b.east}`;

const LOCATED = sql`(p.bad_coordinates = false and p.lat is not null and p.lng is not null)`;
/** Estimated ₹ per m²: mid unit cost over mid unit area, the same as `pricePerArea` in format.ts. */
const RATE = sql`((p.cost_low + p.cost_high) / (p.area_low_m2 + p.area_high_m2))`;
/** All four ranges filed, and the estimate inside believable limits. */
const HAS_RATE = sql`(p.cost_low > 0 and p.cost_high > 0 and p.area_low_m2 > 0 and p.area_high_m2 > 0
  and ${RATE} between ${MIN_RATE_PER_SQM} and ${MAX_RATE_PER_SQM})`;
const TYPE_KEY = sql`(case when p.project_type in (${sql.join(
  KNOWN_TYPES.map((k) => sql`${k}`),
  sql`, `,
)}) then p.project_type else ${OTHER_TYPE} end)`;
const FULLY_BOOKED = sql`(i.total > 0 and i.unbooked = 0)`;
const IS_RECENT = sql`(i.as_of >= ${RECENT_FROM})`;
const LATEST_INVENTORY = sql`
  left join lateral (
    select s.total, s.booked, s.unbooked, s.as_of
    from inventory_snapshot s
    where s.project_id = p.id
    order by s.fetched_at desc
    limit 1
  ) i on true`;

/** The RERA deadline as ISO text, the same choice `readBasic` makes. Text, so a malformed date cannot fail a query. */
const PERIOD_END = sql`substring(p.registration_period from '([0-9]{2}/[0-9]{2}/[0-9]{4})[[:space:]]*$')`;
const DEADLINE = sql`coalesce(p.extended_end_date::text, p.end_date::text,
  substring(${PERIOD_END} from 7 for 4) || '-' || substring(${PERIOD_END} from 4 for 2) || '-' || substring(${PERIOD_END} from 1 for 2))`;
/**
 * How many public health checks call a problem, for where `p` and `i` (LATEST_INVENTORY) are in the query.
 * Must agree with the "bad" rules for pace and deadline in `health.ts`, the only public checks that can be "bad".
 */
const PROBLEMS = sql`(
  (case when p.progress_overall_pct < 100
         and round(p.time_elapsed_pct - p.progress_overall_pct) >= ${sql.raw(String(BEHIND_BAD))} then 1 else 0 end)
  + (case when ${DEADLINE} <= current_date::text and p.progress_overall_pct < 100 then 1 else 0 end))`;

/** The sidebar's filters, for use where `p` and `i` (LATEST_INVENTORY) are in the query. */
function filterWhere(c: ProjectCriteria): SQL {
  const parts: SQL[] = [sql`true`];
  if (c.types.length)
    parts.push(
      sql`${TYPE_KEY} in (${sql.join(
        c.types.map((t) => sql`${t}`),
        sql`, `,
      )})`,
    );
  // A project with no usable value cannot be said to match, so it drops out while the filter is on.
  if (c.budgetMin != null) parts.push(sql`p.cost_high >= ${c.budgetMin}`);
  if (c.budgetMax != null) parts.push(sql`p.cost_low <= ${c.budgetMax}`);
  if (c.sizeMinM2 != null) parts.push(sql`p.area_high_m2 >= ${c.sizeMinM2}`);
  if (c.sizeMaxM2 != null) parts.push(sql`p.area_low_m2 <= ${c.sizeMaxM2}`);
  // "By end of 2027" means still to come by then: a deadline already in the past is a delayed or finished
  // project, not one being handed over in the window the buyer asked about.
  if (c.possessionByYear != null)
    parts.push(
      sql`p.possession_year between extract(year from current_date)::int and ${c.possessionByYear}`,
    );
  if (c.hideFullyBooked) parts.push(sql`not coalesce(${FULLY_BOOKED}, false)`);
  if (c.recentOnly) parts.push(sql`coalesce(${IS_RECENT}, false)`);
  if (c.hideProblems) parts.push(sql`${PROBLEMS} = 0`);
  return sql.join(parts, sql` and `);
}

/** Above this many projects in scope, the map gets grouped counts instead of one dot each. */
const MAX_MARKERS = 250;
/** From here in, a viewport is small enough to always show the projects themselves. */
const ALWAYS_MARKERS_ZOOM = 15;
/** Phones lag with far fewer markers. Their smaller screen also fits fewer projects at any zoom. */
const COMPACT_MAX_MARKERS = 100;
const COMPACT_ALWAYS_MARKERS_ZOOM = 17;
/** Width of a group on screen, in pixels. */
const CLUSTER_PX = 80;

/** Counts for the sidebar, and what the map needs: real projects when there are few enough, else groups. */
export async function readMapData(
  input: SearchInput,
): Promise<Omit<SearchResult, "flagged">> {
  const scope = await resolveScope(input);
  const filtered = filterWhere(input.criteria);
  const counted = await db.execute(sql`
    select ${TYPE_KEY} as type_key,
           count(*)::int as total,
           count(*) filter (where ${filtered})::int as matching,
           count(*) filter (where ${filtered} and ${LOCATED})::int as located,
           min(p.lat) filter (where ${filtered} and ${LOCATED}) as south,
           max(p.lat) filter (where ${filtered} and ${LOCATED}) as north,
           min(p.lng) filter (where ${filtered} and ${LOCATED}) as west,
           max(p.lng) filter (where ${filtered} and ${LOCATED}) as east
    from project p
    ${LATEST_INVENTORY}
    where ${scope.where}${input.bbox && !input.query?.trim() ? sql` and ${LOCATED}` : sql``}
    group by 1
  `);

  const counts: SearchResult["counts"] = {
    total: 0,
    matching: 0,
    unlocated: 0,
    byType: {},
  };
  let located = 0;
  const box: Bounds = { south: 90, north: -90, west: 180, east: -180 };
  for (const r of counted.rows as Record<string, any>[]) {
    counts.total += r.total;
    counts.matching += r.matching;
    counts.byType[r.type_key] = r.total;
    located += r.located;
    if (r.south != null) {
      box.south = Math.min(box.south, Number(r.south));
      box.north = Math.max(box.north, Number(r.north));
      box.west = Math.min(box.west, Number(r.west));
      box.east = Math.max(box.east, Number(r.east));
    }
  }
  counts.unlocated = counts.matching - located;
  const bounds = located > 0 ? box : null;

  const searching = !!input.query?.trim();
  const maxMarkers = input.compact ? COMPACT_MAX_MARKERS : MAX_MARKERS;
  const alwaysMarkersZoom = input.compact
    ? COMPACT_ALWAYS_MARKERS_ZOOM
    : ALWAYS_MARKERS_ZOOM;
  const grouped =
    located > maxMarkers && (searching || input.zoom < alwaysMarkersZoom);
  const base = { counts, bounds, closeMatch: scope.closeMatch };
  if (grouped) {
    return {
      ...base,
      markers: [],
      inventory: {},
      polygons: {},
      clusters: await readClusters(scope, input, filtered),
    };
  }

  const rows = await projectRows(
    sql`${scope.where} and ${filtered}`,
    sql`p.id`,
    sql``,
    true,
  );
  const inventory: Record<string, Inventory> = {};
  for (const r of rows) if (r.inventory) inventory[r.project.id] = r.inventory;
  return {
    ...base,
    markers: rows.map((r) => r.project),
    inventory,
    clusters: [],
    // A search fits the map to its results, so the current zoom does not matter then.
    polygons: await readPolygons(
      rows.map((r) => r.project.id),
      searching ? Number.POSITIVE_INFINITY : input.zoom,
    ),
  };
}

/**
 * One row per grid cell. The cells are fixed to the world and a viewport is widened to whole cells, so each
 * group holds the same projects and stays in place while the map pans.
 */
async function readClusters(
  scope: Scope,
  input: SearchInput,
  filtered: SQL,
): Promise<MapCluster[]> {
  const cell = (360 / 2 ** Math.round(input.zoom)) * (CLUSTER_PX / 256);
  const b = input.query?.trim() ? null : input.bbox;
  const where = b
    ? bboxWhere({
        south: Math.floor(b.south / cell) * cell,
        north: Math.ceil(b.north / cell) * cell,
        west: Math.floor(b.west / cell) * cell,
        east: Math.ceil(b.east / cell) * cell,
      })
    : scope.where;
  const res = await db.execute(sql`
    select floor(p.lat / ${cell})::int as y, floor(p.lng / ${cell})::int as x,
           count(*)::int as count,
           avg(p.lat) as lat, avg(p.lng) as lng,
           min(p.lat) as south, max(p.lat) as north, min(p.lng) as west, max(p.lng) as east,
           min(p.id) as project_id, min(p.project_type) as project_type
    from project p
    ${LATEST_INVENTORY}
    where ${where} and ${LOCATED} and ${filtered}
    group by 1, 2
  `);
  return (res.rows as Record<string, any>[]).map((r) => {
    const single = r.count === 1;
    return {
      key: `${r.y}:${r.x}`,
      count: r.count,
      lat: Number(r.lat),
      lng: Number(r.lng),
      bounds: {
        south: Number(r.south),
        north: Number(r.north),
        west: Number(r.west),
        east: Number(r.east),
      },
      projectId: single ? Number(r.project_id) : null,
      projectType: single ? (r.project_type as string | null) : null,
    };
  });
}

export const LIST_PAGE_SIZE = 50;

/** ORDER BY for the sidebar. Projects without the sort value always go last. */
function listOrder(sort: ListSort, rank: SQL | null): SQL {
  const dir = sort.endsWith("asc") ? sql`asc` : sql`desc`;
  const rate = RATE;
  switch (sort) {
    case "relevance":
      return rank ? sql`${rank} desc, p.id` : sql`p.id`;
    case "cost-asc":
    case "cost-desc":
      return sql`p.cost_low ${dir} nulls last, p.id`;
    case "ppsf-asc":
    case "ppsf-desc":
      return sql`(case when ${rate} between ${MIN_RATE_PER_SQM} and ${MAX_RATE_PER_SQM} then ${rate} end) ${dir} nulls last, p.id`;
    case "sold-asc":
    case "sold-desc":
      return sql`(case when i.total > 0 then i.booked::numeric / i.total end) ${dir} nulls last, p.id`;
  }
}

/** One page of a project list. Only a map viewport leaves out projects with no map location. */
export async function readProjectList(
  input: Pick<SearchInput, "bbox" | "query" | "criteria"> & {
    sort: ListSort;
    offset: number;
  },
): Promise<ProjectListPage> {
  const scope = await resolveScope(input);
  const rows = await projectRows(
    sql`${scope.where} and ${filterWhere(input.criteria)}`,
    listOrder(input.sort, scope.rank),
    sql``,
    !!input.bbox && !input.query?.trim(),
    { limit: LIST_PAGE_SIZE + 1, offset: input.offset },
  );
  const page = rows.slice(0, LIST_PAGE_SIZE);
  const inventory: Record<string, Inventory> = {};
  for (const r of page) if (r.inventory) inventory[r.project.id] = r.inventory;
  return {
    items: page.map((r) => r.project),
    inventory,
    nextOffset:
      rows.length > LIST_PAGE_SIZE ? input.offset + LIST_PAGE_SIZE : null,
  };
}

/**
 * Lean projects with their latest inventory. `where` and `orderBy` may use alias `p`, and `up` if joined.
 * `plottedOnly` drops projects with no usable map location.
 */
export async function projectRows(
  where: SQL,
  orderBy: SQL,
  join: SQL = sql``,
  plottedOnly = false,
  page?: { limit: number; offset: number },
) {
  const res = await db.execute(sql`
    select p.id, p.name, p.promoter_name, p.project_type, p.address, p.lat, p.lng, p.bad_coordinates,
           p.area_low_m2, p.area_high_m2, p.cost_low, p.cost_high,
           i.total, i.booked, i.unbooked, i.as_of, ${PROBLEMS} as problems
    from project p
    ${join}
    left join lateral (
      select s.total, s.booked, s.unbooked, s.as_of
      from inventory_snapshot s
      where s.project_id = p.id
      order by s.fetched_at desc
      limit 1
    ) i on true
    where ${plottedOnly ? sql`p.bad_coordinates = false and p.lat is not null and` : sql``} ${where}
    order by ${orderBy}
    ${page ? sql`limit ${page.limit} offset ${page.offset}` : sql``}
  `);
  const n = (v: unknown) => (v == null ? null : Number(v));
  return (res.rows as Record<string, any>[]).map((r) => ({
    project: {
      id: r.id as number,
      name: r.name as string,
      promoter: (r.promoter_name as string) ?? null,
      projectType: (r.project_type as string) ?? null,
      address: (r.address as string) ?? null,
      lat: r.lat == null || r.bad_coordinates ? null : Number(r.lat),
      lng: r.lng == null || r.bad_coordinates ? null : Number(r.lng),
      areaRange: [n(r.area_low_m2), n(r.area_high_m2)] as [
        number | null,
        number | null,
      ],
      costRange: [n(r.cost_low), n(r.cost_high)] as [
        number | null,
        number | null,
      ],
      problems: Number(r.problems),
    } satisfies MapProject,
    inventory:
      r.total == null
        ? null
        : ({
            total: Number(r.total),
            booked: Number(r.booked),
            unbooked: Number(r.unbooked),
            asOf: (r.as_of as string) ?? null,
            blocks: [],
          } satisfies Inventory),
  }));
}

/** A user's saved projects, newest save first. */
export async function readSavedProjects(
  userId: string,
): Promise<SavedProjects> {
  const rows = await projectRows(
    sql`up.user_id = ${userId}`,
    sql`up.created_at desc`,
    sql`join user_projects up on up.project_id = p.id`,
  );
  const inventory: Record<string, Inventory> = {};
  for (const r of rows) if (r.inventory) inventory[r.project.id] = r.inventory;
  return {
    markers: rows.map((r) => r.project),
    inventory,
    // The map fits to these, so the current zoom does not matter.
    polygons: await readPolygons(
      rows.map((r) => r.project.id),
      Number.POSITIVE_INFINITY,
    ),
  };
}

export async function readSavedIds(userId: string): Promise<number[]> {
  const rows = await db
    .select({ id: t.userProjects.projectId })
    .from(t.userProjects)
    .where(eq(t.userProjects.userId, userId));
  return rows.map((r) => r.id);
}

/** Save or unsave. Repeating either is harmless. Returns false if the project does not exist. */
export async function setProjectSaved(
  userId: string,
  projectId: number,
  saved: boolean,
): Promise<boolean> {
  if (!saved) {
    await db
      .delete(t.userProjects)
      .where(
        and(
          eq(t.userProjects.userId, userId),
          eq(t.userProjects.projectId, projectId),
        ),
      );
    return true;
  }
  const [p] = await db
    .select({ id: t.project.id })
    .from(t.project)
    .where(eq(t.project.id, projectId));
  if (!p) return false;
  await db
    .insert(t.userProjects)
    .values({ userId, projectId })
    .onConflictDoNothing();
  return true;
}

export async function countFlagged(): Promise<number> {
  const [r] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(t.project)
    .where(eq(t.project.badCoordinates, true));
  return r?.c ?? 0;
}

/** Outlines for the given projects, only when zoomed in and few enough to be worth sending. */
export async function readPolygons(
  ids: number[],
  zoom: number,
): Promise<Record<string, [number, number][]>> {
  if (zoom < POLYGON_ZOOM || ids.length === 0 || ids.length > MAX_POLYGONS)
    return {};
  const rows = await db
    .select({ id: t.project.id, polygon: t.project.polygon })
    .from(t.project)
    .where(inArray(t.project.id, ids));
  const out: Record<string, [number, number][]> = {};
  for (const r of rows)
    if (r.polygon && r.polygon.length >= 3) out[r.id] = r.polygon;
  return out;
}

/** When the project list was last refreshed by the bulk fetch (newest `fetched_at`), or null if empty. */
export async function latestProjectFetch(): Promise<Date | null> {
  const [r] = await db
    .select({ at: sql<Date | null>`max(${t.project.fetchedAt})` })
    .from(t.project);
  return r?.at ? new Date(r.at) : null;
}

/** "12/04/2023 - 31/07/2028", the format of GujRERA's bulk list, gives "2028-07-31". */
function periodEnd(period: string | null): string | null {
  const m = /-\s*(\d{2})\/(\d{2})\/(\d{4})\s*$/.exec(period ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Saved facts for one project, with the latest inventory and its block breakdown. */
export async function readBasic(
  projectId: number,
): Promise<ProjectBasic | null> {
  const [p] = await db
    .select()
    .from(t.project)
    .where(eq(t.project.id, projectId));
  if (!p) return null;
  const [snap] = await db
    .select()
    .from(t.inventorySnapshot)
    .where(eq(t.inventorySnapshot.projectId, projectId))
    .orderBy(desc(t.inventorySnapshot.fetchedAt))
    .limit(1);
  const blocks = snap
    ? await db
        .select()
        .from(t.inventoryBlockSnapshot)
        .where(eq(t.inventoryBlockSnapshot.snapshotId, snap.id))
    : [];
  const deadline =
    p.extendedEndDate ?? p.endDate ?? periodEnd(p.registrationPeriod);
  return {
    project: {
      id: p.id,
      name: p.name,
      promoter: p.promoterName,
      projectType: p.projectType,
      address: p.address,
      lat: p.badCoordinates ? null : p.lat,
      lng: p.badCoordinates ? null : p.lng,
      areaRange: [p.areaLowM2, p.areaHighM2],
      costRange: [p.costLow, p.costHigh],
    },
    promoterId: p.promoterId,
    polygon: p.polygon ?? [],
    badCoordinates: p.badCoordinates,
    regNo: p.regNo,
    promoterType: p.promoterType,
    pinCode: p.pinCode,
    period: p.registrationPeriod,
    description: p.description,
    coverUid: p.coverImageUid,
    inventory: snap
      ? {
          total: snap.total,
          booked: snap.booked,
          unbooked: snap.unbooked,
          asOf: snap.asOf,
          blocks: blocks.map((b) => ({
            name: b.blockName,
            booked: b.booked,
            unbooked: b.unbooked,
          })),
        }
      : null,
    possession: deadline
      ? { date: deadline, extended: !!p.extendedEndDate }
      : null,
    progress:
      p.progressOverallPct != null || p.timeElapsedPct != null
        ? { overall: p.progressOverallPct, timeElapsed: p.timeElapsedPct }
        : null,
  };
}

/** How many project details this user has supplied within the window. Works across server instances. */
export async function recentSubmissionCount(
  userId: string,
  windowMs: number,
): Promise<number> {
  const [r] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(t.project)
    .where(
      and(
        eq(t.project.detailFetchedBy, userId),
        gt(t.project.detailFetchedAt, new Date(Date.now() - windowMs)),
      ),
    );
  return r?.c ?? 0;
}

export async function getDetailMeta(projectId: number) {
  const [r] = await db
    .select({
      id: t.project.id,
      promoterId: t.project.promoterId,
      detailFetchedAt: t.project.detailFetchedAt,
      coverImageUid: t.project.coverImageUid,
    })
    .from(t.project)
    .where(eq(t.project.id, projectId));
  return r ?? null;
}

function deriveQuarters(
  rows: {
    quarter: string;
    period: string | null;
    dueOn: string | null;
    submittedOn: string | null;
    rawStatus: string | null;
  }[],
): Quarter[] {
  const now = Date.now();
  const lastSubmitted = rows.reduce(
    (m, q, i) => (q.rawStatus === "SUBMITTED" ? i : m),
    -1,
  );
  return rows.map((q, i) => {
    const due = q.dueOn ? new Date(q.dueOn).getTime() : null;
    const status: QuarterStatus =
      q.rawStatus === "SUBMITTED"
        ? "submitted"
        : i < lastSubmitted
          ? "skipped"
          : due != null && due < now
            ? "overdue"
            : "upcoming";
    return {
      name: q.quarter,
      period: q.period ?? "",
      due: q.dueOn,
      submitted: q.submittedOn,
      status,
    };
  });
}

/** A firm's self-declared profile, from its promoter row. */
export function declaredProfile(pr: typeof t.promoter.$inferSelect): DeclaredProfile {
  return {
    groupName: pr.groupName,
    website: pr.website,
    experienceYears: pr.experienceYears,
    projects: pr.declaredProjects,
    completed: pr.declaredCompleted,
    ongoing: pr.declaredOngoing,
  };
}

/** Assemble the full project view from saved rows. Returns null if detail was never fetched. */
export async function readDetail(
  projectId: number,
): Promise<ProjectDetail | null> {
  const [p] = await db
    .select()
    .from(t.project)
    .where(eq(t.project.id, projectId));
  if (!p || !p.detailFetchedAt) return null;

  const [
    blocks,
    amenities,
    trend,
    quarters,
    annual,
    certs,
    docs,
    perms,
    pros,
    units,
    photos,
    promoterRows,
  ] = await Promise.all([
    db
      .select()
      .from(t.projectBlock)
      .where(eq(t.projectBlock.projectId, projectId))
      .orderBy(asc(t.projectBlock.id)),
    db
      .select()
      .from(t.projectAmenity)
      .where(eq(t.projectAmenity.projectId, projectId))
      .orderBy(asc(t.projectAmenity.id)),
    db
      .select()
      .from(t.progressPoint)
      .where(eq(t.progressPoint.projectId, projectId))
      .orderBy(asc(t.progressPoint.sortOrder)),
    db
      .select()
      .from(t.quarterFiling)
      .where(eq(t.quarterFiling.projectId, projectId))
      .orderBy(asc(t.quarterFiling.sortOrder)),
    db
      .select()
      .from(t.annualFiling)
      .where(eq(t.annualFiling.projectId, projectId))
      .orderBy(asc(t.annualFiling.financialYear)),
    db
      .select()
      .from(t.filingCertificate)
      .where(eq(t.filingCertificate.projectId, projectId))
      .orderBy(asc(t.filingCertificate.sortOrder)),
    db
      .select()
      .from(t.projectDocument)
      .where(eq(t.projectDocument.projectId, projectId))
      .orderBy(asc(t.projectDocument.id)),
    db
      .select()
      .from(t.buildingUsePermission)
      .where(eq(t.buildingUsePermission.projectId, projectId)),
    db
      .select()
      .from(t.projectProfessional)
      .where(eq(t.projectProfessional.projectId, projectId))
      .orderBy(asc(t.projectProfessional.id)),
    db
      .select()
      .from(t.projectUnit)
      .where(eq(t.projectUnit.projectId, projectId))
      .orderBy(asc(t.projectUnit.id)),
    db
      .select()
      .from(t.projectPhoto)
      .where(eq(t.projectPhoto.projectId, projectId))
      .orderBy(asc(t.projectPhoto.sortOrder)),
    p.promoterId
      ? db.select().from(t.promoter).where(eq(t.promoter.id, p.promoterId))
      : Promise.resolve([]),
  ]);

  const stages = blocks.length
    ? await db
        .select()
        .from(t.blockStage)
        .where(
          inArray(
            t.blockStage.blockId,
            blocks.map((b) => b.id),
          ),
        )
        .orderBy(asc(t.blockStage.sortOrder))
    : [];

  const [partners, previous] = p.promoterId
    ? await Promise.all([
        db
          .select()
          .from(t.promoterPartner)
          .where(eq(t.promoterPartner.promoterId, p.promoterId))
          .orderBy(asc(t.promoterPartner.id)),
        db
          .select()
          .from(t.previousProject)
          .where(eq(t.previousProject.promoterId, p.promoterId))
          .orderBy(asc(t.previousProject.id)),
      ])
    : [[], []];
  const pr = promoterRows[0];

  const role = (r: string): Professional[] =>
    pros
      .filter((x) => x.role === r)
      .map((x) => ({
        name: x.name,
        reg: x.licenceNo,
        years: x.yearsExperience,
        address: x.address,
      }));

  return {
    fetchedAt: p.detailFetchedAt.toISOString(),
    status: p.status,
    authority: p.approvingAuthority,
    approvedDate: p.approvedOn,
    start: p.startDate,
    end: p.endDate,
    extendedEnd: p.extendedEndDate,
    affordable:
      p.affordableHousing == null ? null : p.affordableHousing ? "YES" : "NO",
    blockCount: p.blockCount,
    land: {
      total: p.landAreaM2,
      open: p.openAreaM2,
      covered: p.coveredAreaM2,
      carpet: p.totalCarpetAreaM2,
    },
    cost: { land: p.landCost, estimated: p.estimatedCost, total: p.totalCost },
    coveredParking: p.coveredParking,
    parking: {
      openM2: p.openParkingM2,
      coveredM2: p.coveredParkingM2,
      forSale: p.parkingForSale,
    },
    landRecords:
      p.taluka || p.village || p.tpScheme || p.finalPlotNo || p.revenueSurveyNo || p.citySurveyNo
        ? {
            taluka: p.taluka,
            village: p.village,
            tpScheme: p.tpScheme,
            finalPlotNo: p.finalPlotNo,
            revenueSurveyNo: p.revenueSurveyNo,
            citySurveyNo: p.citySurveyNo,
          }
        : null,
    certifiedBy: {
      architect: p.form1Architect
        ? {
            name: p.form1Architect,
            coaRegNo: p.form1CoaRegNo,
            visitedOn: p.form1SiteVisitOn,
            submittedOn: p.form1SubmittedOn,
            pdf: p.form1PdfUid,
          }
        : null,
      engineer: p.form2Engineer
        ? {
            name: p.form2Engineer,
            visitedOn: p.form2SiteVisitOn,
            submittedOn: p.form2SubmittedOn,
          }
        : null,
    },
    certificateUid: p.certificateUid,
    amenities: amenities.map((a) => ({
      label: a.amenity,
      planned: true,
      done: a.donePct,
      start: a.plannedStart,
      end: a.plannedEnd,
      remarks: a.remarks,
    })),
    collectionBank: p.collectionBankName
      ? {
          bank: p.collectionBankName,
          branch: p.collectionBankBranch,
          ifsc: p.collectionBankIfsc,
          name: p.collectionAccountHolder,
          account: p.collectionAccountNo,
        }
      : null,
    reraAccount:
      p.reraAccountBalance != null || p.reraAccountDeposited != null
        ? {
            deposit: p.reraAccountDeposited,
            withdrawal: p.reraAccountWithdrawn,
            balance: p.reraAccountBalance,
            to: p.reraAccountStatementTo,
          }
        : null,
    promoter: pr
      ? {
          name: pr.name,
          type: pr.type,
          address: pr.address,
          incorporated: pr.incorporatedOn,
          registered: pr.registeredOn,
          status: pr.status,
          district: pr.district,
          declared: declaredProfile(pr),
          signatory: partners.find((x) => x.isSignatory)?.name ?? null,
        }
      : null,
    architects: role("architect"),
    engineers: role("engineer"),
    contractors: role("contractor"),
    agents: role("agent"),
    previous: previous.map(({ id: _id, promoterId: _promoterId, ...x }) => x),
    scores:
      p.progressOverallPct != null || p.timeElapsedPct != null
        ? {
            overall: p.progressOverallPct,
            architect: p.progressArchitectPct,
            engineer: p.progressEngineerPct,
            timeElapsed: p.timeElapsedPct,
            label: p.progressLabel,
          }
        : null,
    trend: trend.map((x) => ({ label: x.label, value: x.progressPct })),
    blocks: blocks.map((b) => ({
      name: b.name,
      progress: b.progressPct,
      start: b.startDate,
      end: b.endDate,
      floors: b.floors,
      lifts: b.lifts,
      slabs: b.slabs,
      slabsDone: b.slabsDone,
      unitsBooked: b.unitsBooked,
      stages: stages
        .filter((s) => s.blockId === b.id)
        .map((s) => ({
          label: s.stage,
          done: s.donePct,
          start: s.plannedStart,
          end: s.plannedEnd,
          actualStart: s.actualStart,
          actualEnd: s.actualEnd,
        })),
    })),
    commonProgress: p.commonAmenitiesPct,
    finance:
      p.costEstimatedForm2 != null && p.costIncurredForm2 != null
        ? {
            estimated: p.costEstimatedForm2,
            incurred: p.costIncurredForm2,
            workDone: p.costEstimatedForm2
              ? Math.round(
                  (p.costIncurredForm2 / p.costEstimatedForm2) * 1000,
                ) / 10
              : null,
            asOf: p.costIncurredAsOf,
          }
        : null,
    quarters: deriveQuarters(quarters),
    status_rows: [
      ...(p.approvedOn
        ? [
            {
              type: "Registration",
              number: p.regNo,
              date: p.approvedOn,
              status: null,
            },
          ]
        : []),
      ...annual.map((a) => ({
        type: "Annual Compliance",
        number: a.financialYear,
        date: a.submittedOn,
        status: a.status,
      })),
    ],
    annual: annual.map((a) => ({
      year: a.financialYear,
      status: a.status,
      submittedOn: a.submittedOn,
      pdf: a.pdfUid,
    })),
    filings: certs.map((c) => ({
      type: c.type,
      date: c.submittedOn,
      architect: c.architectUid,
      engineer: c.engineerUid,
      ca: c.caUid,
      form8: c.form8Uid,
    })),
    docs: docs.map((d) => ({ label: d.kind, uid: d.fileUid })),
    permissions: perms.map((x) => ({
      block: x.blockName ?? "",
      date: x.issuedOn,
      number: x.certNo,
      pdf: x.fileUid,
    })),
    units: units.map((u) => ({
      block: u.block,
      flat: u.flat,
      usage: u.usage ?? "",
      carpet: u.carpetM2,
      extra: u.extraM2,
      booked: u.booked,
      agreementDate: u.agreementDate,
    })),
    photos: photos.map((x) => x.fileUid),
  };
}

/** Ids of projects with no inventory snapshot, or one fetched more than 24h ago (all ids if `force`). */
export async function projectIdsNeedingInventory(
  force = false,
): Promise<{ ids: number[]; total: number }> {
  const rows = await db
    .select({
      id: t.project.id,
      last: sql<Date | null>`max(${t.inventorySnapshot.fetchedAt})`,
    })
    .from(t.project)
    .leftJoin(
      t.inventorySnapshot,
      eq(t.inventorySnapshot.projectId, t.project.id),
    )
    .groupBy(t.project.id);
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const ids = rows
    .filter((r) => force || !r.last || new Date(r.last).getTime() < cutoff)
    .map((r) => r.id);
  return { ids, total: rows.length };
}

/**
 * Projects whose full detail is missing or older than a week, most useful first: not fully booked and
 * updated on RERA in 2025 or later (unless `all`). Used by the bulk detail fetch script.
 */
export async function projectsNeedingDetail(opts: {
  all?: boolean;
  limit?: number;
}) {
  const res = await db.execute(sql`
    select p.id, p.cover_image_uid
    from project p
    left join lateral (
      select s.total, s.unbooked, s.as_of from inventory_snapshot s
      where s.project_id = p.id order by s.fetched_at desc limit 1
    ) i on true
    where p.bad_coordinates = false
      and (p.detail_fetched_at is null or p.detail_fetched_at < now() - make_interval(days => ${DETAIL_REFRESH_DAYS}))
      ${opts.all ? sql`` : sql`and i.unbooked > 0 and i.as_of >= ${RECENT_FROM}`}
    order by i.as_of desc nulls last, p.id
    ${opts.limit ? sql`limit ${opts.limit}` : sql``}
  `);
  return (res.rows as { id: number; cover_image_uid: string | null }[]).map(
    (r) => ({
      id: r.id,
      coverUid: r.cover_image_uid,
    }),
  );
}

/** Saved nearby places for a project, with its map point (null when it has no usable location). */
export async function readNearby(id: number) {
  const [p] = await db
    .select({
      lat: t.project.lat,
      lng: t.project.lng,
      bad: t.project.badCoordinates,
    })
    .from(t.project)
    .where(eq(t.project.id, id));
  if (!p) return null;
  const [n] = await db
    .select({
      data: t.projectNearby.data,
      fetchedAt: t.projectNearby.fetchedAt,
    })
    .from(t.projectNearby)
    .where(eq(t.projectNearby.projectId, id));
  return {
    located: p.lat != null && p.lng != null && !p.bad,
    data: (n?.data as NearbyData | undefined) ?? null,
    fetchedAt: n?.fetchedAt ?? null,
  };
}

export async function saveNearby(
  id: number,
  data: NearbyData,
  userId: string | null,
) {
  const row = { projectId: id, data, fetchedAt: new Date(), fetchedBy: userId };
  await db
    .insert(t.projectNearby)
    .values(row)
    .onConflictDoUpdate({
      target: t.projectNearby.projectId,
      set: { data, fetchedAt: row.fetchedAt, fetchedBy: userId },
    });
}

export async function recentNearbyCount(
  userId: string,
  windowMs: number,
): Promise<number> {
  const [r] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(t.projectNearby)
    .where(
      and(
        eq(t.projectNearby.fetchedBy, userId),
        gt(t.projectNearby.fetchedAt, new Date(Date.now() - windowMs)),
      ),
    );
  return r?.c ?? 0;
}

/** Plottable projects with no nearby data or a copy older than the TTL, most useful first. For the bulk script. */
export async function projectsNeedingNearby(opts: {
  all?: boolean;
  limit?: number;
}) {
  const res = await db.execute(sql`
    select p.id, p.lat, p.lng
    from project p
    left join project_nearby n on n.project_id = p.id
    left join lateral (
      select s.unbooked, s.as_of from inventory_snapshot s
      where s.project_id = p.id order by s.fetched_at desc limit 1
    ) i on true
    where p.lat is not null and p.bad_coordinates = false
      and (n.fetched_at is null or n.fetched_at < now() - interval '30 days')
      ${opts.all ? sql`` : sql`and i.unbooked > 0 and i.as_of >= ${RECENT_FROM}`}
    order by i.as_of desc nulls last, p.id
    ${opts.limit ? sql`limit ${opts.limit}` : sql``}
  `);
  return (res.rows as { id: number; lat: string; lng: string }[]).map((r) => ({
    id: r.id,
    lat: Number(r.lat),
    lng: Number(r.lng),
  }));
}

/** Grid cells per 256px map tile: about 85px squares at any zoom, room for a price tag and the map under it. */
const PRICE_CELLS_PER_TILE = 3;

/**
 * The map's price layer for the view: projects binned into a fixed grid (so cells do not jump as the map pans),
 * the median rate per cell, and the spread across the view for the colour scale. The sidebar filters apply, so a
 * buyer looking at flats only sees flat prices.
 */
export async function readPriceGrid(input: {
  bbox: Bounds;
  zoom: number;
  criteria: ProjectCriteria;
}): Promise<PriceGrid> {
  const zoom = Math.min(16, Math.max(6, Math.round(input.zoom)));
  const size = 360 / 2 ** zoom / PRICE_CELLS_PER_TILE;
  const b = input.bbox;
  // One cell more on each side, so cells cut by the screen's edge still count all their projects.
  const padded = { south: b.south - size, north: b.north + size, west: b.west - size, east: b.east + size };
  const matching = sql`${LOCATED} and ${filterWhere(input.criteria)}`;
  const where = sql`${matching} and ${HAS_RATE}`;
  const [cells, scale] = await Promise.all([
    // Every matching project is counted, since the cells stand in for the map's grouped counts; only the priced
    // ones go into the median.
    db.execute(sql`
      select floor(p.lat / ${size})::int as j, floor(p.lng / ${size})::int as i,
             count(*)::int as n,
             count(*) filter (where ${HAS_RATE})::int as priced,
             percentile_cont(0.5) within group (order by ${RATE}) filter (where ${HAS_RATE}) as median,
             avg(p.lat) as lat, avg(p.lng) as lng
      from project p
      ${LATEST_INVENTORY}
      where ${matching} and ${bboxWhere(padded)}
      group by 1, 2`),
    db.execute(sql`
      select count(*)::int as n,
             percentile_cont(array[0.1, 0.5, 0.9]) within group (order by ${RATE}) as q
      from project p
      ${LATEST_INVENTORY}
      where ${where} and ${bboxWhere(b)}`),
  ]);
  const s = scale.rows[0] as { n: number; q: number[] | null } | undefined;
  return {
    size,
    cells: (cells.rows as Record<string, any>[]).map((r) => ({
      south: Number(r.j) * size,
      west: Number(r.i) * size,
      lat: Number(r.lat),
      lng: Number(r.lng),
      count: Number(r.n),
      priced: Number(r.priced),
      medianPerSqm: Number(r.priced) >= PRICE_MIN_PROJECTS ? Math.round(Number(r.median)) : null,
    })),
    scale:
      s && s.q && s.n >= PRICE_MIN_PROJECTS
        ? { low: Math.round(s.q[0]!), mid: Math.round(s.q[1]!), high: Math.round(s.q[2]!), count: s.n }
        : null,
  };
}

/** Rings to look in, nearest first: the first with enough projects of the same type is used. */
const AREA_PRICE_RADII_KM = [2, 5] as const;

/**
 * The median rate of projects of the same type around this one, excluding itself: within 2 km, or 5 km when
 * 2 km holds too few. Null when the project has no rate or no location, or the area has too few to compare.
 */
export async function readAreaPrice(projectId: number): Promise<AreaPrice | null> {
  // Distance in km on a flat approximation, fine at these distances.
  const km = sql`sqrt(power((p.lat - me.lat) * 111.32, 2) + power((p.lng - me.lng) * 111.32 * cos(radians(me.lat)), 2))`;
  const res = await db.execute(sql`
    with me as (
      select p.lat, p.lng, p.project_type from project p where p.id = ${projectId} and ${LOCATED} and ${HAS_RATE}
    )
    select ${sql.join(
      AREA_PRICE_RADII_KM.map(
        (r) => sql`count(*) filter (where ${km} <= ${r})::int as n_${sql.raw(String(r))},
          percentile_cont(0.5) within group (order by ${RATE}) filter (where ${km} <= ${r}) as m_${sql.raw(String(r))}`,
      ),
      sql`, `,
    )}
    from project p, me
    where p.id <> ${projectId} and ${LOCATED} and ${HAS_RATE}
      and p.project_type is not distinct from me.project_type
      and p.lat between me.lat - 0.05 and me.lat + 0.05
      and p.lng between me.lng - 0.06 and me.lng + 0.06`);
  const r = res.rows[0] as Record<string, any> | undefined;
  if (!r) return null;
  for (const radius of AREA_PRICE_RADII_KM) {
    const count = Number(r[`n_${radius}`] ?? 0);
    if (count >= PRICE_MIN_PROJECTS) {
      return { medianPerSqm: Math.round(Number(r[`m_${radius}`])), count, radiusKm: radius };
    }
  }
  return null;
}

/**
 * Replace a promoter's GujRERA track record in one transaction: its `promoter_track_link` rows, the
 * `project_track` summary of every project they name (last write wins), and `promoter.track_fetched_at`.
 * An empty record is refused, not saved: every promoter with a project has at least one row, so `[]` means
 * GujRERA was struggling, and it must not wipe what is saved. Returns false when nothing was written.
 */
export async function saveTrackRecord(
  promoterId: number,
  d: { links: (Omit<typeof t.promoterTrackLink.$inferInsert, "id" | "promoterId">)[]; projects: (typeof t.projectTrack.$inferInsert)[] },
  fetchedAt = new Date(),
): Promise<boolean> {
  if (d.links.length === 0) return false;
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(t.promoter)
      .set({ trackFetchedAt: fetchedAt })
      .where(eq(t.promoter.id, promoterId))
      .returning({ id: t.promoter.id });
    if (updated.length === 0) return false;
    await tx.delete(t.promoterTrackLink).where(eq(t.promoterTrackLink.promoterId, promoterId));
    for (const part of chunk(d.links, 500)) {
      await tx.insert(t.promoterTrackLink).values(part.map((x) => ({ ...x, promoterId })));
    }
    // Same lock order in every transaction: promoters saved at once share linked projects, and opposite orders
    // would deadlock.
    const projects = [...d.projects].sort((a, b) => a.projectId - b.projectId);
    for (const part of chunk(projects, 500)) {
      await tx
        .insert(t.projectTrack)
        .values(part.map((x) => ({ ...x, fetchedAt })))
        .onConflictDoUpdate({
          target: t.projectTrack.projectId,
          set: {
            startDate: sql`excluded.start_date`,
            endDate: sql`excluded.end_date`,
            qprTotal: sql`excluded.qpr_total`,
            qprByStatus: sql`excluded.qpr_by_status`,
            qprSummary: sql`excluded.qpr_summary`,
            endReportStatus: sql`excluded.end_report_status`,
            endReportOn: sql`excluded.end_report_on`,
            complaints: sql`excluded.complaints`,
            openComplaints: sql`excluded.pending_complaints`,
            gujreraComplaintCount: sql`excluded.gujrera_complaint_count`,
            authorityActions: sql`excluded.authority_actions`,
            openAuthorityActions: sql`excluded.open_authority_actions`,
            penaltyNotices: sql`excluded.pending_challans`,
            penaltyNoticesByStatus: sql`excluded.penalty_notices_by_status`,
            penaltyAmount: sql`excluded.penalty_amount`,
            fetchedAt: sql`excluded.fetched_at`,
          },
        });
    }
    return true;
  });
}

/**
 * Promoters owning at least one project whose track record was never fetched or is over a week old (any age with
 * `all`), oldest first. Used by the bulk track-record script.
 */
export async function promotersNeedingTrack(opts: { all?: boolean; limit?: number }): Promise<number[]> {
  const res = await db.execute(sql`
    select pr.id from promoter pr
    where exists (select 1 from project p where p.promoter_id = pr.id)
      ${opts.all ? sql`` : sql`and (pr.track_fetched_at is null or pr.track_fetched_at < now() - make_interval(days => ${DETAIL_REFRESH_DAYS}))`}
    order by pr.track_fetched_at asc nulls first, pr.id
    ${opts.limit ? sql`limit ${opts.limit}` : sql``}
  `);
  return (res.rows as { id: number }[]).map((r) => Number(r.id));
}
