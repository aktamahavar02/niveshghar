import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

/**
 * GujRERA project data (Ahmedabad / Gandhinagar). Ids are GujRERA's own ids.
 * Money is INR, areas are m². Filled by the bulk fetch scripts and by signed-in users' browsers.
 * No allottee names, KYC, unit prices or personal contact data are stored.
 */

const money = (name: string) => numeric(name, { precision: 14, scale: 0, mode: "number" });
const area = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });
const pctCol = (name: string) => numeric(name, { precision: 6, scale: 2, mode: "number" });
const stamp = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const promoter = pgTable(
  "promoter",
  {
    id: integer("id").primaryKey(), // GujRERA promoterId
    name: varchar("name").notNull(),
    type: varchar("type"),
    address: text("address"),
    pinCode: varchar("pin_code", { length: 6 }),
    incorporatedOn: date("incorporated_on"),
    registeredOn: date("registered_on"),
    status: varchar("status"),
    district: varchar("district"),
    // Self-declared on registration ("entities_*"), not verified by GujRERA. The group name is free text:
    // unrelated firms share generic names like "Shreeji Developers", so it does not identify a group alone.
    groupName: varchar("group_name"),
    website: varchar("website"),
    experienceYears: integer("experience_years"),
    declaredProjects: integer("declared_projects"),
    declaredCompleted: integer("declared_completed"),
    declaredOngoing: integer("declared_ongoing"),
    fetchedAt: stamp("fetched_at").notNull().defaultNow(),
    /** Last fetch of GujRERA's track record (promoter_track_link, project_track); null = never. */
    trackFetchedAt: stamp("track_fetched_at"),
  },
  (t) => [index("promoter_name_idx").on(t.name)],
);

export const promoterPartner = pgTable(
  "promoter_partner",
  {
    id: serial("id").primaryKey(),
    promoterId: integer("promoter_id")
      .notNull()
      .references(() => promoter.id, { onDelete: "cascade" }),
    name: varchar("name").notNull(),
    isSignatory: boolean("is_signatory").notNull().default(false),
    /** District only: no address, PAN, Aadhaar, phone, email or photo is kept for people. */
    district: varchar("district"),
  },
  (t) => [index("promoter_partner_promoter_idx").on(t.promoterId)],
);

export const previousProject = pgTable(
  "previous_project",
  {
    id: serial("id").primaryKey(),
    promoterId: integer("promoter_id")
      .notNull()
      .references(() => promoter.id, { onDelete: "cascade" }),
    name: varchar("name").notNull(),
    status: varchar("status"),
    address: text("address"),
    /** GujRERA id when the earlier project is itself registered. No foreign key: it may not be fetched. */
    projectId: integer("project_id"),
    description: text("description"),
    landType: varchar("land_type"),
    district: varchar("district"),
    expectedCompletion: date("expected_completion"),
    monthsDelayed: integer("months_delayed"),
    casesPending: boolean("cases_pending"),
    caseDetails: text("case_details"),
    paymentPending: boolean("payment_pending"),
    completionCertUid: varchar("completion_cert_uid"),
  },
  (t) => [index("previous_project_promoter_idx").on(t.promoterId)],
);

/**
 * GujRERA's "Promoter Track Records" (`project_reg//promoter/profile?prmId=`): one row per (person or firm,
 * project) pair, replaced per promoter on each fetch. People are kept by name only, grouped as GujRERA groups
 * them inside one promoter's response: no PAN, email, phone, address or photo, and no matching across promoters.
 */
export const promoterTrackLink = pgTable(
  "promoter_track_link",
  {
    id: serial("id").primaryKey(),
    /** The promoter whose track record this row came from (prmId). */
    promoterId: integer("promoter_id")
      .notNull()
      .references(() => promoter.id, { onDelete: "cascade" }),
    /** GujRERA's associateType, raw: "Other Project of Same Promoter" | "Partner/Director" | "Authorised Signatory". */
    associateType: varchar("associate_type").notNull(),
    /** The partner's or director's name; null on the promoter's own project rows. */
    personName: varchar("person_name"),
    /** GujRERA projRegId. No foreign key: the project may not be in our list yet. */
    projectId: integer("project_id").notNull(),
    projectName: varchar("project_name").notNull(),
    regNo: varchar("reg_no"),
    /** The promoter that owns the linked project (pmtrId), with its name and type as GujRERA sent them. No foreign key. */
    projectPromoterId: integer("project_promoter_id"),
    projectPromoterName: varchar("project_promoter_name"),
    projectPromoterType: varchar("project_promoter_type"),
  },
  (t) => [
    // associateType is in the key: one person can be both partner and signatory on the same project.
    unique("promoter_track_link_uq").on(t.promoterId, t.projectId, t.associateType, t.personName).nullsNotDistinct(),
    index("promoter_track_link_project_idx").on(t.projectId),
  ],
);

