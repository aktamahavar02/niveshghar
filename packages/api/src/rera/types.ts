/** DTOs shared by the server and the web app. Dates are ISO (YYYY-MM-DD) strings. */

export type Property = {
  id: number;
  name: string;
  regNo: string;
  promoter: string | null;
  promoterType: string | null;
  projectType: string | null;
  description: string | null;
  address: string | null;
  pinCode: string | null;
  /** GujRERA file id of the project cover image, if any. */
  imageUid: string | null;
  period: string | null;
  areaRange: [number | null, number | null];
  costRange: [number | null, number | null];
  /** Null when GujRERA has no map location for the project. */
  lat: number | null;
  lng: number | null;
  badCoordinates: boolean;
  polygon: [number, number][] | null;
  source: "gujrera";
};

export type Inventory = {
  total: number;
  booked: number;
  unbooked: number;
  /** ISO date of the promoter's latest quarterly filing, or null if unknown. */
  asOf: string | null;
  blocks: { name: string; booked: number; unbooked: number }[];
};

/** Lean project record for the map and sidebar list. Everything else loads on demand via `rera.detail`. */
export type MapProject = {
  id: number;
  name: string;
  promoter: string | null;
  projectType: string | null;
  address: string | null;
  /** Null when the project has no usable map location. It still appears in search and lists. */
  lat: number | null;
  lng: number | null;
  areaRange: [number | null, number | null];
  costRange: [number | null, number | null];
  /**
   * How many of the public health checks (construction pace, completion deadline) found a problem. Set on
   * lists only. The project page works out every check itself.
   */
  problems?: number;
};

export const KNOWN_TYPES = [
  "Residential/Group Housing",
  "Mixed Development",
  "Commercial",
  "Plotted Development",
] as const;
export const OTHER_TYPE = "Other";

/** Each project type in a buyer's words, shown wherever types are picked. */
export const TYPE_MEANING: Record<string, string> = {
  "Residential/Group Housing": "Flats, apartments or houses to live in",
  "Mixed Development": "Homes and shops or offices in one project",
  Commercial: "Shops, offices or showrooms, not homes",
  "Plotted Development": "Land plots to build your own house on",
  [OTHER_TYPE]: "Any other type filed with RERA",
};
export const typeKey = (projectType: string | null) =>
  projectType && (KNOWN_TYPES as readonly string[]).includes(projectType)
    ? projectType
    : OTHER_TYPE;

/** How long a project's saved detail counts as fresh. Promoters file about once a quarter, so daily would mostly refetch the same data. */
export const DETAIL_REFRESH_DAYS = 7;

/** "Recent" means the promoter's latest RERA filing is from 2025 or later. */
export const RECENT_FROM = "2025-01-01";

/** Estimated ₹ per m² outside this range (₹100 to ₹50,000 per sq ft) comes from bad data, so it is not shown. */
export const MIN_RATE_PER_SQM = 1076;
export const MAX_RATE_PER_SQM = 538195;

/** The sidebar's filters. A range matches when any of a project's units could fall inside it. */
export type ProjectCriteria = {
  /** Empty means every type. */
  types: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  sizeMinM2: number | null;
  sizeMaxM2: number | null;
  /** RERA deadline in this year or earlier. */
  possessionByYear: number | null;
  hideFullyBooked: boolean;
  recentOnly: boolean;
  /** Leave out projects where a public health check found a problem. */
  hideProblems?: boolean;
};

export type SearchInput = {
  /** Map viewport. Ignored when `query` is set, so a search finds projects anywhere. */
  bbox?: { south: number; north: number; west: number; east: number };
  query?: string;
  zoom: number;
  criteria: ProjectCriteria;
  /** A phone asking: switch to grouped counts sooner. */
  compact?: boolean;
};

export type Bounds = {
  south: number;
  north: number;
  west: number;
  east: number;
};

/** Several projects shown as one count, when too many are in view to draw separately. */
export type MapCluster = {
  key: string;
  count: number;
  lat: number;
  lng: number;
  bounds: Bounds;
  /** Set when the group holds a single project, which can then be drawn and picked like any other. */
  projectId: number | null;
  projectType: string | null;
};

export type SearchResult = {
  /** Projects to draw, or empty when `clusters` stands in for them. */
  markers: MapProject[];
  /** Grouped counts, when too many projects match to draw one by one. */
  clusters: MapCluster[];
  /** Unit counts for the returned markers (block breakdown comes with `rera.detail`). */
  inventory: Record<string, Inventory>;
  /** Outlines for markers in the viewport, only when zoomed in far enough. */
  polygons: Record<string, [number, number][]>;
  /** Totals over the whole scope (viewport or search). `matching` and `unlocated` are after the filters. */
  counts: {
    total: number;
    matching: number;
    unlocated: number;
    byType: Record<string, number>;
  };
  /** The area holding every filtered project on the map. */
  bounds: Bounds | null;
  /** Projects with unusable coordinates, never shown on the map. */
  flagged: number;
  /** Nothing matched exactly, so these are the closest spellings (needs the pg_trgm extension). */
  closeMatch: boolean;
};

