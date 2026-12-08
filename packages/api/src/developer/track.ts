import { db } from "@niveshghar/db";
import * as t from "@niveshghar/db/schema/rera";
import { eq, inArray, sql } from "drizzle-orm";

import { OWN_PROJECT_TYPE } from "../rera/track-fetch";
import { clean, isoDay, type Ours, RISK_ORDER, trackProject, WATCH_MONTHS } from "./track-risk";
import type { LinkedTrackProject, PromoterTrackRecord, TrackCount, TrackPersonRole, TrackProject } from "./types";

/**
 * Reads GujRERA's "Promoter Track Records" for one promoter from our saved copy (`promoter_track_link`,
 * `project_track`, filled by `pnpm fetch:gujrera:track`). The risk rule is in ./track-risk.ts.
 */

const MAX_PROJECTS = 200;
const MAX_LINKED = 200;
const MAX_PEOPLE = 100;

/** Never a fake 0: known figures are summed, unknown ones counted. */
const count = (xs: (number | null)[]): TrackCount => ({
  total: xs.reduce<number>((s, x) => s + (x ?? 0), 0),
  unknown: xs.filter((x) => x == null).length,
});

/** Problem → watch → unknown → ok, then by end date (earliest first, missing last). */
const byRisk = (a: TrackProject, b: TrackProject) =>
  RISK_ORDER[a.risk] - RISK_ORDER[b.risk] ||
  (a.endDate ?? "9999").localeCompare(b.endDate ?? "9999") ||
  a.name.localeCompare(b.name);

/** GujRERA's track record for one promoter, from our saved copy. Null when the promoter is unknown. */
export async function readTrackRecord(id: number): Promise<PromoterTrackRecord | null> {
  const [p] = await db
    .select({
      id: t.promoter.id,
      name: t.promoter.name,
      type: t.promoter.type,
      district: t.promoter.district,
      status: t.promoter.status,
      trackFetchedAt: t.promoter.trackFetchedAt,
    })
    .from(t.promoter)
    .where(eq(t.promoter.id, id));
  if (!p) return null;

  const links = await db.select().from(t.promoterTrackLink).where(eq(t.promoterTrackLink.promoterId, id));
  const projectIds = [...new Set(links.map((l) => l.projectId))];

  const [tracks, ours] = projectIds.length
    ? await Promise.all([
        db.select().from(t.projectTrack).where(inArray(t.projectTrack.projectId, projectIds)),
        // Same rule as the project's compliance card: a quarter before the last one filed counts as skipped.
        db.execute(sql`
          select p.id, p.extended_end_date::text as extended_end_date, p.detail_fetched_at is not null as has_detail,
                 count(q.id) filter (
                   where q.raw_status is distinct from 'SUBMITTED'
                     and q.sort_order > coalesce(l.last_filed, -1)
                     and q.due_on < current_date
                 )::int as overdue
          from project p
          left join quarter_filing q on q.project_id = p.id
          left join lateral (
            select max(g.sort_order) as last_filed from quarter_filing g
            where g.project_id = p.id and g.raw_status = 'SUBMITTED'
          ) l on true
          where p.id in (${sql.join(
            projectIds.map((x) => sql`${x}`),
            sql`, `,
          )})
          group by p.id`),
      ])
    : [[], { rows: [] }];

  const trackBy = new Map(tracks.map((r) => [r.projectId, r]));
  const oursBy = new Map<number, Ours>(
    (ours.rows as Record<string, any>[]).map((r) => [
      Number(r.id),
      {
        extendedEnd: (r.extended_end_date as string | null) ?? null,
        hasDetail: Boolean(r.has_detail),
        overdue: Number(r.overdue ?? 0),
      },
    ]),
  );

  const now = new Date();
  const today = isoDay(now);
  const watch = new Date(now);
  watch.setMonth(watch.getMonth() + WATCH_MONTHS);
  const watchUntil = isoDay(watch);
  const make = (l: (typeof links)[number]) =>
    trackProject(l, trackBy.get(l.projectId), oursBy.get(l.projectId), today, watchUntil);

  const ownLinks = links.filter((l) => l.associateType === OWN_PROJECT_TYPE);
  const ownIds = new Set(ownLinks.map((l) => l.projectId));
  const projects = [...new Map(ownLinks.map((l) => [l.projectId, make(l)])).values()].sort(byRisk);

  // GujRERA repeats a linked project once per person; list it once, with the people in it.
  const personLinks = links.filter((l) => l.associateType !== OWN_PROJECT_TYPE && l.personName);
  const linkedBy = new Map<number, LinkedTrackProject>();
  const peopleBy = new Map<string, { name: string; roles: Set<string>; projectIds: Set<number> }>();
  for (const l of personLinks) {
    const name = clean(l.personName!);
    const role: TrackPersonRole = l.associateType === "Authorised Signatory" ? "Authorised Signatory" : "Partner/Director";
    // Own projects are listed in `projects`, not `linked`, so they are left out of the person filter too.
    if (ownIds.has(l.projectId)) continue;
    const person = peopleBy.get(name) ?? { name, roles: new Set(), projectIds: new Set() };
    person.roles.add(role);
    person.projectIds.add(l.projectId);
    peopleBy.set(name, person);
    const linked = linkedBy.get(l.projectId) ?? { ...make(l), people: [] };
    const existing = linked.people.find((x) => x.name === name);
    if (!existing) linked.people.push({ name, role });
    else if (role === "Authorised Signatory") existing.role = role;
    linkedBy.set(l.projectId, linked);
  }
  const linked = [...linkedBy.values()].sort(byRisk);
  const people = [...peopleBy.values()]
    .map((x) => ({ name: x.name, role: [...x.roles].join(", "), projectIds: [...x.projectIds] }))
    .sort((a, b) => b.projectIds.length - a.projectIds.length || a.name.localeCompare(b.name));

  return {
    promoter: { id: p.id, name: clean(p.name), type: p.type, district: p.district, status: p.status },
    fetchedAt: p.trackFetchedAt?.toISOString() ?? null,
    summary: {
      projects: projects.length,
      ongoing: projects.filter((x) => x.endReport && !x.endReport.submitted && !x.endReport.inDefault).length,
      completed: projects.filter((x) => x.endReport?.submitted).length,
      complaints: count(projects.map((x) => x.complaints)),
      openComplaints: count(projects.map((x) => x.openComplaints)),
      authorityActions: count(projects.map((x) => x.authorityActions)),
      openAuthorityActions: count(projects.map((x) => x.openAuthorityActions)),
      penaltyNotices: count(projects.map((x) => x.penaltyNotices)),
      penaltyAmount: count(projects.map((x) => x.penaltyAmount)),
      problemProjects: projects.filter((x) => x.risk === "problem").length,
      watchProjects: projects.filter((x) => x.risk === "watch").length,
      unknownProjects: projects.filter((x) => x.risk === "unknown").length,
    },
    projects: projects.slice(0, MAX_PROJECTS),
    linked: linked.slice(0, MAX_LINKED),
    people: people.slice(0, MAX_PEOPLE),
    truncated: projects.length > MAX_PROJECTS || linked.length > MAX_LINKED || people.length > MAX_PEOPLE,
  };
}
