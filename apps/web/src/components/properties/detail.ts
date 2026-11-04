export type { ProjectDetail, Quarter } from "@niveshghar/api/rera/types";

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