export const LIST_SORTS = [
  "relevance",
  "cost-asc",
  "cost-desc",
  "ppsf-asc",
  "ppsf-desc",
  "sold-desc",
  "sold-asc",
] as const;
export type ListSort = (typeof LIST_SORTS)[number];

/** One page of the sidebar list. */
export type ProjectListPage = {
  items: MapProject[];
  inventory: Record<string, Inventory>;
  /** Pass back to get the next page. Null on the last one. */
  nextOffset: number | null;
};

/** A user's saved projects, newest save first. */
export type SavedProjects = Pick<
  SearchResult,
  "markers" | "inventory" | "polygons"
>;

/** Saved facts about a project. Public: needs no login and no per-project GujRERA call. */
export type ProjectBasic = {
  project: MapProject;
  /** GujRERA's developer (promoter) id, for the developer profile. Null until the project is linked. */
  promoterId: number | null;
  polygon: [number, number][];
  badCoordinates: boolean;
  regNo: string;
  promoterType: string | null;
  pinCode: string | null;
  period: string | null;
  description: string | null;
  coverUid: string | null;
  /** Latest unit counts with the per-block breakdown. */
  inventory: Inventory | null;
  /** The promoter's RERA completion deadline (ISO). Known for most projects, from the bulk list if not from detail. */
  possession: { date: string; extended: boolean } | null;
  /** Latest filed progress. Null until someone signed in has opened the project once. */
  progress: { overall: number | null; timeElapsed: number | null } | null;
};

/** A place from the map's place search. `bounds` is the area to frame on the map. */
export type PlaceSuggestion = {
  id: string;
  name: string;
  kind: string;
  /** Nearest city or town. */
  context: string | null;
  lat: number;
  lng: number;
  bounds: { south: number; north: number; west: number; east: number };
};

export type PlaceSearchResult = {
  places: PlaceSuggestion[];
  /** Nothing matched as typed, so these are the closest spellings. */
  closeMatch: boolean;
};

/** What a signed-in user gets. `needsRefresh` tells their browser to fetch from GujRERA and submit. */
export type DetailView = {
  detail: ProjectDetail | null;
  needsRefresh: boolean;
};

export type Professional = {
  name: string;
  reg: string | null;
  years: string | null;
  address: string | null;
};
export type Stage = {
  label: string;
  done: number;
  /** Planned dates. */
  start: string | null;
  end: string | null;
  /** As certified by the architect; only newer filings have them. */
  actualStart: string | null;
  actualEnd: string | null;
};
export type Amenity = {
  label: string;
  planned: boolean;
  done: number;
  /** Planned dates. */
  start: string | null;
  end: string | null;
  remarks: string | null;
};
/** A project the developer listed as earlier work when registering. Self-declared, not verified. */
export type PreviousProject = {
  name: string;
  status: string | null;
  address: string | null;
  /** GujRERA id, when the earlier project is registered too. */
  projectId: number | null;
  description: string | null;
  landType: string | null;
  district: string | null;
  expectedCompletion: string | null;
  monthsDelayed: number | null;
  casesPending: boolean | null;
  caseDetails: string | null;
  paymentPending: boolean | null;
  completionCertUid: string | null;
};
/** What a firm declared about itself when registering. Not verified by GujRERA. */
export type DeclaredProfile = {
  groupName: string | null;
  website: string | null;
  experienceYears: number | null;
  projects: number | null;
  completed: number | null;
  ongoing: number | null;
};
export type QuarterStatus = "submitted" | "overdue" | "upcoming" | "skipped";
export type Quarter = {
  name: string;
  period: string;
  due: string | null;
  submitted: string | null;
  status: QuarterStatus;
};
export type Filing = {
  type: string;
  date: string | null;
  architect: string | null;
  engineer: string | null;
  ca: string | null;
  form8: string | null;
};
export type DocLink = { label: string; uid: string };
export type UnitRow = {
  block: string;
  flat: string;
  usage: string;
  carpet: number | null;
  extra: number | null;
  booked: boolean;
  agreementDate: string | null;
};

