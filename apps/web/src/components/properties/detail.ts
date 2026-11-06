import type { ProjectDetail } from "@niveshghar/api/rera/types";

export type { ProjectDetail, Quarter } from "@niveshghar/api/rera/types";

/** How the promoter stands on RERA filings. `due` leaves out quarters not yet due or not required. */
export function filingSummary(d: ProjectDetail) {
  const q = d.quarters;
  const dueNow = q.filter((x) => x.status !== "skipped" && x.status !== "upcoming").length;
  return {
    filed: q.filter((x) => x.status === "submitted").length,
    overdue: q.filter((x) => x.status === "overdue").length,
    due: dueNow || q.length,
    annual: d.annual.filter((x) => x.status === "SUBMITTED").length,
  };
}

/** Parses ISO (YYYY-MM-DD, with optional time) or dd-MM-yyyy strings; null when unparseable. */
export function toDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(s);
  const d = m ? new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`) : new Date(s.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(s: string | null | undefined): string {
  const d = toDate(s);
  return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
}