/**
 * GujRERA's own summary of a project, from the track-record response. One row per project, whichever promoter's
 * response it came from: every response carries the same values, so the last write wins.
 */
export const projectTrack = pgTable("project_track", {
  /** GujRERA projRegId. No foreign key, as in promoter_track_link. */
  projectId: integer("project_id").primaryKey(),
  /** pdate "dd/mm/yyyy - dd/mm/yyyy". */
  startDate: date("start_date"),
  endDate: date("end_date"),
  /** qprSummary "Total:N | STATUS:n; STATUS:n". The counts can exceed the total: GujRERA's figures disagree. */
  qprTotal: integer("qpr_total"),
  qprByStatus: jsonb("qpr_by_status").$type<Record<string, number>>(),
  /** Raw, for re-parsing. */
  qprSummary: varchar("qpr_summary"),
  /** qeStatus before the "|": SUBMITTED, ACTIVE, ... (project end report). */
  endReportStatus: varchar("end_report_status"),
  /** qeStatus after the "|", e.g. "24-August-2021". */
  endReportOn: date("end_report_on"),
  /**
   * Counts and amounts only, never case or challan numbers. Null = not known (GujRERA sent null, or the list
   * could not be read). Complaints are the general and offline ones GujRERA lists in `pendingComplaints`, all
   * statuses; suo-motu (SOUMOTO) cases are counted as authority actions instead, so nothing counts twice.
   */
  complaints: integer("complaints"),
  /** Complaints not CLOSED. */
  openComplaints: integer("pending_complaints"),
  /** GujRERA's associatedComplaintCount, raw: includes suo-motu cases and can exceed the listed entries. */
  gujreraComplaintCount: integer("gujrera_complaint_count"),
  authorityActions: integer("authority_actions"),
  openAuthorityActions: integer("open_authority_actions"),
  /** Challans in pendingChlnList ("penalty notices"); whether they are paid is not known. */
  penaltyNotices: integer("pending_challans"),
  /** Notices by GujRERA status (so far only SUCCESS), to change the rule later without refetching. */
  penaltyNoticesByStatus: jsonb("penalty_notices_by_status").$type<Record<string, number>>(),
  penaltyAmount: money("penalty_amount"),
  fetchedAt: stamp("fetched_at").notNull().defaultNow(),
});

