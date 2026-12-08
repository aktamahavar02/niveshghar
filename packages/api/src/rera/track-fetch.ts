import { gget } from "./gujrera";
import { iso } from "./detail-fetch";

type J = any;

/**
 * GujRERA's "Promoter Track Records" tab for one promoter: `project_reg//promoter/profile?prmId=` (the double
 * slash is GujRERA's own). One public call, no login, ~4 s on their side. A bare JSON array, one row per
 * (person or firm, project) pair:
 *   - "Other Project of Same Promoter": the promoter's own projects;
 *   - "Partner/Director", "Authorised Signatory": other firms' projects that share a person with this one,
 *     matched by GujRERA (most likely by PAN, which we never keep).
 *
 * Bulk scripts only. Every row carries PAN, email and addresses: they are dropped here and never leave this
 * file. `pendingComplaints` and `pendingChlnList` list case and challan numbers: only counts and amounts are kept.
 */
export const trackPath = (promoterId: number) => `project_reg//promoter/profile?prmId=${promoterId}`;

export const OWN_PROJECT_TYPE = "Other Project of Same Promoter";
const KNOWN_TYPES = new Set([OWN_PROJECT_TYPE, "Partner/Director", "Authorised Signatory"]);

export type TrackLink = {
  associateType: string;
  personName: string | null;
  projectId: number;
  projectName: string;
  regNo: string | null;
  projectPromoterId: number | null;
  projectPromoterName: string | null;
  projectPromoterType: string | null;
};

export type ProjectTrackData = {
  projectId: number;
  startDate: string | null;
  endDate: string | null;
  qprTotal: number | null;
  qprByStatus: Record<string, number> | null;
  qprSummary: string | null;
  endReportStatus: string | null;
  endReportOn: string | null;
  gujreraComplaintCount: number | null;
  complaints: number | null;
  openComplaints: number | null;
  authorityActions: number | null;
  openAuthorityActions: number | null;
  penaltyNotices: number | null;
  penaltyNoticesByStatus: Record<string, number> | null;
  penaltyAmount: number | null;
};

export type TrackData = {
  links: TrackLink[];
  projects: ProjectTrackData[];
  /** Rows GujRERA sent, before dropping unusable ones and duplicates. */
  rows: number;
  /**
   * For the fetch script's log: unknown associateType values, unparsed fields, and the shape (keys and types,
   * never values) of every non-null complaint or challan field. Holds no personal data.
   */
  notes: string[];
};

const str = (v: J): string | null => (typeof v === "string" && v.trim() && v.trim() !== "NA" ? v.replace(/\s+/g, " ").trim() : null);
const int = (v: J): number | null => {
  if (v == null || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 1_000_000_000 ? n : null;
};

/** Keys and types of a value, never its contents: `array(2)<{amount:number,name:string}>`. */
export function shapeOf(v: J, depth = 0): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return `array(${v.length})<${v.length ? shapeOf(v[0], depth + 1) : ""}>`;
  if (typeof v === "object") {
    if (depth > 2) return "object";
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${k}:${shapeOf(v[k], depth + 1)}`)
      .join(",")}}`;
  }
  return typeof v;
}

