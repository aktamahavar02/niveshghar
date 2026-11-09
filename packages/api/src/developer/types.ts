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