export const project = pgTable(
  "project",
  {
    id: integer("id").primaryKey(), // GujRERA projRegId
    promoterId: integer("promoter_id").references(() => promoter.id, { onDelete: "set null" }),
    name: varchar("name").notNull(),
    regNo: varchar("reg_no").notNull().unique(),
    promoterName: varchar("promoter_name"),
    promoterType: varchar("promoter_type"),
    projectType: varchar("project_type"),
    status: varchar("status"),
    description: text("description"),
    address: text("address"),
    pinCode: varchar("pin_code", { length: 6 }),
    district: varchar("district"),
    /**
     * Name, promoter, address and registration number as lower-case words separated by single spaces.
     * Maintained by the database; the text search matches against it.
     */
    searchText: text("search_text").generatedAlwaysAs(
      sql`regexp_replace(lower(coalesce(name, '') || ' ' || coalesce(promoter_name, '') || ' ' || coalesce(address, '') || ' ' || coalesce(reg_no, '')), '[^[:alnum:]]+', ' ', 'g')`,
    ),
    lat: numeric("lat", { precision: 9, scale: 6, mode: "number" }),
    lng: numeric("lng", { precision: 9, scale: 6, mode: "number" }),
    badCoordinates: boolean("bad_coordinates").notNull().default(false),
    polygon: jsonb("polygon").$type<[number, number][]>(),
    registrationPeriod: varchar("registration_period"),
    approvingAuthority: varchar("approving_authority"),
    affordableHousing: boolean("affordable_housing"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    extendedEndDate: date("extended_end_date"),
    approvedOn: date("approved_on"),
    landAreaM2: area("land_area_m2"),
    openAreaM2: area("open_area_m2"),
    coveredAreaM2: area("covered_area_m2"),
    totalCarpetAreaM2: area("total_carpet_area_m2"),
    coveredParking: integer("covered_parking"),
    blockCount: integer("block_count"),
    landCost: money("land_cost"),
    estimatedCost: money("estimated_cost"),
    totalCost: money("total_cost"),
    unitAreaMinM2: area("unit_area_min_m2"),
    unitAreaMaxM2: area("unit_area_max_m2"),
    unitCostMin: money("unit_cost_min"),
    unitCostMax: money("unit_cost_max"),
    // Cleaned by the database from the raw values above, which stay as GujRERA sent them. Its min and max are
    // often swapped, and placeholder prices like ₹1 are common. Junk counts as missing; low is never above high.
    costLow: money("cost_low").generatedAlwaysAs(
      sql`least(case when unit_cost_min >= 100000 then unit_cost_min end, case when unit_cost_max >= 100000 then unit_cost_max end)`,
    ),
    costHigh: money("cost_high").generatedAlwaysAs(
      sql`greatest(case when unit_cost_min >= 100000 then unit_cost_min end, case when unit_cost_max >= 100000 then unit_cost_max end)`,
    ),
    areaLowM2: area("area_low_m2").generatedAlwaysAs(
      sql`least(case when unit_area_min_m2 between 5 and 50000 then unit_area_min_m2 end, case when unit_area_max_m2 between 5 and 50000 then unit_area_max_m2 end)`,
    ),
    areaHighM2: area("area_high_m2").generatedAlwaysAs(
      sql`greatest(case when unit_area_min_m2 between 5 and 50000 then unit_area_min_m2 end, case when unit_area_max_m2 between 5 and 50000 then unit_area_max_m2 end)`,
    ),
    /** Year of the RERA deadline: extended, else from the detail, else the end of the bulk list's period. */
    possessionYear: integer("possession_year").generatedAlwaysAs(
      sql`coalesce(extract(year from extended_end_date), extract(year from end_date), substring(registration_period from '([0-9]{4})[[:space:]]*$')::int)::int`,
    ),
    coverImageUid: varchar("cover_image_uid"),
    certificateUid: varchar("certificate_uid"),
    formOneId: integer("form_one_id"),
    formTwoId: integer("form_two_id"),
    formThreeId: integer("form_three_id"),
    // Latest progress scores (quarterly filings)
    progressOverallPct: pctCol("progress_overall_pct"),
    progressArchitectPct: pctCol("progress_architect_pct"),
    progressEngineerPct: pctCol("progress_engineer_pct"),
    timeElapsedPct: pctCol("time_elapsed_pct"),
    progressLabel: varchar("progress_label"),
    commonAmenitiesPct: pctCol("common_amenities_pct"),
    // Engineer-certified spend (Form 2)
    costEstimatedForm2: money("cost_estimated_form2"),
    costIncurredForm2: money("cost_incurred_form2"),
    costIncurredAsOf: date("cost_incurred_as_of"),
    // Bank
    collectionBankName: varchar("collection_bank_name"),
    collectionBankBranch: varchar("collection_bank_branch"),
    collectionBankIfsc: varchar("collection_bank_ifsc"),
    collectionAccountHolder: varchar("collection_account_holder"),
    collectionAccountNo: varchar("collection_account_no"),
    reraAccountDeposited: money("rera_account_deposited"),
    reraAccountWithdrawn: money("rera_account_withdrawn"),
    reraAccountBalance: money("rera_account_balance"),
    reraAccountStatementTo: date("rera_account_statement_to"),
    // Land records, for checking title with the revenue office
    taluka: varchar("taluka"),
    village: varchar("village"),
    tpScheme: varchar("tp_scheme"),
    finalPlotNo: varchar("final_plot_no"),
    revenueSurveyNo: varchar("revenue_survey_no"),
    citySurveyNo: varchar("city_survey_no"),
    openParkingM2: area("open_parking_m2"),
    coveredParkingM2: area("covered_parking_m2"),
    parkingForSale: integer("parking_for_sale"),
    // Latest architect's certificate (Form 1) and engineer's certificate (Form 2)
    form1Architect: varchar("form1_architect"),
    form1CoaRegNo: varchar("form1_coa_reg_no"),
    form1SiteVisitOn: date("form1_site_visit_on"),
    form1SubmittedOn: date("form1_submitted_on"),
    form1PdfUid: varchar("form1_pdf_uid"),
    form2Engineer: varchar("form2_engineer"),
    form2SiteVisitOn: date("form2_site_visit_on"),
    form2SubmittedOn: date("form2_submitted_on"),
    /** Search / list data refreshed (bulk fetch script). */
    fetchedAt: stamp("fetched_at").notNull().defaultNow(),
    /** Full project view (detail tabs) refreshed. Null = never fetched. The 24h cache keys off this. */
    detailFetchedAt: stamp("detail_fetched_at"),
    /** Signed-in user whose browser supplied the current detail. Null when it came from the bulk script. */
    detailFetchedBy: text("detail_fetched_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    index("project_promoter_idx").on(t.promoterId),
    index("project_type_idx").on(t.projectType),
    index("project_geo_idx").on(t.lat, t.lng),
    // Speeds the text search: LIKE and typo matching on the normalized words.
    index("project_search_trgm_idx").using("gin", t.searchText.op("gin_trgm_ops")),
  ],
);

export const projectBlock = pgTable(
  "project_block",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    name: varchar("name").notNull(),
    startDate: date("start_date"),
    endDate: date("end_date"),
    progressPct: pctCol("progress_pct"),
    floors: integer("floors"),
    lifts: integer("lifts"),
    slabs: integer("slabs"),
    slabsDone: integer("slabs_done"),
    unitsBooked: integer("units_booked"),
  },
  (t) => [uniqueIndex("project_block_name_uq").on(t.projectId, t.name)],
);

export const blockStage = pgTable(
  "block_stage",
  {
    id: serial("id").primaryKey(),
    blockId: integer("block_id")
      .notNull()
      .references(() => projectBlock.id, { onDelete: "cascade" }),
    stage: varchar("stage").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    donePct: pctCol("done_pct").notNull(),
    plannedStart: date("planned_start"),
    plannedEnd: date("planned_end"),
    /** As certified by the architect. Only newer Form 1 versions carry them. */
    actualStart: date("actual_start"),
    actualEnd: date("actual_end"),
  },
  (t) => [uniqueIndex("block_stage_uq").on(t.blockId, t.stage)],
);

export const projectAmenity = pgTable(
  "project_amenity",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    amenity: varchar("amenity").notNull(),
    donePct: pctCol("done_pct").notNull().default(0),
    plannedStart: date("planned_start"),
    plannedEnd: date("planned_end"),
    remarks: text("remarks"),
  },
  (t) => [uniqueIndex("project_amenity_uq").on(t.projectId, t.amenity)],
);

