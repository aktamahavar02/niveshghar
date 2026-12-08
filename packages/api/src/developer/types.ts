import type { DeclaredProfile, Inventory, MapProject, PreviousProject } from "../rera/types";

export const DEVELOPER_SORTS = ["projects", "units", "name"] as const;
export type DeveloperSort = (typeof DEVELOPER_SORTS)[number];

/**
 * A developer's delivery record across its RERA projects. Every figure carries the number of projects it is
 * based on, because progress, deadlines and filings are only known for some of them: 3 of 3 is not 30 of 30.
 */
export type DeveloperRecord = {
  projects: number;
  /** Reported construction progress is known for this many. */
  withProgress: number;
  /** Progress reported at 100%. */
  completed: number;
  /** A RERA completion deadline is known for this many. */
  withDeadline: number;
  /** Deadline moved later than the original one. */
  extended: number;
  /** Average extension, in months, over the extended ones. */
  avgExtensionMonths: number | null;
  /** Deadline passed with progress below 100%. Counted only where progress is known. */
  late: number;
  /** Unit counts are known for this many. */
  withInventory: number;
  units: number;
  booked: number;
  /** Quarterly filings are known for this many. */
  withFilings: number;
  filed: number;
  overdue: number;
  /** The developer's own list of earlier projects, as filed with GujRERA. */
  /** Self-declared earlier projects; `withCases` declared court cases pending. */
  previous: { total: number; completed: number; ongoing: number; delayed: number; withCases: number };
};

export type DeveloperSummary = {
  id: number;
  name: string;
  type: string | null;
  /** The district most of its projects are in. */
  district: string | null;
  projects: number;
  units: number;
  booked: number;
  withInventory: number;
  extended: number;
  late: number;
  withProgress: number;
};

export type DeveloperListPage = {
  items: DeveloperSummary[];
  total: number;
  nextOffset: number | null;
};

export type DeveloperProfile = {
  id: number;
  name: string;
  type: string | null;
  address: string | null;
  pinCode: string | null;
  incorporatedOn: string | null;
  registeredOn: string | null;
  status: string | null;
  district: string | null;
  declared: DeclaredProfile;
  record: DeveloperRecord;
  projects: MapProject[];
  inventory: Record<string, Inventory>;
  previousProjects: PreviousProject[];
};

/** How a project scores on the Track Records tab. Missing data is "unknown", never "ok". */
export type TrackRisk = "problem" | "watch" | "ok" | "unknown";

/** One reason behind a project's risk. The risk is the worst tone present, or "ok" when there is none. */
export type TrackFlag = { text: string; tone: "problem" | "watch" | "unknown" };

/** A role GujRERA gives a person linked to another firm's project. */
export type TrackPersonRole = "Partner/Director" | "Authorised Signatory";

/** One project on a promoter's GujRERA track record, with GujRERA's own summary of it. */
export type TrackProject = {
  /** GujRERA projRegId. */
  id: number;
  name: string;
  regNo: string | null;
  /** A `project` row exists, so `/projects/{id}` has a page. */
  inDb: boolean;
  /** The promoter that owns the project (GujRERA pmtrId). */
  promoterId: number | null;
  promoterName: string | null;
  /** ISO dates. */
  startDate: string | null;
  endDate: string | null;
  /**
   * Project end report. Null = not known (no status, or one we do not understand, e.g. SUSPENDED).
   * `inDefault`: GujRERA's status DEFAULT, a problem ("End report in default"); `submitted` is false then.
   */
  endReport: { submitted: boolean; inDefault: boolean; on: string | null } | null;
  /** GujRERA's quarterly progress report summary. Counts can exceed `total`: GujRERA's own figures disagree. */
  qpr: { total: number | null; filed: number | null; exempt: number | null; byStatus: Record<string, number> } | null;
  /** Our own count from quarter_filing (same rule as the compliance card); null when we lack the project's detail. */
  overdueFilings: number | null;
  /**
   * Complaints GujRERA lists for the project (general and offline; suo-motu cases are in `authorityActions`),
   * all statuses. Null = not known. Context only: open ones decide the risk.
   */
  complaints: number | null;
  /**
   * Of `complaints`, those whose status is not CLOSED. An open complaint makes the project a problem. Null also
   * when GujRERA counts more cases than it lists: the unlisted ones may be open (see `flags`).
   */
  openComplaints: number | null;
  /** Suo-motu (SOUMOTO) cases GujRERA started itself, all statuses. Null = not known. */
  authorityActions: number | null;
  /** Of `authorityActions`, those not CLOSED. An open one makes the project a problem. Null as for `openComplaints`. */
  openAuthorityActions: number | null;
  /** GujRERA's challans ("Penalty notices"). Whether they are paid is not known: they mark the project "watch". */
  penaltyNotices: number | null;
  /** Total of the notices' amounts, ₹. 0 when there are none; null = not known. */
  penaltyAmount: number | null;
  /**
   * Derived server-side, one rule for every client:
   * - problem: open complaints or authority actions, overdue filings, end report in default, or end date passed
   *   with no end report;
   * - watch: penalty notices, or end date within 6 months with no end report;
   * - unknown: end report status, end date (when not submitted), complaints or authority actions not known;
   * - ok: everything else.
   */
  risk: TrackRisk;
  /** Every reason behind the risk, one each, built server-side: render these rather than working them out again. */
  flags: TrackFlag[];
};

/**
 * A total over the promoter's own projects, never a fake 0: `total` sums the projects whose figure is known,
 * `unknown` counts the projects whose figure is not. Exact when `unknown` is 0; otherwise "at least `total`".
 */
export type TrackCount = { total: number; unknown: number };

export type LinkedTrackProject = TrackProject & { people: { name: string; role: TrackPersonRole }[] };

/** GujRERA's "Promoter Track Records" for one promoter. Login-only: it names partners and directors. */
export type PromoterTrackRecord = {
  promoter: { id: number; name: string; type: string | null; district: string | null; status: string | null };
  /** When the track record was last fetched; null = never fetched. */
  fetchedAt: string | null;
  /** Over own projects only. */
  summary: {
    projects: number;
    /** End report status ACTIVE. Projects in default or whose status is not known are in neither `ongoing` nor `completed`. */
    ongoing: number;
    /** End report SUBMITTED. */
    completed: number;
    complaints: TrackCount;
    openComplaints: TrackCount;
    authorityActions: TrackCount;
    openAuthorityActions: TrackCount;
    penaltyNotices: TrackCount;
    penaltyAmount: TrackCount;
    problemProjects: number;
    watchProjects: number;
    unknownProjects: number;
  };
  /** Own projects, sorted problem → watch → unknown → ok, then end date. */
  projects: TrackProject[];
  /** Projects of other firms that share this firm's partners, each listed once with the people in it. */
  linked: LinkedTrackProject[];
  /** For the person filter. `projectIds` are ids in `linked` only (other firms' projects); people with none are left out. */
  people: { name: string; role: string; projectIds: number[] }[];
  /** True when `projects`, `linked` or `people` was cut to its cap. */
  truncated: boolean;
};