/** "24/02/2021 - 31/03/2025" → both halves as YYYY-MM-DD. */
function parsePdate(v: J): [string | null, string | null] {
  const s = str(v);
  if (!s) return [null, null];
  const [a, b] = s.split(/\s+-\s+/);
  const day = (x: string | undefined) => (x ? iso(x.trim().replace(/\//g, "-")) : null);
  return [day(a), day(b)];
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "SUBMITTED | 24-August-2021" or "ACTIVE" → status and date. */
function parseQeStatus(v: J): { status: string | null; on: string | null } {
  const s = str(v);
  if (!s) return { status: null, on: null };
  const [status, date] = s.split("|").map((x) => x.trim());
  let on: string | null = null;
  const m = date ? /^(\d{1,2})-([A-Za-z]+)-(\d{4})$/.exec(date) : null;
  if (m) {
    const mi = MONTHS.findIndex((x) => x.startsWith(m[2]!.toLowerCase().slice(0, 3)));
    if (mi >= 0) on = iso(`${m[1]!.padStart(2, "0")}-${String(mi + 1).padStart(2, "0")}-${m[3]}`);
  } else if (date) on = iso(date);
  return { status: status ? status.toUpperCase() : null, on };
}

/** "Total:14 | EXEMPT:1; INACTIVE:1; SUBMITTED:12" → total and counts by status. */
function parseQpr(v: J): { total: number | null; byStatus: Record<string, number> | null } | null {
  const s = str(v);
  if (!s) return null;
  const [head, tail] = s.split("|");
  const total = int(/total\s*:\s*(\d+)/i.exec(head ?? "")?.[1]);
  const byStatus: Record<string, number> = {};
  for (const part of (tail ?? "").split(";")) {
    const m = /^\s*([A-Za-z_ ]+?)\s*:\s*(\d+)\s*$/.exec(part);
    if (m) byStatus[m[1]!.toUpperCase().replace(/\s+/g, "_")] = Number(m[2]);
  }
  if (total == null && Object.keys(byStatus).length === 0) return null;
  return { total, byStatus: Object.keys(byStatus).length ? byStatus : null };
}

/**
 * GujRERA packs lists into strings, entries split by ";" and fields by "|" (seen 2026-12-08):
 *   pendingComplaints  "CMP/A/ONLINE/Ahmedabad/12/2023 | GENERAL COMPLAINT | HEARING_SCHEDULE | <n>; ..."
 *                      (type: GENERAL COMPLAINT, OFFLINE COMPLAINT or SOUMOTO; CLOSED ones are listed too)
 *   pendingChlnList    "; CHLN... | 25000 | SUCCESS; ..."
 * "" when there are none, and so are all three fields null together (see parseTrackRecord). A field null on its
 * own, or a string that cannot be read, gives null: not known, never 0. Only counts and amounts are kept, never case or challan numbers.
 */
const entries = (v: J): string[][] | null => {
  if (typeof v !== "string") return null;
  const list = v
    .split(";")
    .map((e) => e.split("|").map((x) => x.trim()))
    .filter((f) => f.length > 1);
  // Text left but no entry read: the format changed. Not known, so the "not parsed" note fires.
  return list.length === 0 && v.replace(/[;|\s]/g, "") !== "" ? null : list;
};

/** GujRERA's type for cases it starts itself (suo motu): "Authority actions", not complaints. */
const SUO_MOTU = "SOUMOTO";
const KNOWN_CASE_TYPES = new Set(["GENERAL COMPLAINT", "OFFLINE COMPLAINT", SUO_MOTU]);
const isOpen = (f: string[]) => (f[2] ?? "").toUpperCase() !== "CLOSED";

type Cases = { complaints: number; openComplaints: number; authorityActions: number; openAuthorityActions: number; types: string[] };

/** Complaints and suo-motu cases, each counted once, total and open. Null when not known. */
function cases(v: J): Cases | null {
  const list = entries(v);
  if (!list) return null;
  const authority = list.filter((f) => (f[1] ?? "").toUpperCase() === SUO_MOTU);
  const complaints = list.filter((f) => (f[1] ?? "").toUpperCase() !== SUO_MOTU);
  return {
    complaints: complaints.length,
    openComplaints: complaints.filter(isOpen).length,
    authorityActions: authority.length,
    openAuthorityActions: authority.filter(isOpen).length,
    types: [...new Set(list.map((f) => (f[1] ?? "").toUpperCase()))],
  };
}

/** Penalty notices (challans): count, total amount (₹, 0 for none) and count by status. Null when not known. */
function notices(v: J): { count: number; amount: number | null; byStatus: Record<string, number> } | null {
  const list = entries(v);
  if (!list) return null;
  const amounts = list.map((f) => Number((f[1] ?? "").replace(/,/g, ""))).filter((n) => Number.isFinite(n) && n >= 0);
  const byStatus: Record<string, number> = {};
  for (const f of list) {
    const k = (f[2] || "UNKNOWN").toUpperCase().replace(/\s+/g, "_");
    byStatus[k] = (byStatus[k] ?? 0) + 1;
  }
  return {
    count: list.length,
    // An amount we could not read for some notice makes the total not known, not short.
    amount: amounts.length === list.length ? Math.round(amounts.reduce((x, y) => x + y, 0)) : null,
    byStatus,
  };
}

/**
 * End report statuses understood (developer/track-risk.ts): SUBMITTED, ACTIVE (not yet due or not filed) and
 * DEFAULT (in default). Any other one, e.g. SUSPENDED, is stored but read as "not known".
 */
export const END_REPORT_STATUSES = new Set(["SUBMITTED", "ACTIVE", "DEFAULT"]);

/** Parse a raw response. Null when it is not an array (a failure), which must not wipe saved rows. */
export function parseTrackRecord(raw: J): TrackData | null {
  if (!Array.isArray(raw)) return null;
  const notes = new Set<string>();
  const links = new Map<string, TrackLink>();
  const projects = new Map<number, ProjectTrackData>();

  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const projectId = int(r.projectId);
    const projectName = str(r.projectName) ?? str(r.prdName);
    const associateType = str(r.associateType);
    if (projectId == null || !projectName || !associateType) {
      notes.add("row without projectId, projectName or associateType: skipped");
      continue;
    }
    if (!KNOWN_TYPES.has(associateType)) notes.add(`unknown associateType "${associateType}"`);
    const own = associateType === OWN_PROJECT_TYPE;
    const link: TrackLink = {
      associateType,
      // On partner rows currentPromoter is the person; on own rows it is the firm, which promoter.name holds.
      personName: own ? null : str(r.currentPromoter),
      projectId,
      projectName,
      regNo: str(r.projectRegNo) ?? str(r.prRegNo),
      projectPromoterId: int(r.pmtrId),
      projectPromoterName: str(r.assoPartnerPromoterName),
      projectPromoterType: str(r.prmtrType),
    };
    if (!own && !link.personName) {
      notes.add(`${associateType} row without a person name: skipped`);
      continue;
    }
    links.set(`${projectId}|${associateType}|${link.personName ?? ""}`, link);

    const [startDate, endDate] = parsePdate(r.pdate);
    if (r.pdate != null && !startDate && !endDate) notes.add("pdate not parsed");
    const qe = parseQeStatus(r.qeStatus);
    if (qe.status && !END_REPORT_STATUSES.has(qe.status)) notes.add(`unknown end report status "${qe.status}"`);
    const qpr = parseQpr(r.qprSummary);
    if (r.qprSummary != null && !qpr) notes.add("qprSummary not parsed");

    const gujreraCount = int(r.associatedComplaintCount);
    // All three null is how GujRERA says "none": its own page shows 0 / 0 / "–" for such rows (Suraj, 2026-12-08).
    // A field that is null only on its own, or cannot be read, stays null (not known).
    const none = r.associatedComplaintCount == null && r.pendingComplaints == null && r.pendingChlnList == null;
    const c = none ? cases("") : cases(r.pendingComplaints);
    const n = none ? notices("") : notices(r.pendingChlnList);
    // GujRERA's own count can exceed what it lists (18 vs 14 seen): the unlisted cases may be open, so the open
    // counts are only a lower bound. Kept as listed here; developer/track-risk.ts reads them as "not known".
    if (gujreraCount != null && c && gujreraCount > c.complaints + c.authorityActions)
      notes.add(`GujRERA counts ${gujreraCount}, lists ${c.complaints + c.authorityActions}`);
    for (const t of c?.types ?? []) if (!KNOWN_CASE_TYPES.has(t)) notes.add(`unknown complaint type "${t}" (counted as a complaint)`);
    for (const st of Object.keys(n?.byStatus ?? {})) if (st !== "SUCCESS") notes.add(`penalty notice status "${st}"`);
    for (const [k, parsed] of [
      ["associatedComplaintCount", gujreraCount != null],
      ["pendingComplaints", c != null],
      ["pendingChlnList", n != null],
    ] as const) {
      if (r[k] == null) continue;
      notes.add(`${k}: ${shapeOf(r[k])}`);
      if (!parsed) notes.add(`${k} not parsed`);
    }

    // Every row naming a project carries the same summary; keep the first.
    if (!projects.has(projectId)) {
      projects.set(projectId, {
        projectId,
        startDate,
        endDate,
        qprTotal: qpr?.total ?? null,
        qprByStatus: qpr?.byStatus ?? null,
        qprSummary: str(r.qprSummary),
        endReportStatus: qe.status,
        endReportOn: qe.on,
        gujreraComplaintCount: gujreraCount,
        complaints: c?.complaints ?? null,
        openComplaints: c?.openComplaints ?? null,
        authorityActions: c?.authorityActions ?? null,
        openAuthorityActions: c?.openAuthorityActions ?? null,
        penaltyNotices: n?.count ?? null,
        penaltyNoticesByStatus: n?.byStatus ?? null,
        penaltyAmount: n?.amount ?? null,
      });
    }
  }
  return { links: [...links.values()], projects: [...projects.values()], rows: raw.length, notes: [...notes] };
}

/** Fetch and parse one promoter's track record. Null when GujRERA failed or sent something that is not a list. */
export async function fetchTrackRecord(promoterId: number): Promise<TrackData | null> {
  return parseTrackRecord(await gget<J>(trackPath(promoterId)));
}
