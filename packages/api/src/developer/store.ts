import { db } from "@niveshghar/db";
import * as t from "@niveshghar/db/schema/rera";
import { asc, eq, type SQL, sql } from "drizzle-orm";

import { declaredProfile, projectRows, searchTokens } from "../rera/store";
import type { Inventory } from "../rera/types";
import type {
  DeveloperListPage,
  DeveloperProfile,
  DeveloperRecord,
  DeveloperSort,
  DeveloperSummary,
} from "./types";

export const DEVELOPER_PAGE_SIZE = 50;

/**
 * Developers are GujRERA promoters, keyed by GujRERA's promoter id. Names are never used to group projects:
 * "Shiv Developers" is several unrelated firms. Only projects linked to a promoter id count.
 *
 * Everything is worked out per request from the project tables. That keeps it in step with every fetch, and
 * the volumes (a few thousand developers, under 20k projects) are small enough for it.
 */

/** Per project: deadline, extension, progress and latest unit counts. `where` may use alias `p`. */
const projectFacts = (where: SQL) => sql`
  select p.id, p.promoter_id, p.district,
         coalesce(p.extended_end_date, p.end_date) as deadline,
         (p.extended_end_date is not null and p.end_date is not null and p.extended_end_date > p.end_date) as extended,
         case when p.extended_end_date > p.end_date then p.extended_end_date - p.end_date end as extension_days,
         p.progress_overall_pct as progress,
         i.total, i.booked
  from project p
  left join lateral (
    select s.total, s.booked from inventory_snapshot s
    where s.project_id = p.id
    order by s.fetched_at desc
    limit 1
  ) i on true
  where ${where}`;

/** Aggregates over `facts`, grouped by promoter. Late counts only projects whose progress is known. */
const recordColumns = sql`
  count(*)::int as projects,
  count(*) filter (where f.progress is not null)::int as with_progress,
  count(*) filter (where f.progress >= 100)::int as completed,
  count(*) filter (where f.deadline is not null)::int as with_deadline,
  count(*) filter (where f.extended)::int as extended,
  round(avg(f.extension_days) / 30.44)::int as avg_extension_months,
  count(*) filter (where f.deadline < current_date and f.progress < 100)::int as late,
  count(*) filter (where f.total is not null)::int as with_inventory,
  coalesce(sum(f.total), 0)::int as units,
  coalesce(sum(f.booked), 0)::int as booked`;

const num = (v: unknown) => (v == null ? 0 : Number(v));

/** Delivery records for these developers, keyed by id. Developers with no linked project are left out. */
export async function readRecords(ids: number[]): Promise<Map<number, DeveloperRecord>> {
  if (ids.length === 0) return new Map();
  const idList = sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
  const [main, filings, previous] = await Promise.all([
    db.execute(sql`
      select f.promoter_id, ${recordColumns}
      from (${projectFacts(sql`p.promoter_id in (${idList})`)}) f
      group by f.promoter_id`),
    // Same rules as a project's compliance card: a quarter before the last one filed counts as skipped,
    // not overdue.
    db.execute(sql`
      select p.promoter_id,
             count(distinct q.project_id)::int as with_filings,
             count(*) filter (where q.raw_status = 'SUBMITTED')::int as filed,
             count(*) filter (
               where q.raw_status is distinct from 'SUBMITTED'
                 and q.sort_order > coalesce(l.last_filed, -1)
                 and q.due_on < current_date
             )::int as overdue
      from quarter_filing q
      join project p on p.id = q.project_id
      left join lateral (
        select max(g.sort_order) as last_filed from quarter_filing g
        where g.project_id = q.project_id and g.raw_status = 'SUBMITTED'
      ) l on true
      where p.promoter_id in (${idList})
      group by p.promoter_id`),
    db.execute(sql`
      select promoter_id,
             count(*)::int as total,
             count(*) filter (where status = 'Completed')::int as completed,
             count(*) filter (where status = 'Ongoing')::int as ongoing,
             count(*) filter (where status = 'Delay')::int as delayed,
             count(*) filter (where cases_pending)::int as with_cases
      from previous_project
      where promoter_id in (${idList})
      group by promoter_id`),
  ]);
  const byId = <T extends { promoter_id: number }>(rows: unknown[]) =>
    new Map((rows as T[]).map((r) => [Number(r.promoter_id), r]));
  const filingsBy = byId<Record<string, any> & { promoter_id: number }>(filings.rows);
  const previousBy = byId<Record<string, any> & { promoter_id: number }>(previous.rows);

  const out = new Map<number, DeveloperRecord>();
  for (const r of main.rows as Record<string, any>[]) {
    const id = Number(r.promoter_id);
    const f = filingsBy.get(id);
    const prev = previousBy.get(id);
    out.set(id, {
      projects: num(r.projects),
      withProgress: num(r.with_progress),
      completed: num(r.completed),
      withDeadline: num(r.with_deadline),
      extended: num(r.extended),
      avgExtensionMonths: r.avg_extension_months == null ? null : Number(r.avg_extension_months),
      late: num(r.late),
      withInventory: num(r.with_inventory),
      units: num(r.units),
      booked: num(r.booked),
      withFilings: num(f?.with_filings),
      filed: num(f?.filed),
      overdue: num(f?.overdue),
      previous: {
        total: num(prev?.total),
        completed: num(prev?.completed),
        ongoing: num(prev?.ongoing),
        delayed: num(prev?.delayed),
        withCases: num(prev?.with_cases),
      },
    });
  }
  return out;
}

