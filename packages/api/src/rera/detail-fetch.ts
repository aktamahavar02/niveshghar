import { gget, gpost, gujreraBlocked } from "./gujrera";
import { fetchInventory } from "./list";
import type { Inventory } from "./types";

type J = any;

/** What one full GujRERA project view yields, shaped for storage. Dates are ISO. Contact data is dropped. */
export type DetailData = {
  project: {
    promoterName: string | null;
    status: string | null;
    approvingAuthority: string | null;
    approvedOn: string | null;
    startDate: string | null;
    endDate: string | null;
    extendedEndDate: string | null;
    affordableHousing: boolean | null;
    blockCount: number | null;
    landAreaM2: number | null;
    openAreaM2: number | null;
    coveredAreaM2: number | null;
    totalCarpetAreaM2: number | null;
    coveredParking: number | null;
    landCost: number | null;
    estimatedCost: number | null;
    totalCost: number | null;
    certificateUid: string | null;
    formOneId: number | null;
    formTwoId: number | null;
    formThreeId: number | null;
    progressOverallPct: number | null;
    progressArchitectPct: number | null;
    progressEngineerPct: number | null;
    timeElapsedPct: number | null;
    progressLabel: string | null;
    commonAmenitiesPct: number | null;
    costEstimatedForm2: number | null;
    costIncurredForm2: number | null;
    costIncurredAsOf: string | null;
    collectionBankName: string | null;
    collectionBankBranch: string | null;
    collectionBankIfsc: string | null;
    collectionAccountHolder: string | null;
    collectionAccountNo: string | null;
    reraAccountDeposited: number | null;
    reraAccountWithdrawn: number | null;
    reraAccountBalance: number | null;
    reraAccountStatementTo: string | null;
    taluka: string | null;
    village: string | null;
    tpScheme: string | null;
    finalPlotNo: string | null;
    revenueSurveyNo: string | null;
    citySurveyNo: string | null;
    openParkingM2: number | null;
    coveredParkingM2: number | null;
    parkingForSale: number | null;
    form1Architect: string | null;
    form1CoaRegNo: string | null;
    form1SiteVisitOn: string | null;
    form1SubmittedOn: string | null;
    form1PdfUid: string | null;
    form2Engineer: string | null;
    form2SiteVisitOn: string | null;
    form2SubmittedOn: string | null;
  };
  promoter: {
    id: number;
    name: string;
    type: string | null;
    address: string | null;
    pinCode: string | null;
    incorporatedOn: string | null;
    registeredOn: string | null;
    status: string | null;
    district: string | null;
    groupName: string | null;
    website: string | null;
    experienceYears: number | null;
    declaredProjects: number | null;
    declaredCompleted: number | null;
    declaredOngoing: number | null;
    /** Name, role and district only. */
    partners: { name: string; isSignatory: boolean; district: string | null }[];
  } | null;
  previous: {
    name: string;
    status: string | null;
    address: string | null;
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
  }[];
  blocks: {
    name: string;
    startDate: string | null;
    endDate: string | null;
    progressPct: number | null;
    floors: number | null;
    lifts: number | null;
    slabs: number | null;
    slabsDone: number | null;
    unitsBooked: number | null;
    stages: {
      stage: string;
      sortOrder: number;
      donePct: number;
      plannedStart: string | null;
      plannedEnd: string | null;
      actualStart: string | null;
      actualEnd: string | null;
    }[];
  }[];
  amenities: {
    amenity: string;
    donePct: number;
    plannedStart: string | null;
    plannedEnd: string | null;
    remarks: string | null;
  }[];
  trend: { label: string; sortOrder: number; progressPct: number }[];
  quarters: {
    quarter: string;
    sortOrder: number;
    period: string | null;
    dueOn: string | null;
    submittedOn: string | null;
    rawStatus: string | null;
  }[];
  annual: { financialYear: string; status: string | null; submittedOn: string | null; pdfUid: string | null }[];
  certificates: {
    type: string;
    sortOrder: number;
    submittedOn: string | null;
    architectUid: string | null;
    engineerUid: string | null;
    caUid: string | null;
    form8Uid: string | null;
  }[];
  docs: { kind: string; fileUid: string }[];
  permissions: { blockName: string | null; issuedOn: string | null; certNo: string | null; fileUid: string | null }[];
  professionals: {
    role: string;
    name: string;
    licenceNo: string | null;
    yearsExperience: string | null;
    address: string | null;
  }[];
  units: {
    block: string;
    flat: string;
    usage: string | null;
    carpetM2: number | null;
    extraM2: number | null;
    booked: boolean;
    agreementDate: string | null;
  }[];
  photos: string[];
  inventory: Inventory | null;
};

