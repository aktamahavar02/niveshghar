/**
 * Plain checks a buyer would make on a project, worked out from saved RERA data. Browser-safe: no database code.
 * A check is "unknown" when the data it needs is missing, never a pass: missing data is not good news.
 * Checks that need the full detail are "locked" for visitors who are not signed in.
 */
import { monthsSince } from "./format";
import type { ProjectBasic, ProjectDetail } from "./types";

export type HealthState = "ok" | "warn" | "bad" | "unknown" | "locked";
export type HealthCheck = {
  key: "filings" | "schedule" | "deadline" | "developer" | "fresh";
  label: string;
  state: HealthState;
  /** One sentence saying what was found. */
  text: string;
  /** The tab of the project page that shows the evidence. */
  tab?: "progress" | "promoters";
};

/** Construction this many points behind the time used up is flagged, and this many is serious. */
const BEHIND_WARN = 10;
export const BEHIND_BAD = 25;
/** RERA figures older than this many months are flagged. Old figures are a reason to check, not a problem in themselves. */
const STALE_WARN = 12;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * `detail` is null when no full copy is saved yet, and `locked` says the visitor is not signed in, so the checks
 * that need it cannot be shown.
 */
export function projectHealth(
  basic: ProjectBasic,
  detail: ProjectDetail | null | undefined,
  locked: boolean,
  now = Date.now(),
): HealthCheck[] {
  const needsDetail = (label: string, key: HealthCheck["key"], tab: HealthCheck["tab"]): HealthCheck => ({
    key,
    label,
    tab: locked ? undefined : tab,
    state: locked ? "locked" : "unknown",
    text: locked ? "Login to see this check." : "Not known yet: the full RERA record is not loaded.",
  });

  const checks: HealthCheck[] = [];

  // 1. Quarterly filings
  if (!detail) checks.push(needsDetail("Quarterly filings", "filings", "progress"));
  else {
    const overdue = detail.quarters.filter((q) => q.status === "overdue").length;
    const skipped = detail.quarters.filter((q) => q.status === "skipped").length;
    const filed = detail.quarters.filter((q) => q.status === "submitted").length;
    checks.push({
      key: "filings",
      label: "Quarterly filings",
      tab: "progress",
      ...(detail.quarters.length === 0
        ? { state: "unknown", text: "GujRERA lists no quarterly filings for this project." }
        : overdue > 0
          ? { state: "bad", text: `${plural(overdue, "quarterly update")} overdue with RERA. ${filed} filed.` }
          : skipped > 0
            ? { state: "warn", text: `Up to date now, but ${plural(skipped, "earlier quarter")} had no filing.` }
            : { state: "ok", text: `All ${plural(filed, "quarterly update")} due so far ${filed === 1 ? "was" : "were"} filed.` }),
    });
  }

  // 2. Construction against time used
  const built = basic.progress?.overall ?? null;
  const elapsed = basic.progress?.timeElapsed ?? null;
  if (built == null || elapsed == null) {
    checks.push({
      key: "schedule",
      label: "Construction pace",
      state: "unknown",
      text: "No certified construction progress is saved for this project.",
    });
  } else {
    const gap = Math.round(elapsed - built);
    const facts = `${Math.round(built)}% built with ${Math.round(elapsed)}% of the time used`;
    checks.push({
      key: "schedule",
      label: "Construction pace",
      tab: "progress",
      ...(built >= 100
        ? { state: "ok", text: "Construction is certified as complete." }
        : gap >= BEHIND_BAD
          ? { state: "bad", text: `Well behind: ${facts}.` }
          : gap >= BEHIND_WARN
            ? { state: "warn", text: `Behind: ${facts}.` }
            : { state: "ok", text: `On pace: ${facts}.` }),
    });
  }

  // 3. The RERA completion deadline
  const pos = basic.possession;
  if (!pos) {
    checks.push({ key: "deadline", label: "Completion deadline", state: "unknown", text: "No RERA completion deadline is saved." });
  } else {
    const passed = new Date(pos.date).getTime() < now;
    const was = `The ${pos.extended ? "extended " : ""}deadline of ${day(pos.date)} has passed`;
    checks.push({
      key: "deadline",
      label: "Completion deadline",
      ...(passed && built != null && built < 100
        ? { state: "bad", text: `${was} with ${Math.round(built)}% built.` }
        : passed && built == null
          ? // Most of these are old projects nobody has opened yet: unknown, so not called a problem.
            { state: "warn", text: `${was}. No certified progress is saved, so it is not known if the project is complete.` }
        : pos.extended
          ? { state: "warn", text: `The deadline was extended to ${day(pos.date)}.` }
          : { state: "ok", text: `Original deadline of ${day(pos.date)}, not extended.` }),
    });
  }

  // 4. The developer's own earlier projects (self-declared)
  if (!detail) checks.push(needsDetail("Developer's earlier projects", "developer", "promoters"));
  else {
    const prev = detail.previous;
    const cases = prev.filter((p) => p.casesPending).length;
    const dues = prev.filter((p) => p.paymentPending).length;
    const late = prev.filter((p) => (p.monthsDelayed ?? 0) > 0).length;
    const problems = [
      cases > 0 && `${cases} with court cases pending`,
      dues > 0 && `${dues} with payments pending`,
      late > 0 && `${late} delayed`,
    ].filter(Boolean);
    checks.push({
      key: "developer",
      label: "Developer's earlier projects",
      tab: "promoters",
      ...(prev.length === 0
        ? { state: "unknown", text: "The developer listed no earlier projects, so there is no record to judge." }
        : problems.length > 0
          ? {
              state: cases > 0 || dues > 0 ? "bad" : "warn",
              text: `Of ${plural(prev.length, "earlier project")} the developer declared: ${problems.join(", ")}.`,
            }
          : { state: "ok", text: `${plural(prev.length, "earlier project")} declared, none delayed or in court.` }),
    });
  }

  // 5. How old the RERA figures are
  const asOf = basic.inventory?.asOf ?? null;
  if (!asOf) {
    checks.push({ key: "fresh", label: "Data freshness", state: "unknown", text: "No booking figures are saved for this project." });
  } else {
    const months = monthsSince(asOf, now);
    checks.push({
      key: "fresh",
      label: "Data freshness",
      ...(built != null && built >= 100
        ? { state: "ok", text: `Last updated on ${day(asOf)}. The project is complete, so no more updates are expected.` }
        : months >= 24
          ? { state: "warn", text: `The promoter last updated RERA on ${day(asOf)}, over ${Math.floor(months / 12)} years ago.` }
          : months >= STALE_WARN
            ? { state: "warn", text: `The promoter last updated RERA on ${day(asOf)}, ${months} months ago.` }
            : { state: "ok", text: `The promoter last updated RERA on ${day(asOf)}.` }),
    });
  }

  return checks;
}

/** Counts for a one-line summary. */
export function healthSummary(checks: HealthCheck[]) {
  const n = (s: HealthState) => checks.filter((c) => c.state === s).length;
  return { ok: n("ok"), warn: n("warn"), bad: n("bad"), unknown: n("unknown"), locked: n("locked") };
}
