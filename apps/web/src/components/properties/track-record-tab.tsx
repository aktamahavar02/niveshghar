"use client";
import type {
  LinkedTrackProject,
  PromoterTrackRecord,
  TrackCount,
  TrackFlag,
  TrackProject,
  TrackRisk,
} from "@niveshghar/api/developer/types";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@niveshghar/ui/components/card";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  TriangleAlertIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import TrackRecordCard from "@/components/developers/track-record-card";
import { trpc } from "@/utils/trpc";

import { inrCompact, monthsSince } from "./constants";
import { fmtDate, toDate } from "./detail";
import { CardSkeleton, Tile } from "./detail-tabs";

const WIDE = "lg:col-span-2";

const LOOK: Record<TrackRisk, { icon: typeof CircleCheckIcon; tone: string; word: string }> = {
  problem: { icon: CircleAlertIcon, tone: "text-destructive", word: "Problem" },
  watch: { icon: TriangleAlertIcon, tone: "text-warning", word: "Look closer" },
  unknown: { icon: CircleHelpIcon, tone: "text-muted-foreground", word: "Not known" },
  ok: { icon: CircleCheckIcon, tone: "text-success", word: "No problem found" },
};

const num = (n: number) => n.toLocaleString("en-IN");
const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

/** GujRERA sends people's names in capitals; "BHAVIN B SODVADIYA" reads better as "Bhavin B Sodvadiya". */
const personName = (s: string) => s.toLowerCase().replace(/(^|[\s.(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** "Apr 2021", the precision a buyer needs for a project's registered period. */
function fmtMonth(s: string | null): string | null {
  const d = toDate(s);
  return d ? d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : null;
}

function span(months: number): string {
  if (months < 1) return "less than a month";
  if (months < 12) return plural(months, "month");
  const years = Math.floor(months / 12);
  return plural(years, "year");
}

/** "ended 9 months ago" or "ends in 4 months"; null without an end date. */
function endsWhen(end: string | null): string | null {
  const d = toDate(end);
  if (!d) return null;
  const now = Date.now();
  if (d.getTime() <= now) return `ended ${span(monthsSince(d.toISOString(), now))} ago`;
  return `ends in ${span(monthsSince(new Date(now).toISOString(), d.getTime()))}`;
}

function status(x: TrackProject): { label: string; variant: "outline" | "secondary" | "destructive" } {
  if (!x.endReport) return { label: "Status not known", variant: "outline" };
  if (x.endReport.submitted) return { label: "Completed", variant: "outline" };
  if (x.endReport.inDefault) return { label: "End report in default", variant: "destructive" };
  const end = toDate(x.endDate);
  if (end && end.getTime() < Date.now()) return { label: "End report due", variant: "destructive" };
  return { label: "Ongoing", variant: "secondary" };
}

/* ------------------------------------------------------------------ Verdict */

/** "12", "12+" (some projects not known) or "Not known": a total over projects whose figure may be missing. Never a fake 0. */
function countValue(c: TrackCount): string {
  if (c.unknown === 0) return num(c.total);
  if (c.total === 0) return "Not known";
  return `${num(c.total)}+`;
}

/** The tile hint when the total is partial; null when it is exact. */
const partial = (c: TrackCount, projects: number) =>
  c.unknown === 0 ? null : c.unknown === projects ? "not given by GujRERA" : `not known for ${plural(c.unknown, "project")}`;

/** The server's reasons of one tone across projects, each once, worded to follow "has a problem: …". */
function reasons(list: TrackProject[], tone: TrackFlag["tone"]): string[] {
  const texts = list.flatMap((x) => x.flags.filter((f) => f.tone === tone).map((f) => f.text));
  return [...new Set(texts)].map((t) => t.charAt(0).toLowerCase() + t.slice(1));
}

/** Answer first: does anything stand out across the developer's own projects? */
function verdict(r: PromoterTrackRecord): string[] {
  const s = r.summary;
  const n = s.projects;
  if (n === 0) return ["GujRERA lists no RERA projects under this developer."];
  const of = (k: number, verb: [string, string]) =>
    n === 1 ? `Its only RERA project ${verb[0]}` : `${num(k)} of ${num(n)} projects ${k === 1 ? verb[0] : verb[1]}`;
  const why = (list: string[]) =>
    list.length === 0 ? "" : `: ${list.slice(0, 2).join("; ")}${list.length > 2 ? `; ${num(list.length - 2)} more` : ""}`;

  const lines: string[] = [];
  if (s.problemProjects > 0)
    lines.push(`${of(s.problemProjects, ["has a problem", "have a problem"])}${why(reasons(r.projects, "problem"))}.`);
  if (s.watchProjects > 0)
    lines.push(`${of(s.watchProjects, ["needs a closer look", "need a closer look"])}${why(reasons(r.projects.filter((x) => x.risk === "watch"), "watch"))}.`);
  if (s.problemProjects === 0 && s.watchProjects === 0) {
    const { completed, ongoing } = s;
    const all = n === 2 ? "both" : "all";
    lines.push(
      n === 1 && completed === 1
        ? "Its only RERA project finished with the end report filed."
        : n === 1 && ongoing === 1
          ? "Its only RERA project is ongoing."
          : completed === n
            ? `${plural(n, "RERA project")}, ${all} finished with the end report filed.`
            : `${plural(n, "RERA project")}: ${num(completed)} finished with the end report filed, ${num(ongoing)} ongoing.`,
    );
  }
  if (s.unknownProjects > 0)
    lines.push(
      n === 1
        ? "GujRERA's figures for it are not complete, so it cannot be called clean."
        : s.unknownProjects === 1
          ? "GujRERA's figures are not complete for 1 of them, so it cannot be called clean."
          : `GujRERA's figures are not complete for ${num(s.unknownProjects)} of them, so those cannot be called clean.`,
    );

  // "No open complaints" only when every project's figure is known: a missing one is not a clean record.
  const none = (c: TrackCount) => c.unknown === 0 && c.total === 0;
  if (none(s.openComplaints) && none(s.openAuthorityActions))
    lines.push(
      none(s.penaltyNotices)
        ? "GujRERA lists no open complaints, authority actions or penalty notices."
        : "GujRERA lists no open complaints or authority actions.",
    );
  else if (s.openComplaints.unknown === n && s.openAuthorityActions.unknown === n)
    lines.push("GujRERA does not give complaint or authority action figures for these projects.");
  // A partly missing figure makes its project "unknown", which the line above already says.
  return lines;
}

function VerdictCard({ r }: { r: PromoterTrackRecord }) {
  const s = r.summary;
  const n = s.projects;
  const registered = r.promoter.status?.toUpperCase() === "REGISTERED";
  const profile = `/developers/${r.promoter.id}` as Route;
  // Red goes on the open ones only, so the open count is the headline and the total is context.
  // "2+ open" when some projects' figures are missing; the hint then says for how many.
  const openValue = (open: TrackCount, all: TrackCount) =>
    open.total === 0
      ? open.unknown > 0
        ? "Not known"
        : all.unknown === 0 && all.total === 0
          ? "None"
          : "None open"
      : `${num(open.total)}${open.unknown > 0 ? "+" : ""} open`;
  const allHint = (all: TrackCount) => partial(all, n) ?? (all.total === 0 ? "none listed" : `${num(all.total)} in all`);
  // Some notices' amounts may not be readable: then the sum is a floor, not the total.
  const amount =
    s.penaltyAmount.total > 0
      ? s.penaltyAmount.unknown > 0
        ? `at least ${inrCompact(s.penaltyAmount.total)}`
        : `${inrCompact(s.penaltyAmount.total)} in all`
      : null;
  return (
    <Card className={WIDE}>
      <CardHeader>
        <CardTitle className="text-base">{r.promoter.name}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          {r.promoter.type && <Badge variant="secondary">{r.promoter.type}</Badge>}
          {r.promoter.district && <Badge variant="outline">{r.promoter.district}</Badge>}
          {registered && <Badge variant="outline">Registered</Badge>}
          <Button
            variant="link"
            size="xs"
            className="h-auto p-0 max-md:min-h-10"
            nativeButton={false}
            render={<Link href={profile} />}
          >
            Developer profile
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex max-w-prose flex-col gap-1 text-sm">
          {verdict(r).map((line) => (
            <p key={line} className="first:font-medium">
              {line}
            </p>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Tile label="Projects" value={num(n)} hint="registered on RERA" tone={n === 0 ? "muted" : undefined} />
          <Tile label="Ongoing" value={num(s.ongoing)} hint="end report not filed" tone={s.ongoing === 0 ? "muted" : undefined} />
          <Tile label="Completed" value={num(s.completed)} hint="end report filed" tone={s.completed === 0 ? "muted" : undefined} />
          <Tile
            label="Complaints"
            value={openValue(s.openComplaints, s.complaints)}
            hint={allHint(s.complaints)}
            tone={s.openComplaints.total > 0 ? "problem" : "muted"}
          />
          <Tile
            label="Authority actions"
            value={openValue(s.openAuthorityActions, s.authorityActions)}
            hint={allHint(s.authorityActions)}
            tone={s.openAuthorityActions.total > 0 ? "problem" : "muted"}
          />
          <Tile
            label="Penalty notices"
            value={s.penaltyNotices.total === 0 && s.penaltyNotices.unknown === 0 ? "None" : countValue(s.penaltyNotices)}
            hint={partial(s.penaltyNotices, n) ?? amount ?? (s.penaltyNotices.total === 0 ? "none listed" : "amount not known")}
            tone={s.penaltyNotices.total > 0 ? "watch" : "muted"}
          />
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ Project rows */

function Filings({ x }: { x: TrackProject }) {
  const { qpr, overdueFilings } = x;
  const filed =
    qpr?.filed != null && qpr.total != null
      ? `Filed ${num(qpr.filed)} of ${num(qpr.total)} quarterly reports`
      : qpr?.total != null
        ? `${plural(qpr.total, "quarterly report")}`
        : null;
  if (!filed && overdueFilings == null) return <span>Quarterly reports not known</span>;
  return (
    <span>
      {filed}
      {qpr?.exempt ? `, ${num(qpr.exempt)} exempt` : null}
      {overdueFilings != null && overdueFilings > 0 && (
        <span className="font-medium text-destructive">
          {filed ? " · " : ""}
          {num(overdueFilings)} overdue
        </span>
      )}
    </span>
  );
}


/** Closed cases are context, not a risk: the server sends no flag for them, so the row states the figure. */
function closedOnly(total: number | null, open: number | null, one: string): string | null {
  return total != null && total > 0 && open === 0 ? `${plural(total, one)}, all closed` : null;
}

function ProjectRow({ x, owner, people }: { x: TrackProject; owner?: boolean; people?: LinkedTrackProject["people"] }) {
  const { icon: Icon, tone, word } = LOOK[x.risk];
  const st = status(x);
  const start = fmtMonth(x.startDate);
  const end = fmtMonth(x.endDate);
  const when = endsWhen(x.endDate);
  const href = `/projects/${x.id}` as Route;
  // The status chip already says these; the matching flag would only repeat it.
  const repeat = st.label === "End report due" ? "End date passed, no end report" : st.label;
  const chips = x.flags.filter((f) => f.text !== repeat);
  const closed = [
    closedOnly(x.complaints, x.openComplaints, "complaint"),
    closedOnly(x.authorityActions, x.openAuthorityActions, "authority action"),
  ].filter(Boolean);
  const clean = x.flags.length === 0 && x.complaints === 0 && x.authorityActions === 0 && x.penaltyNotices === 0;
  return (
    <div className="flex items-start gap-2.5">
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 text-sm font-medium break-words">
            {x.inDb ? (
              <Link href={href} className="underline-offset-4 hover:underline max-md:inline-block max-md:py-1">
                {x.name}
              </Link>
            ) : (
              x.name
            )}
            <span className="sr-only">: {word}</span>
          </p>
          <Badge variant={st.variant} className={cn("shrink-0", st.variant === "outline" && !x.endReport && "text-muted-foreground")}>
            {st.label}
          </Badge>
        </div>
        {owner && (
          <p className="text-xs text-muted-foreground">
            by <span className="text-foreground">{x.promoterName ?? "a firm GujRERA does not name"}</span>
          </p>
        )}
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
          <span>
            {start || end ? `${start ?? "Start not known"} → ${end ?? "end not known"}` : "Dates not known"}
            {when && ` · ${when}`}
          </span>
          <Filings x={x} />
        </p>
        {people && people.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {people.length === 1 ? "Shared person: " : `${num(people.length)} shared people: `}
            {people.map((p, i) => (
              <span key={p.name}>
                {i > 0 && ", "}
                <span className="text-foreground">{personName(p.name)}</span>
                {p.role === "Authorised Signatory" && " (signatory)"}
              </span>
            ))}
          </p>
        )}
        {chips.length > 0 && (
          <span className="flex flex-wrap gap-1.5 pt-0.5">
            {chips.map((c) => (
              <Badge
                key={c.text}
                variant={c.tone === "problem" ? "destructive" : "outline"}
                className={cn(
                  "h-auto whitespace-normal text-left",
                  c.tone === "watch" && "border-warning/40 text-warning",
                  c.tone === "unknown" && "text-muted-foreground",
                )}
              >
                {c.text}
              </Badge>
            ))}
          </span>
        )}
        {clean && <p className="text-xs text-muted-foreground">GujRERA lists no complaints, authority actions or penalty notices</p>}
        {closed.length > 0 && <p className="text-xs text-muted-foreground">{closed.join(" · ")}</p>}
      </div>
    </div>
  );
}

function ProjectList({ list, owner }: { list: (TrackProject | LinkedTrackProject)[]; owner?: boolean }) {
  return (
    <ul className="flex flex-col divide-y">
      {list.map((x) => (
        <li key={x.id} className="py-3 first:pt-0 last:pb-0 [content-visibility:auto] [contain-intrinsic-size:auto_5rem]">
          <ProjectRow x={x} owner={owner} people={"people" in x ? x.people : undefined} />
        </li>
      ))}
    </ul>
  );
}

function OwnProjects({ r }: { r: PromoterTrackRecord }) {
  const only = r.projects.length === 1;
  return (
    <Card className={WIDE}>
      <CardHeader>
        <CardTitle>Projects by this developer</CardTitle>
        <CardDescription>
          {r.projects.length === 0
            ? "GujRERA lists none."
            : only
              ? "This is the developer's only RERA project."
              : "Problems first, then projects to look closer at."}
        </CardDescription>
      </CardHeader>
      {r.projects.length > 0 && (
        <CardContent>
          {only ? <ProjectRow x={r.projects[0]!} /> : <ProjectList list={r.projects} />}
        </CardContent>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Same people, other firms */

function LinkedProjects({ r }: { r: PromoterTrackRecord }) {
  const [person, setPerson] = useState<string | null>(null);
  const firms = new Set(r.linked.map((x) => x.promoterId ?? x.promoterName ?? x.id)).size;
  // Counted from `linked`, so a chip's number is the number of rows it shows.
  const projectsOf = (name: string) => r.linked.filter((x) => x.people.some((p) => p.name === name));
  const shown = person ? projectsOf(person) : r.linked;
  return (
    <Card className={WIDE}>
      <CardHeader>
        <CardTitle>Same people, other firms</CardTitle>
        <CardDescription>
          {r.linked.length === 0
            ? "None of this firm's partners appear in other RERA projects."
            : `Partners and directors of ${r.promoter.name} are also in ${plural(r.linked.length, "project")} of ${plural(firms, "other firm")}.`}
        </CardDescription>
      </CardHeader>
      {r.linked.length > 0 && (
        <CardContent className="flex flex-col gap-4">
          {r.people.length > 1 && (
            <div role="group" aria-label="Show projects of one person" className="flex flex-wrap gap-1.5">
              <Button
                variant={person === null ? "secondary" : "outline"}
                size="xs"
                className="max-md:h-10"
                aria-pressed={person === null}
                onClick={() => setPerson(null)}
              >
                Everyone
              </Button>
              {r.people.map((p) => (
                <Button
                  key={p.name}
                  variant={person === p.name ? "secondary" : "outline"}
                  size="xs"
                  className="max-md:h-10"
                  aria-pressed={person === p.name}
                  onClick={() => setPerson(person === p.name ? null : p.name)}
                >
                  {personName(p.name)}
                  <span className="text-muted-foreground tabular-nums">{num(projectsOf(p.name).length)}</span>
                </Button>
              ))}
            </div>
          )}
          {shown.length > 0 ? (
            <ProjectList list={shown} owner />
          ) : (
            <p className="text-sm text-muted-foreground">No other-firm projects for this person.</p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Tab */

function NoRecord() {
  return (
    <Card className={WIDE}>
      <CardHeader>
        <CardTitle>No developer record</CardTitle>
        <CardDescription>This project has no developer record on GujRERA.</CardDescription>
      </CardHeader>
    </Card>
  );
}

/**
 * GujRERA's "Promoter Track Records" for the project's developer, turned round to answer "can I trust this
 * builder?": a verdict first, then projects sorted by risk, then other firms that share its people.
 */
export function TrackRecordTab({ promoterId, ready }: { promoterId: number | null; ready: boolean }) {
  const q = useQuery({
    ...trpc.developer.trackRecord.queryOptions({ id: promoterId ?? 0 }),
    enabled: ready && promoterId != null,
    staleTime: 5 * 60_000,
    retry: (count, error) => !["UNAUTHORIZED", "BAD_REQUEST"].includes(error.data?.code ?? "") && count < 2,
  });
  if (promoterId == null) return <NoRecord />;
  if (q.isPending) {
    return (
      <>
        <CardSkeleton rows={2} className={WIDE} />
        <CardSkeleton rows={4} className={WIDE} />
        <CardSkeleton rows={3} className={WIDE} />
        <span role="status" className="sr-only">
          Loading track record…
        </span>
      </>
    );
  }
  if (q.isError) {
    return (
      <Card className={WIDE}>
        <CardHeader>
          <CardTitle>Could not load the track record</CardTitle>
          <CardDescription>Something went wrong. Try again.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" className="max-md:h-10" disabled={q.isFetching} onClick={() => void q.refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }
  const r = q.data;
  if (!r) return <NoRecord />;
  if (!r.fetchedAt) {
    return (
      <>
        <Card className={WIDE}>
          <CardHeader>
            <CardTitle>{r.promoter.name}</CardTitle>
            <CardDescription>
              GujRERA's track record for this developer is not saved yet. Below are the figures from the RERA filings
              NiveshGhar has saved.
            </CardDescription>
          </CardHeader>
        </Card>
        <TrackRecordCard promoterId={promoterId} className={WIDE} />
      </>
    );
  }
  return (
    <>
      <VerdictCard r={r} />
      <OwnProjects r={r} />
      <LinkedProjects r={r} />
      <p className="text-xs text-muted-foreground lg:col-span-2">
        Source: GujRERA Promoter Track Records, fetched {fmtDate(r.fetchedAt)}. Figures are as GujRERA reports them;
        NiveshGhar cannot verify them. GujRERA, not NiveshGhar, links people to other firms' projects.
        {r.truncated && " Long lists are cut short."}
      </p>
    </>
  );
}