const num = (v: J): number | null => {
  if (v == null || v === "" || v === "NA") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const str = (v: J): string | null => (typeof v === "string" && v.trim() && v.trim() !== "NA" ? v.trim() : null);
/** A whole, non-negative count; GujRERA sends them as numbers or strings. */
const count = (v: J): number | null => {
  const n = num(v);
  return n != null && n >= 0 && n <= 1_000_000 ? Math.round(n) : null;
};
/** Free text, minus the placeholders filers type into required boxes ("-", "NA", "nil"). */
const note = (v: J, max = 500): string | null => {
  const s = typeof v === "number" ? String(v) : str(v);
  if (!s || /^[-.\s0]*$|^(n\.?a\.?|nil|none|null)$/i.test(s)) return null;
  return s.slice(0, max);
};
/**
 * An architect's remark, unless it only repeats the done % or says nothing: "70", "Done", "WIP", "Yet to
 * start", "Nill". Remarks like "Self developed" or "Borewell" say who provides it or how, and are kept.
 */
const EMPTY_REMARK = new RegExp(
  [
    "^[\\d.\\s%]+$",
    "^(no\\s+)?remarks?$",
    "^nill?$",
    "^(ok|yes|no|wip|pending|provided)$",
    "^(work\\s+)?(is\\s+)?(done|completed?|complited|in\\s+progress|progress|under\\s+(process|progress))$",
    "^working\\s+(in\\s+)?progress$",
    "^(work\\s+)?(is\\s+)?(not\\s+)?(yet\\s+)?(to\\s+be\\s+)?(start|started|commenced?)(\\s+yet)?$",
    "^(work\\s+)?(yet\\s+)?to\\s+(be\\s+)?(start|started|commence)$",
    "^(work\\s+)?not\\s+(yet\\s+)?(start|started|commenced)(\\s+yet)?$",
  ].join("|"),
  "i",
);
const remark = (v: J): string | null => {
  const s = note(v);
  return s && !EMPTY_REMARK.test(s.replace(/[.\s]+$/, "")) ? s : null;
};
const yesNo = (v: J): boolean | null => {
  const s = str(v)?.toUpperCase();
  return s === "YES" ? true : s === "NO" ? false : null;
};

/** dd-MM-yyyy, or ISO-ish ("2025-04-30T00:00..." / "2025-07-07 10:57:11.0"), to YYYY-MM-DD. Null if not a real date. */
export function iso(v: J): string | null {
  const s = str(v);
  if (!s) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(s);
  const out = m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
  if (!out) return null;
  const d = new Date(`${out}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === out ? out : null;
}

const STAGES: [label: string, key: string, done: string, hideWhen?: string][] = [
  ["Excavation", "excavation", "excavationWrokDone"],
  ["Plinth", "plinth", "plinthWorkDone", "totalNoOfPlinth"],
  ["Podium", "podium", "podiumsWorkDone", "totalNoOfPodiums"],
  ["Stilt floor", "still", "stiltFloorWorkDone"],
  ["Slabs", "slab", "slabsWorkDone"],
  ["Internal work", "internal", "internalDetailsWrkDone"],
  ["Sanitary fittings", "sanitary", "sanitaryFittings"],
  ["Staircases", "staircase", "staircases"],
  ["External work", "external", "externalDetail"],
  ["Installations", "installation", "installationOfAll"],
  ["Common areas", "common", "commonWorkDone"],
];

/** Newer Form 1 versions add these with a done % but no dates; listed only when the block proposes them. */
const EXTRA_STAGES: [label: string, key: string][] = [
  ["Plumbing", "plumbing"],
  ["Plaster", "plaster"],
  ["Terrace waterproofing", "terrace"],
  ["Lifts", "lifts"],
];

const AMENITIES: [key: string, label: string][] = [
  ["internalRoad", "Internal roads"],
  ["waterSupply", "Water supply"],
  ["sewerage", "Sewerage"],
  ["stormWaterDrains", "Storm water drains"],
  ["landscaping", "Landscaping / garden"],
  ["streetLighting", "Street lighting"],
  ["communityBuildings", "Community buildings"],
  ["treatmentAndDisposal", "Sewage treatment"],
  ["solidWasteManagement", "Solid waste management"],
  ["waterConservation", "Water conservation"],
  ["energyManagement", "Energy management"],
  ["fireProtection", "Fire protection"],
  ["electricalMeterRoom", "Electrical meter room"],
  ["fireFighting", "Fire fighting"],
  ["drinkingWaterFacilities", "Drinking water"],
  ["emergencyEvacuation", "Emergency evacuation"],
  ["useofRenewableEnergy", "Renewable energy"],
  ["security", "Security"],
  ["letterBox", "Letter boxes"],
  ["compoundWall", "Compound wall"],
  ["plinthProtection", "Plinth protection"],
  ["waterTank", "Water tank"],
  ["otherRequirement", "Other works"],
];

/**
 * Project-wide NOCs from the architect's certificate. Not read: the railway, highway, metro, high-tension
 * line, gas line, ONGC, irrigation, Disturbed Areas Act, jail, coastal zone, ASI and forest slots. The form
 * asks for every one, and the same ~4,100 projects fill all twelve, mostly with "not applicable" letters;
 * at ~50,000 rows they cost more database space than they are worth.
 */
const NOCS: [label: string, key: string][] = [
  ["Non-agricultural (NA) order", "nonAgriculturedocUId"],
  ["Environment clearance", "environmentDocUId"],
  ["Airport NOC", "airportDocUId"],
];

/** GujRERA's own site, which filers enter when they have no website. */
const NOT_A_WEBSITE = /gujrera\.gujarat\.gov\.in/i;

const DOCS: [label: string, key: string][] = [
  ["Approved layout plan", "approveLayoutPlanDocUId"],
  ["Land documents & location", "landLocationFileDocUId"],
  ["Approved building / plotting plan", "approvedBuildingPlanPlottingPlanUId"],
  ["Infrastructure plan", "approveSacPlanDocUId"],
  ["Brochure", "brochureOfCurrentProjectDocUId"],
  ["Project specification", "projectSpecificDocUId"],
  ["Commencement certificate", "commencementCertDocUId"],
  ["Sale agreement format", "performaForSaleOfAgreementUId"],
  ["Allotment letter format", "performaOfAllotmentLetterDocUId"],
  ["Area development", "areaDevelopmentDocUId"],
  ["Encumbrance certificate", "encumbranceCertificateDocUId"],
  ["Title report", "titleReportUId"],
  ["Title clearance certificate", "titleClearanceCertificateUId"],
  ["Property card", "propertyCard3UId"],
  ["Declaration (Form B)", "declarationFormbDocUId"],
  ["NOCs from authorities", "allNOCsfromAuthoritiesUId"],
];

const prof = (role: string, o: J, reg: string, addr: string) => ({
  role,
  name: str(o.name) ?? "—",
  licenceNo: str(o[reg]),
  yearsExperience: str(String(o.profExperience ?? "")),
  address: str(o[addr]),
});

/** Fetches everything the GujRERA project view shows. Returns null if GujRERA returned nothing usable. */
export async function fetchDetail(id: number, coverUid: string | null): Promise<DetailData | null> {
  if (gujreraBlocked()) return null;
  const [main, all, qpr, prog, trend, qtrs, apps, five, filings, docs, banks, col, prev, form, inv] =
    await Promise.all([
      gget<J>(`project_reg/public/getproject-details/${id}`),
      gget<J>(`project_reg/public/alldatabyprojectid/${id}`),
      gget<J>(`project_reg/public/project-app/get-project-details-for-qpr/${id}`),
      gget<J>(`project_reg/public/getProjectProgressReports-ByPrjRegId/${id}`),
      gget<J>(`quarter/get-project-progress/${id}`),
      gget<J>(`quarter/public/getprojectqtrs/${id}`),
      gget<J>(`project_reg/public/projectAllApplications/${id}`),
      gget<J>(`form_five/get-formfive-records-till-date/${id}`),
      gget<J>(`formone/public/getpublicform-one-form-two-id/${id}`),
      gget<J>(`project_reg/public/getproject-doc/${id}`),
      gget<J>(`project_reg/public/project-app/getproject-banks/${id}`),
      gget<J>(`project_reg/public/bank/get_col_account/${id}`),
      gget<J>(`project_reg/public/getprev-project-list/${id}`),
      gget<J>(`quarter/public/get-qtr-form-details/${id}`),
      fetchInventory(id),
    ]);

  // Without the two core responses this is a failed fetch, not an empty project. Saving it would wipe good data.
  if (!main?.data || !all?.data) return null;

  const d = main?.data ?? {};
  const pd = d.projectDetail ?? {};
  const a = all?.data ?? {};
  const formOneId = num(form?.data?.formOneId) ?? num(a.formOneId);
  const formTwoId = num(form?.data?.formTwoId) ?? num(a.formTwoId);
  const formThreeId = num(form?.data?.formThreeId) ?? num(a.formThreeId);

  const [promoterRaw, f1, f2, noc] = await Promise.all([
    a.promoterId ? gget<J>(`user_reg/promoter/promoter${a.promoterId}`) : null,
    formOneId ? gget<J>(`formone/public/getfrom-one-byformone-id/${formOneId}`) : null,
    formTwoId ? gget<J>(`formtwo/public/getform-two-by-id/${formTwoId}`) : null,
    formOneId ? gget<J>(`formone/public/project/noc/getnoc-by-proj-proid-type/${id}/${formOneId}`) : null,
  ]);
  const f1d = f1?.data ?? {};
  const blockNames: string[] = (f1d.formOneAList ?? []).map((b: J) => String(b.blockName)).filter(Boolean);
  if (!blockNames.length && inv) blockNames.push(...inv.blocks.map((b) => b.name));

  // Unit grid (masked endpoint) and per-block site photos.
  const [unitLists, photoLists] = await Promise.all([
    formThreeId
      ? Promise.all(blockNames.map((blockName) => gpost<J>("formthree/public/get-inv-details-for-view", { blockName, formThreeId })))
      : [],
    formOneId
      ? Promise.all(
          blockNames.map((b) => gget<J>(`formone/public/getfrom-one-photos-by-name/${formOneId}/${encodeURIComponent(b)}`)),
        )
      : [],
  ]);

  // allottee names / KYC / consideration are never read
  const units: DetailData["units"] = [];
  for (const l of unitLists as J[]) {
    for (const u of l?.data ?? []) {
      units.push({
        block: String(u.blockName ?? ""),
        flat: String(u.flatNo ?? ""),
        usage: str(u.usage),
        carpetM2: num(u.carpetArea),
        extraM2: num(u.areaofExBalcony),
        booked: String(u.status).toUpperCase() === "BOOKED",
        agreementDate: iso(u.dateOfAgrrement),
      });
    }
  }

  const photos = [
    ...new Set([
      ...(coverUid ? [coverUid] : []),
      // GujRERA's list can contain empty strings
      ...(photoLists as J[]).flatMap((l) => (l?.data?.photoList ?? []) as string[]).filter(Boolean),
    ]),
  ];

  const blocks: DetailData["blocks"] = (f1d.formOneAList ?? []).map((b: J) => {
    const stages: DetailData["blocks"][number]["stages"] = [];
    for (const [label, key, done, hide] of STAGES) {
      if (str(b[`${key}StartDate`]) == null) continue;
      if (hide && (num(b[hide]) ?? 0) === 0) continue;
      stages.push({
        stage: label,
        sortOrder: stages.length,
        donePct: num(b[done]) ?? 0,
        plannedStart: iso(b[`${key}StartDate`]),
        plannedEnd: iso(b[`${key}EndDate`]),
        actualStart: iso(b[`${key}ActStartDate`]),
        actualEnd: iso(b[`${key}ActEndDate`]),
      });
    }
    for (const [label, key] of EXTRA_STAGES) {
      if (b[`${key}ProposedFlag`] !== true) continue;
      stages.push({
        stage: label,
        sortOrder: stages.length,
        donePct: num(b[`${key}WorkDone`]) ?? 0,
        plannedStart: null,
        plannedEnd: null,
        actualStart: null,
        actualEnd: null,
      });
    }
    return {
      name: String(b.blockName),
      startDate: iso(b.devStartDate),
      endDate: iso(b.devEndDate),
      progressPct: num(b.blockProgress),
      floors: count(b.noOfFloors),
      lifts: count(b.noOfLifts),
      slabs: count(b.totalNoOfSlabs),
      slabsDone: count(b.noOfCmpltdWorkRccSlabs),
      unitsBooked: count(b.noOfUnitsBooked),
      stages,
    };
  });

  const fb = f1d.formOneB ?? {};
  const amenities = AMENITIES.filter(([k]) => fb[`${k}YesNo`] === "YES").map(([k, label]) => ({
    amenity: label,
    donePct: num(fb[`${k}WorkDone`]) ?? 0,
    plannedStart: iso(fb[`${k}StartActivityDate`]),
    plannedEnd: iso(fb[`${k}EndActivityDate`]),
    remarks: remark(fb[`${k}Remarks`]),
  }));

  // Form 2: engineer-certified cost incurred
  const f2a: J[] = f2?.formTwoAList ?? [];
  let costEstimated: number | null = null;
  let costIncurred: number | null = null;
  let costAsOf: string | null = null;
  if (f2a.length) {
    const rows = [...f2a, ...(f2?.formTwoB ? [f2.formTwoB] : [])];
    costEstimated = rows.reduce((s, r) => s + (num(r.estimatedCost) ?? 0), 0);
    costIncurred = rows.reduce((s, r) => s + (num(r.costInncurred) ?? 0), 0);
    costAsOf = iso(f2a[0].inncurredOn);
  }

  const quarters: DetailData["quarters"] = (qtrs?.data ?? [])
    .filter((q: J) => !/^BWA/i.test(String(q.quarterName)))
    .map((q: J, i: number) => ({
      quarter: String(q.quarterName),
      sortOrder: i,
      period: `${q.startDateStr ?? ""} – ${q.endDateStr ?? ""}`,
      dueOn: iso(q.extendedDateStr),
      submittedOn: iso(q.submittedOnStr),
      rawStatus: str(q.status),
    }));

  const fivePdf = new Map<string, string>(
    (Array.isArray(five) ? five : []).map((r: J) => [String(r.projectFinancialYear), String(r.pdfUid)] as [string, string]),
  );
  const annual: DetailData["annual"] = ((apps?.data ?? []) as J[])
    .filter((r) => r.applicationType === "Annual Compliance")
    .map((r) => ({
      financialYear: String(r.applicationNumber),
      status: str(r.finalStatus),
      submittedOn: iso(r.approvalDate),
      pdfUid: fivePdf.get(String(r.applicationNumber)) ?? null,
    }));

  const certificates: DetailData["certificates"] = (filings?.result ?? []).map((r: J, i: number) => ({
    type: r.application_Type === "REG_PROCESS" ? "Registration" : String(r.application_Type),
    sortOrder: i,
    submittedOn: iso(r.submission_Date),
    architectUid: str(r.form_one_pdf_uid),
    engineerUid: str(r.form_two_pdf_uid),
    caUid: str(r.form_three_pdf_uid),
    form8Uid: str(r.form_eight_doc_uid),
  }));

  const pdoc = docs?.data?.projectdoc ?? {};
  const seen = new Set<string>();
  const docList: DetailData["docs"] = [];
  const addDoc = (kind: string, uid: unknown) => {
    if (typeof uid === "string" && uid && !seen.has(uid)) {
      seen.add(uid);
      docList.push({ kind, fileUid: uid });
    }
  };
  addDoc("Registration certificate", a.certificateUid);
  for (const [label, key] of DOCS) addDoc(label, pdoc[key]);

  // NOCs. Filers often upload one file for every NOC, so a file is listed once, under all the names it covers.
  const nocs = new Map<string, string[]>();
  const addNoc = (label: string, uid: unknown) => {
    if (typeof uid !== "string" || !uid || seen.has(uid)) return;
    nocs.set(uid, [...(nocs.get(uid) ?? []), label]);
  };
  const nd = noc?.formOneNOCDoc ?? {};
  for (const [label, key] of NOCS) addNoc(label, nd[key]);
  for (const o of (nd.otherNOCList ?? []) as J[]) {
    const name = note(o.nocDocName, 80);
    if (name) addNoc(name, o.otherNocDocUId);
  }
  for (const n of (noc?.blocksNocDocList ?? []) as J[]) {
    const block = note(String(n.blockName ?? ""), 80);
    const at = (label: string) => (block ? `${label} · ${block}` : label);
    addNoc(at("Fire NOC"), n.fireDocUId);
    addNoc(at("Lift licence"), n.liftDocUId);
    addNoc(at("BU plan"), n.buMapDocUId);
    for (const o of (n.blockotherNOCList ?? []) as J[]) {
      const name = note(o.nocDocName, 80);
      if (name) addNoc(at(name), o.nocOtherDocUId);
    }
  }
  for (const [uid, labels] of nocs) {
    addDoc(
      labels.length === 1 ? labels[0]! : `One file for ${labels.length} NOCs: ${labels.slice(0, 3).join(", ")}${labels.length > 3 ? ", …" : ""}`,
      uid,
    );
  }

  const permissions: DetailData["permissions"] = ((noc?.blocksNocDocList ?? []) as J[])
    .filter((n) => n.buCheck === "YES")
    .map((n) => ({
      blockName: str(String(n.blockName ?? "")),
      issuedOn: iso(n.buDate),
      certNo: str(n.buNumber),
      fileUid: str(n.buPdfDocUId),
    }));

  const fullName = (x: J, f: string, m: string, l: string) =>
    [x[f], x[m], x[l]].map((s: string | null) => s?.trim()).filter(Boolean).join(" ");
  const pr = promoterRaw;
  const promoter: DetailData["promoter"] =
    pr && a.promoterId
      ? {
          id: Number(a.promoterId),
          name: str(pr.promoterName) ?? "—",
          type: str(pr.promoterType),
          address:
            [pr.address, pr.address2, pr.talukaName, pr.districtName, pr.pinCode]
              .map((s: unknown) => (typeof s === "string" ? s.trim() : s ? String(s) : ""))
              .filter(Boolean)
              .join(", ") || null,
          pinCode: str(String(pr.pinCode ?? "")),
          incorporatedOn: iso(pr.dateOfIncorporation),
          registeredOn: iso(pr.registeredOn),
          status: str(pr.status),
          district: str(pr.entities_districtName) ?? str(pr.districtName),
          groupName: note(pr.entities_developerGroupName, 200),
          website: (() => {
            const w = note(pr.entities_websiteUrl, 300);
            return w && !NOT_A_WEBSITE.test(w) && !/\s/.test(w) ? w : null;
          })(),
          experienceYears: count(pr.entities_experienceInState),
          declaredProjects: count(pr.entities_totalProjects),
          declaredCompleted: count(pr.entities_noOfProjectsCompleted),
          declaredOngoing: count(pr.entities_ongoingProjects),
          // Name, role and district only: PAN, Aadhaar, phone, email, address and photos are never read.
          partners: [
            ...(pr.authorizedSignatoryList ?? []).slice(0, 1).map((x: J) => ({
              name: fullName(x, "authsignFirstName", "authsignMiddleName", "authsignLastName"),
              isSignatory: true,
              district: str(x.authsignDistrictName),
            })),
            ...(pr.assosiateList ?? []).map((x: J) => ({
              name: fullName(x, "associateFirstName", "associateMiddleName", "associateLastName"),
              isSignatory: false,
              district: str(x.assocaiteDistrictName),
            })),
          ].filter((x) => x.name),
        }
      : null;

  const bank = col?.data;
  const rb = banks?.data;
  const sc = prog?.data;

  return {
    project: {
      promoterName: str(pr?.promoterName ?? a.promoterName),
      status: str(pd.projectStatus),
      approvingAuthority: str(pd.approvingAuthority),
      approvedOn: iso(a.approvedDate),
      startDate: iso(pd.startDateStr),
      endDate: iso(pd.completionDateStr),
      extendedEndDate: iso(qpr?.data?.endDateAsPerExtension),
      affordableHousing: qpr?.data?.affordableHousing ? qpr.data.affordableHousing === "YES" : null,
      blockCount: num(qpr?.data?.noOfBlocks),
      landAreaM2: num(pd.totAreaOfLand),
      openAreaM2: num(pd.totOpenArea),
      coveredAreaM2: num(pd.totCoverdArea),
      totalCarpetAreaM2: num(pd.totCarpetArea),
      coveredParking: num(pd.coveredParking),
      landCost: num(pd.costOfLand),
      estimatedCost: num(pd.estimatedCost),
      totalCost: num(pd.totalProjectCost),
      certificateUid: str(a.certificateUid),
      formOneId,
      formTwoId,
      formThreeId,
      progressOverallPct: num(sc?.score),
      progressArchitectPct: num(sc?.archScore),
      progressEngineerPct: num(sc?.enggScore),
      timeElapsedPct: num(sc?.timeLaps),
      progressLabel: str(sc?.progress),
      commonAmenitiesPct: num(fb.formBProgRepot),
      costEstimatedForm2: costEstimated,
      costIncurredForm2: costIncurred,
      costIncurredAsOf: costAsOf,
      collectionBankName: bank ? str(bank.bankName) : null,
      collectionBankBranch: bank ? str(bank.branchName) : null,
      collectionBankIfsc: bank ? str(bank.ifscCode) : null,
      collectionAccountHolder: bank ? str(bank.accountName) : null,
      collectionAccountNo: bank ? str(bank.accountNumber) : null,
      reraAccountDeposited: rb ? num(rb.depositAmt) : null,
      reraAccountWithdrawn: rb ? num(rb.withdrwalAmt) : null,
      reraAccountBalance: rb ? num(rb.closingBal) : null,
      reraAccountStatementTo: rb ? iso(rb.closingDate) : null,
      taluka: str(pd.subDistName),
      village: note(pd.moje, 200),
      tpScheme: [note(pd.tPNo, 40) && `TP ${note(pd.tPNo, 40)}`, note(pd.tPName, 200)].filter(Boolean).join(" · ") || null,
      finalPlotNo: note(pd.finalPlotNo, 200),
      revenueSurveyNo: note(pd.revenueSurveyNo, 200),
      citySurveyNo: note(pd.citySurveyNo, 200),
      openParkingM2: num(pd.openParkingArea),
      coveredParkingM2: num(pd.coveredParkingArea),
      parkingForSale: count(pd.noOfParkinfForSale),
      form1Architect: note(f1d.architectName, 200),
      form1CoaRegNo: note(f1d.coaRegNo, 100),
      form1SiteVisitOn: iso(f1d.physicalVisitDate),
      form1SubmittedOn: iso(f1d.submitedOn),
      form1PdfUid: str(f1d.formOnePdfUId),
      form2Engineer: note(f2?.engineerName, 200),
      form2SiteVisitOn: iso(f2?.physicalVisitDateToSite),
      form2SubmittedOn: iso(f2?.formTwoSubmittedOn),
    },
    promoter,
    previous: (prev?.data?.pervlist ?? []).map((o: J) => ({
      name: String(o.projectName ?? "—"),
      status: str(o.projectCurrentStatus),
      address: str(o.projectAddress),
      projectId: count(o.projectRegId),
      description: note(o.projectDescription),
      landType: note(o.typeOfLand, 200),
      district: str(o.distName),
      expectedCompletion: iso(o.expectedCompletionDate),
      monthsDelayed: count(o.noOfMonthDelayed),
      casesPending: yesNo(o.isCasesPending),
      caseDetails: note(o.caseDetails, 1000),
      paymentPending: yesNo(o.isPaymentPending),
      completionCertUid: str(o.projectCompletionCertUId),
    })),
    blocks,
    amenities,
    trend: ((trend?.data ?? []) as J[])
      .filter((t) => Number.isFinite(Number(t.project_progress)))
      .map((t, i) => ({ label: String(t.qtr_name), sortOrder: i, progressPct: Number(t.project_progress) })),
    quarters,
    annual,
    certificates,
    docs: docList,
    permissions,
    professionals: [
      ...(d.acrchlist ?? []).map((o: J) => prof("architect", o, "localAuthorityLicenceNo", "address")),
      ...(d.englist ?? []).map((o: J) => prof("engineer", o, "licenceNO", "addressLine")),
      ...(d.contr ?? []).map((o: J) => prof("contractor", o, "licenceNO", "address")),
      ...(d.agentlist ?? []).map((o: J) => prof("agent", o, "regNo", "address")),
    ],
    units,
    photos,
    inventory: inv,
  };
}