export const inventorySnapshot = pgTable(
  "inventory_snapshot",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    /** Date of the promoter's quarterly filing this count comes from. */
    asOf: date("as_of"),
    total: integer("total").notNull(),
    booked: integer("booked").notNull(),
    unbooked: integer("unbooked").notNull(),
    fetchedAt: stamp("fetched_at").notNull().defaultNow(),
  },
  (t) => [
    // NULLS NOT DISTINCT so projects with an unknown filing date still upsert to one row
    unique("inventory_snapshot_uq").on(t.projectId, t.asOf).nullsNotDistinct(),
  ],
);

export const inventoryBlockSnapshot = pgTable(
  "inventory_block_snapshot",
  {
    id: serial("id").primaryKey(),
    snapshotId: integer("snapshot_id")
      .notNull()
      .references(() => inventorySnapshot.id, { onDelete: "cascade" }),
    blockName: varchar("block_name").notNull(),
    booked: integer("booked").notNull(),
    unbooked: integer("unbooked").notNull(),
  },
  (t) => [uniqueIndex("inventory_block_snapshot_uq").on(t.snapshotId, t.blockName)],
);

export const progressPoint = pgTable(
  "progress_point",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    label: varchar("label").notNull(), // "January 2024"
    sortOrder: integer("sort_order").notNull().default(0),
    progressPct: pctCol("progress_pct").notNull(),
  },
  (t) => [uniqueIndex("progress_point_uq").on(t.projectId, t.label)],
);

