/**
 * Buying-cost and home-loan maths for a Gujarat property. Pure functions, shared by the web and mobile apps.
 *
 * Rates checked November 2026 against housing.com's Gujarat guide and garvi.gujarat.gov.in:
 * - Stamp duty: 3.5% basic + 40% surcharge (1.4%) = 4.9% on residential, 5% on commercial. It is charged on the
 *   agreement value or the jantri (government) value, whichever is higher, so this is a floor.
 * - Registration fee: 1%, waived when every buyer on the deed is a woman.
 * - GST on an under-construction home: 5%, or 1% for an affordable home (up to ₹45 lakh and 90 m² carpet outside the
 *   six metros); none on a ready home with its occupancy certificate. Commercial: 12%.
 * - Loan cap (RBI): 90% of the price up to ₹30 lakh, 80% up to ₹75 lakh, 75% above.
 */

export const GUJARAT_RATES = {
  stampDuty: { residential: 0.049, commercial: 0.05 },
  registration: 0.01,
  gst: { underConstruction: 0.05, affordable: 0.01, commercial: 0.12, ready: 0 },
  affordableUpTo: 45_00_000,
  checkedOn: "2026-11",
} as const;

export type CostInput = {
  price: number;
  commercial: boolean;
  /** Every buyer on the deed is a woman: no registration fee. */
  womenOnly: boolean;
  /** Occupancy certificate received: no GST. */
  ready: boolean;
};

export type BuyingCost = {
  stampDuty: number;
  registration: number;
  gst: number;
  gstRate: number;
  /** Stamp duty + registration + GST. */
  charges: number;
};

export function buyingCost({ price, commercial, womenOnly, ready }: CostInput): BuyingCost {
  const r = GUJARAT_RATES;
  const stampDuty = price * (commercial ? r.stampDuty.commercial : r.stampDuty.residential);
  const registration = womenOnly ? 0 : price * r.registration;
  const gstRate = ready
    ? r.gst.ready
    : commercial
      ? r.gst.commercial
      : price <= r.affordableUpTo
        ? r.gst.affordable
        : r.gst.underConstruction;
  const gst = price * gstRate;
  return { stampDuty, registration, gst, gstRate, charges: stampDuty + registration + gst };
}

/**
 * Split what the buyer pays the builder into the agreement ("white") value and a part paid in cash outside the
 * agreement. Stamp duty, registration, GST and the bank loan all go by the agreement value; the cash part is paid
 * from the buyer's own money. Paying it is not legal; the calculator shows it only so buyers see the real cash needed.
 */
export function splitDeal(total: number, cashShare: number) {
  const cash = total * Math.min(1, Math.max(0, cashShare));
  return { agreement: total - cash, cash };
}

/** The most a bank may lend against this price, as a share of it (RBI loan-to-value caps). */
export function maxLoanShare(price: number): number {
  if (price <= 30_00_000) return 0.9;
  if (price <= 75_00_000) return 0.8;
  return 0.75;
}

/** Monthly instalment on a reducing-balance loan. */
export function emi(principal: number, annualRatePct: number, years: number): number {
  const n = Math.round(years * 12);
  if (principal <= 0 || n <= 0) return 0;
  const r = annualRatePct / 1200;
  if (r === 0) return principal / n;
  const f = (1 + r) ** n;
  return (principal * r * f) / (f - 1);
}

export type LoanSummary = { emi: number; months: number; interest: number; repaid: number };

export function loanSummary(principal: number, annualRatePct: number, years: number): LoanSummary {
  const months = Math.round(years * 12);
  const monthly = emi(principal, annualRatePct, years);
  const repaid = monthly * months;
  return { emi: monthly, months, interest: Math.max(0, repaid - principal), repaid };
}
