import z from "zod";

import type { DetailData } from "./detail-fetch";

/**
 * Validates project detail submitted by a browser. The server cannot reach GujRERA to compare, so this
 * only guarantees shape and limits. File ids are restricted because they are built into download URLs.
 */
const text = (max = 2000) => z.string().max(max);
const opt = (max = 2000) => text(max).nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const uid = z.string().regex(/^[A-Za-z0-9_=+-]{1,300}$/);
const optUid = uid.nullable();
const int = z.number().int().min(-2147483648).max(2147483647);
const money = z.number().min(-99999999999999).max(99999999999999);
const area = z.number().min(-9999999999).max(9999999999);
const pct = z.number().min(-9999).max(9999);

export const detailDataSchema = z.object({
  project: z.object({
    promoterName: opt(),
    status: opt(),
    approvingAuthority: opt(),
    approvedOn: date,
    startDate: date,
    endDate: date,
    extendedEndDate: date,
    affordableHousing: z.boolean().nullable(),
    blockCount: int.nullable(),
    landAreaM2: area.nullable(),
    openAreaM2: area.nullable(),
    coveredAreaM2: area.nullable(),
    totalCarpetAreaM2: area.nullable(),
    coveredParking: int.nullable(),
    landCost: money.nullable(),
    estimatedCost: money.nullable(),
    totalCost: money.nullable(),
    certificateUid: optUid,
    formOneId: int.nullable(),
    formTwoId: int.nullable(),
    formThreeId: int.nullable(),
    progressOverallPct: pct.nullable(),
    progressArchitectPct: pct.nullable(),
    progressEngineerPct: pct.nullable(),
    timeElapsedPct: pct.nullable(),
    progressLabel: opt(),
    commonAmenitiesPct: pct.nullable(),
    costEstimatedForm2: money.nullable(),
    costIncurredForm2: money.nullable(),
    costIncurredAsOf: date,
    collectionBankName: opt(),
    collectionBankBranch: opt(),
    collectionBankIfsc: opt(),
    collectionAccountHolder: opt(),
    collectionAccountNo: opt(),
    reraAccountDeposited: money.nullable(),
    reraAccountWithdrawn: money.nullable(),
    reraAccountBalance: money.nullable(),
    reraAccountStatementTo: date,
  }),
  promoter: z
    .object({
      id: int,
      name: text(),
      type: opt(),
      address: opt(),
      pinCode: opt(),
      incorporatedOn: date,
      registeredOn: date,
      status: opt(),
      partners: z.array(z.object({ name: text(), isSignatory: z.boolean() })).max(500),
    })
    .nullable(),
  previous: z.array(z.object({ name: text(), status: opt(), address: opt() })).max(500),
  blocks: z
    .array(
      z.object({
        name: text(),
        startDate: date,
        endDate: date,
        progressPct: pct.nullable(),
        stages: z
          .array(z.object({ stage: text(), sortOrder: int, donePct: pct, plannedStart: date, plannedEnd: date }))
          .max(50),
      }),
    )
    .max(1000),
  amenities: z.array(z.object({ amenity: text(), donePct: pct })).max(100),
  trend: z.array(z.object({ label: text(), sortOrder: int, progressPct: pct })).max(500),
  quarters: z
    .array(
      z.object({
        quarter: text(),
        sortOrder: int,
        period: opt(),
        dueOn: date,
        submittedOn: date,
        rawStatus: opt(),
      }),
    )
    .max(500),
  annual: z.array(z.object({ financialYear: text(), status: opt(), submittedOn: date, pdfUid: optUid })).max(100),
  certificates: z
    .array(
      z.object({
        type: text(),
        sortOrder: int,
        submittedOn: date,
        architectUid: optUid,
        engineerUid: optUid,
        caUid: optUid,
        form8Uid: optUid,
      }),
    )
    .max(500),
  docs: z.array(z.object({ kind: text(), fileUid: uid })).max(200),
  permissions: z.array(z.object({ blockName: opt(), issuedOn: date, certNo: opt(), fileUid: optUid })).max(1000),
  professionals: z
    .array(z.object({ role: text(), name: text(), licenceNo: opt(), yearsExperience: opt(), address: opt() }))
    .max(500),
  units: z
    .array(
      z.object({
        block: text(),
        flat: text(),
        usage: opt(),
        carpetM2: area.nullable(),
        extraM2: area.nullable(),
        booked: z.boolean(),
        agreementDate: date,
      }),
    )
    .max(20000),
  photos: z.array(uid).max(500),
  inventory: z
    .object({
      total: int,
      booked: int,
      unbooked: int,
      asOf: date,
      blocks: z.array(z.object({ name: text(), booked: int, unbooked: int })).max(1000),
    })
    .nullable(),
}) satisfies z.ZodType<DetailData>;