export type ProjectDetail = {
  /** When this copy was fetched from GujRERA. */
  fetchedAt: string;
  status: string | null;
  authority: string | null;
  approvedDate: string | null;
  start: string | null;
  end: string | null;
  extendedEnd: string | null;
  affordable: string | null;
  blockCount: number | null;
  land: {
    total: number | null;
    open: number | null;
    covered: number | null;
    carpet: number | null;
  };
  cost: { land: number | null; estimated: number | null; total: number | null };
  coveredParking: number | null;
  parking: { openM2: number | null; coveredM2: number | null; forSale: number | null };
  /** Survey and plot numbers, for checking title at the revenue office. Null when none were filed. */
  landRecords: {
    taluka: string | null;
    village: string | null;
    tpScheme: string | null;
    finalPlotNo: string | null;
    revenueSurveyNo: string | null;
    citySurveyNo: string | null;
  } | null;
  /** Who signed the latest architect's (Form 1) and engineer's (Form 2) certificates, and when they visited. */
  certifiedBy: {
    architect: { name: string; coaRegNo: string | null; visitedOn: string | null; submittedOn: string | null; pdf: string | null } | null;
    engineer: { name: string; visitedOn: string | null; submittedOn: string | null } | null;
  };
  certificateUid: string | null;
  amenities: Amenity[];
  collectionBank: {
    bank: string;
    branch: string | null;
    ifsc: string | null;
    name: string | null;
    account: string | null;
  } | null;
  reraAccount: {
    deposit: number | null;
    withdrawal: number | null;
    balance: number | null;
    to: string | null;
  } | null;
  promoter: {
    name: string | null;
    type: string | null;
    address: string | null;
    incorporated: string | null;
    registered: string | null;
    status: string | null;
    district: string | null;
    declared: DeclaredProfile;
    /**
     * Only the authorised signatory here. Partner and director names reach browsers only through the
     * login-only `developer.trackRecord`, by name and role with their linked projects (Suraj, 2026-12-08).
     * Their phone, email, photo, Aadhaar, PAN and address are never stored or sent.
     */
    signatory: string | null;
  } | null;
  architects: Professional[];
  engineers: Professional[];
  contractors: Professional[];
  agents: Professional[];
  previous: PreviousProject[];
  scores: {
    overall: number | null;
    architect: number | null;
    engineer: number | null;
    timeElapsed: number | null;
    label: string | null;
  } | null;
  trend: { label: string; value: number }[];
  blocks: {
    name: string;
    progress: number | null;
    start: string | null;
    end: string | null;
    floors: number | null;
    lifts: number | null;
    slabs: number | null;
    slabsDone: number | null;
    unitsBooked: number | null;
    stages: Stage[];
  }[];
  commonProgress: number | null;
  finance: {
    estimated: number;
    incurred: number;
    workDone: number | null;
    asOf: string | null;
  } | null;
  quarters: Quarter[];
  status_rows: {
    type: string;
    number: string;
    date: string | null;
    status: string | null;
  }[];
  annual: {
    year: string;
    status: string | null;
    submittedOn: string | null;
    pdf: string | null;
  }[];
  filings: Filing[];
  docs: DocLink[];
  permissions: {
    block: string;
    date: string | null;
    number: string | null;
    pdf: string | null;
  }[];
  units: UnitRow[];
  /** GujRERA file ids: cover image first, then per-block site photos. */
  photos: string[];
};

/**
 * The map's price layer: the projects in each square of a grid laid over the view, counted, with the median
 * estimated ₹ per m² once at least `PRICE_MIN_PROJECTS` of them are priced, so one listing never colours an area.
 * Estimates from filed cost and area ranges (see `pricePerArea`), not sale prices.
 */
export const PRICE_MIN_PROJECTS = 3;

export type PriceCell = {
  /** The cell's south-west corner; it is `size` degrees on each side. */
  south: number;
  west: number;
  /** The average position of the projects in it: where its tag goes, and where a smooth surface puts its value. */
  lat: number;
  lng: number;
  /** Every project in it that matches the filters, priced or not. */
  count: number;
  /**
   * How many of them have a usable price: cost and area both filed and above zero, and the rate believable.
   * Projects with a zero or missing price are counted above but never pull the median down.
   */
  priced: number;
  /** Null when fewer than `PRICE_MIN_PROJECTS` of them are priced. */
  medianPerSqm: number | null;
};

export type PriceGrid = {
  /** Cell side, in degrees. */
  size: number;
  cells: PriceCell[];
  /** Across every priced project in view: the colour scale runs from `low` (green) through `mid` to `high` (red). */
  scale: { low: number; mid: number; high: number; count: number } | null;
};

/** A project's price against similar projects around it. */
export type AreaPrice = {
  medianPerSqm: number;
  count: number;
  /** How far around the project the others were taken from. */
  radiusKm: number;
};