export const quarterFiling = pgTable(
  "quarter_filing",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    quarter: varchar("quarter").notNull(), // Q-1 ... Q-E
    sortOrder: integer("sort_order").notNull().default(0),
    period: varchar("period"),
    dueOn: date("due_on"),
    submittedOn: date("submitted_on"),
    /** Raw GujRERA status (SUBMITTED / INACTIVE / ...). Overdue and upcoming are derived at read time. */
    rawStatus: varchar("raw_status"),
  },
  (t) => [uniqueIndex("quarter_filing_uq").on(t.projectId, t.quarter)],
);

export const annualFiling = pgTable(
  "annual_filing",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    financialYear: varchar("financial_year").notNull(), // 2024-25
    status: varchar("status"),
    submittedOn: date("submitted_on"),
    pdfUid: varchar("pdf_uid"),
  },
  (t) => [uniqueIndex("annual_filing_uq").on(t.projectId, t.financialYear)],
);

export const filingCertificate = pgTable(
  "filing_certificate",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    type: varchar("type").notNull(), // Registration, Q-1, ...
    sortOrder: integer("sort_order").notNull().default(0),
    submittedOn: date("submitted_on"),
    architectUid: varchar("architect_uid"),
    engineerUid: varchar("engineer_uid"),
    caUid: varchar("ca_uid"),
    form8Uid: varchar("form8_uid"),
  },
  (t) => [uniqueIndex("filing_certificate_uq").on(t.projectId, t.type, t.sortOrder)],
);

export const projectDocument = pgTable(
  "project_document",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    kind: varchar("kind").notNull(), // label, e.g. "Brochure"
    fileUid: varchar("file_uid").notNull(),
  },
  (t) => [uniqueIndex("project_document_uq").on(t.projectId, t.fileUid)],
);

export const buildingUsePermission = pgTable(
  "building_use_permission",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    blockName: varchar("block_name"),
    issuedOn: date("issued_on"),
    certNo: varchar("cert_no"),
    fileUid: varchar("file_uid"),
  },
  (t) => [index("building_use_permission_project_idx").on(t.projectId)],
);

export const projectProfessional = pgTable(
  "project_professional",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    role: varchar("role").notNull(), // architect | engineer | contractor | agent
    name: varchar("name").notNull(),
    licenceNo: varchar("licence_no"),
    yearsExperience: varchar("years_experience"),
    address: text("address"),
  },
  (t) => [index("project_professional_project_idx").on(t.projectId)],
);

/** Per-unit booking status (no allottee data). */
export const projectUnit = pgTable(
  "project_unit",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    block: varchar("block").notNull().default(""),
    flat: varchar("flat").notNull(),
    usage: varchar("usage"),
    carpetM2: area("carpet_m2"),
    extraM2: area("extra_m2"),
    booked: boolean("booked").notNull(),
    agreementDate: date("agreement_date"),
  },
  (t) => [uniqueIndex("project_unit_uq").on(t.projectId, t.block, t.flat)],
);

/** GujRERA file ids for project photos: cover image first (sort 0), then per-block site photos. */
export const projectPhoto = pgTable(
  "project_photo",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    fileUid: varchar("file_uid").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("project_photo_uq").on(t.projectId, t.fileUid)],
);

/** Junction between `user` and `project`: the properties a user has saved. */
export const userProjects = pgTable(
  "user_projects",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: integer("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    createdAt: stamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.projectId] }),
    index("user_projects_user_created_idx").on(t.userId, t.createdAt),
  ],
);

/** What OpenStreetMap shows around a project (see packages/api/src/rera/nearby.ts). Refreshed monthly. */
export const projectNearby = pgTable("project_nearby", {
  projectId: integer("project_id")
    .primaryKey()
    .references(() => project.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  fetchedAt: stamp("fetched_at").notNull().defaultNow(),
  /** The user whose browser fetched it; null for the bulk script. */
  fetchedBy: text("fetched_by"),
});
