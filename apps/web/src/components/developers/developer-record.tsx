import type { DeveloperRecord } from "@niveshghar/api/developer/types";
import { Badge } from "@niveshghar/ui/components/badge";
import { cn } from "@niveshghar/ui/lib/utils";

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/** "of 3 projects", the base a figure stands on, so 2 of 2 is not read like 20 of 20. */
export const basedOn = (n: number) => (n === 0 ? "No data yet" : `Based on ${plural(n, "project")}`);

export type RecordRow = {
  key: string;
  label: string;
  /** The headline value; null when there is nothing to show. */
  value: string | null;
  detail: string;
  /** True when the figure is a warning sign for buyers. */
  warn: boolean;
};

/**
 * The delivery record as labelled rows, shared by the profile, the comparison and a project's page. Wording
 * stays factual: these are filings with the regulator, not a rating.
 */
export function recordRows(r: DeveloperRecord): RecordRow[] {
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : null);
  return [
    {
      key: "projects",
      label: "RERA projects",
      value: r.projects.toLocaleString("en-IN"),
      detail:
        r.withProgress > 0
          ? `${plural(r.completed, "complete")} · ${plural(r.withProgress - r.completed, "under way", "under way")}`
          : "Progress not known yet",
      warn: false,
    },
    {
      key: "late",
      label: "Past deadline, unfinished",
      value: r.withProgress > 0 ? r.late.toLocaleString("en-IN") : null,
      detail: basedOn(r.withProgress),
      warn: r.late > 0,
    },
    {
      key: "extended",
      label: "Deadline extended",
      value: r.withDeadline > 0 ? `${r.extended} of ${r.withDeadline}` : null,
      detail:
        r.extended > 0 && r.avgExtensionMonths != null
          ? `Average extension ${plural(r.avgExtensionMonths, "month")}`
          : basedOn(r.withDeadline),
      warn: r.withDeadline > 0 && r.extended / r.withDeadline >= 0.5,
    },
    {
      key: "booked",
      label: "Units booked",
      value: pct(r.booked, r.units),
      detail:
        r.units > 0 ? `${r.booked.toLocaleString("en-IN")} of ${r.units.toLocaleString("en-IN")} units` : basedOn(0),
      warn: false,
    },
    {
      key: "filings",
      label: "Quarterly filings overdue",
      value: r.withFilings > 0 ? r.overdue.toLocaleString("en-IN") : null,
      detail: r.withFilings > 0 ? `${plural(r.filed, "filing")} made · ${basedOn(r.withFilings).toLowerCase()}` : basedOn(0),
      warn: r.overdue > 0,
    },
    {
      key: "previous",
      label: "Earlier projects (self-declared)",
      value: r.previous.total > 0 ? r.previous.total.toLocaleString("en-IN") : null,
      detail:
        r.previous.total > 0
          ? `${r.previous.completed} completed · ${r.previous.ongoing} ongoing · ${r.previous.delayed} delayed` +
            (r.previous.withCases > 0 ? ` · ${r.previous.withCases} with court cases` : "")
          : "None listed",
      warn: r.previous.delayed > 0 || r.previous.withCases > 0,
    },
  ];
}

/** The record as a grid of tiles. */
export function RecordGrid({ record, className }: { record: DeveloperRecord; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-px border bg-border sm:grid-cols-3", className)}>
      {recordRows(record).map((row) => (
        <div key={row.key} className="flex flex-col gap-1 bg-card p-3">
          <dt className="text-xs text-muted-foreground">{row.label}</dt>
          <dd className="flex items-center gap-2 text-lg font-semibold tabular-nums">
            {row.value ?? <span className="text-muted-foreground">—</span>}
            {row.warn && <Badge variant="destructive">Check</Badge>}
          </dd>
          <dd className="text-xs text-muted-foreground">{row.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