function listOrder(sort: DeveloperSort): SQL {
  switch (sort) {
    case "projects":
      return sql`projects desc, d.name, d.id`;
    case "units":
      return sql`units desc, projects desc, d.id`;
    case "name":
      return sql`d.name, d.id`;
  }
}

/** One page of developers with at least one linked project, matching every word typed. */
export async function readDeveloperList(input: {
  query?: string;
  sort: DeveloperSort;
  offset: number;
}): Promise<DeveloperListPage> {
  const tokens = searchTokens(input.query ?? "");
  const name = sql`regexp_replace(lower(d.name), '[^[:alnum:]]+', ' ', 'g')`;
  const match = tokens.length
    ? sql.join(
        tokens.map((w) => sql`${name} like ${`%${w}%`}`),
        sql` and `,
      )
    : sql`true`;
  const res = await db.execute(sql`
    select d.id, d.name, d.type,
           mode() within group (order by f.district) as district,
           ${recordColumns},
           count(*) over ()::int as total_count
    from promoter d
    join (${projectFacts(sql`p.promoter_id is not null`)}) f on f.promoter_id = d.id
    where ${match}
    group by d.id, d.name, d.type
    order by ${listOrder(input.sort)}
    limit ${DEVELOPER_PAGE_SIZE + 1} offset ${input.offset}`);
  const rows = res.rows as Record<string, any>[];
  const items: DeveloperSummary[] = rows.slice(0, DEVELOPER_PAGE_SIZE).map((r) => ({
    id: Number(r.id),
    name: String(r.name).replace(/\s+/g, " ").trim(),
    type: (r.type as string) ?? null,
    district: (r.district as string) ?? null,
    projects: num(r.projects),
    units: num(r.units),
    booked: num(r.booked),
    withInventory: num(r.with_inventory),
    extended: num(r.extended),
    late: num(r.late),
    withProgress: num(r.with_progress),
  }));
  return {
    items,
    total: num(rows[0]?.total_count),
    nextOffset: rows.length > DEVELOPER_PAGE_SIZE ? input.offset + DEVELOPER_PAGE_SIZE : null,
  };
}

const EMPTY_RECORD: DeveloperRecord = {
  projects: 0,
  withProgress: 0,
  completed: 0,
  withDeadline: 0,
  extended: 0,
  avgExtensionMonths: null,
  late: 0,
  withInventory: 0,
  units: 0,
  booked: 0,
  withFilings: 0,
  filed: 0,
  overdue: 0,
  previous: { total: 0, completed: 0, ongoing: 0, delayed: 0, withCases: 0 },
};

/**
 * A developer's profile: firm details, delivery record, its projects and its earlier projects. Partner and
 * director names are left out on purpose: they are private individuals.
 */
export async function readDeveloper(id: number): Promise<DeveloperProfile | null> {
  const [d] = await db.select().from(t.promoter).where(eq(t.promoter.id, id));
  if (!d) return null;
  const [records, rows, previous] = await Promise.all([
    readRecords([id]),
    projectRows(sql`p.promoter_id = ${id}`, sql`i.as_of desc nulls last, p.id`),
    // Problems first: court cases, then delays.
    db
      .select()
      .from(t.previousProject)
      .where(eq(t.previousProject.promoterId, id))
      .orderBy(
        sql`${t.previousProject.casesPending} is true desc`,
        sql`${t.previousProject.status} = 'Delay' desc`,
        asc(t.previousProject.name),
      ),
  ]);
  const inventory: Record<string, Inventory> = {};
  for (const r of rows) if (r.inventory) inventory[r.project.id] = r.inventory;
  return {
    id: Number(d.id),
    name: String(d.name).replace(/\s+/g, " ").trim(),
    type: d.type ?? null,
    address: d.address ? String(d.address).replace(/"/g, "").replace(/\s+/g, " ").trim() : null,
    pinCode: d.pinCode,
    incorporatedOn: d.incorporatedOn,
    registeredOn: d.registeredOn,
    status: d.status,
    district: d.district,
    declared: declaredProfile(d),
    record: records.get(id) ?? EMPTY_RECORD,
    projects: rows.map((r) => r.project),
    inventory,
    previousProjects: previous.map(({ id: _id, promoterId: _promoterId, ...x }) => x),
  };
}

/** Names and records for a few developers, for comparing them. Unknown ids are left out. */
export async function readDeveloperRecords(ids: number[]) {
  if (ids.length === 0) return [];
  const idList = sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
  const [names, records] = await Promise.all([
    db.execute(sql`select id, name, type from promoter where id in (${idList})`),
    readRecords(ids),
  ]);
  const byId = new Map((names.rows as Record<string, any>[]).map((r) => [Number(r.id), r]));
  return ids
    .filter((id) => byId.has(id))
    .map((id) => {
      const r = byId.get(id)!;
      return {
        id,
        name: String(r.name).replace(/\s+/g, " ").trim(),
        type: (r.type as string) ?? null,
        record: records.get(id) ?? EMPTY_RECORD,
      };
    });
}
