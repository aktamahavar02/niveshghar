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

export type FinanceInput = {
  /** Everything paid to the builder, cash part included. */
  price: number;
  /** The part in the agreement; the home loan is capped against this. */
  agreement: number;
  /** Stamp duty, registration and GST. */
  charges: number;
  /** Loan processing fee as a share of the amount borrowed, such as 0.01. */
  feeRate: number;
} & (
  /** The buyer sets the down payment (towards the agreement value) and pays any cash part on top. */
  | { mode: "down"; downAmount: number }
  /** The buyer says how much cash they have in all; the rest is borrowed. */
  | { mode: "cash"; ownCash: number }
);

export type FinancePlan = {
  /** Bank home loan, at most the RBI share of the agreement value. */
  homeLoan: number;
  /** Anything borrowed beyond that: a top-up or personal loan. */
  otherLoan: number;
  fee: number;
  /** Cash the buyer puts in: charges, fee, and the rest towards the price. */
  ownCash: number;
  /** Own cash left after charges and fee, paid towards the price. Negative when the cash cannot cover them. */
  towardsPrice: number;
};

/**
 * Where the money comes from. Charges and the processing fee are always paid from the buyer's cash (banks do not
 * lend for them); the home loan covers what it can of the agreement value; anything still missing is another loan.
 * In "cash" mode the amount to borrow is solved so the buyer's cash exactly covers charges, the fee on that loan,
 * and the rest of the price: borrowed = (price + charges − cash) / (1 − fee rate).
 */
export function financePlan(i: FinanceInput): FinancePlan {
  const cap = i.agreement * maxLoanShare(i.agreement);
  const borrowed =
    i.mode === "down"
      ? Math.max(0, i.agreement - Math.min(i.downAmount, i.agreement))
      : Math.max(0, (i.price + i.charges - i.ownCash) / (1 - i.feeRate));
  const homeLoan = Math.min(borrowed, cap);
  const fee = borrowed * i.feeRate;
  const towardsPrice = i.price - borrowed;
  return {
    homeLoan,
    otherLoan: borrowed - homeLoan,
    fee,
    ownCash: i.mode === "down" ? towardsPrice + i.charges + fee : i.ownCash,
    towardsPrice,
  };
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

export type LoanYear = { year: number; emi: number; principal: number; interest: number; balance: number };

/**
 * A loan's year-by-year repayment: the monthly EMI that year (0 once repaid), how much of that year's payments went
 * to principal and to interest, and the balance left at the end of the year.
 */
export function yearlySchedule(principal: number, annualRatePct: number, years: number): LoanYear[] {
  const months = Math.round(years * 12);
  if (principal <= 0 || months <= 0) return [];
  const monthly = emi(principal, annualRatePct, years);
  const r = annualRatePct / 1200;
  let balance = principal;
  const out: LoanYear[] = [];
  for (let y = 1; y <= Math.ceil(months / 12); y++) {
    let paidPrincipal = 0;
    let paidInterest = 0;
    for (let m = 0; m < 12 && (y - 1) * 12 + m < months; m++) {
      const interest = balance * r;
      // The last instalment clears whatever rounding left behind.
      const towardsPrincipal = Math.min(balance, monthly - interest);
      paidInterest += interest;
      paidPrincipal += towardsPrincipal;
      balance -= towardsPrincipal;
    }
    out.push({ year: y, emi: monthly, principal: paidPrincipal, interest: paidInterest, balance: Math.max(0, balance) });
  }
  return out;
}

export type LoanSummary ={ emi: number; months: number; interest: number; repaid: number };

export function loanSummary(principal: number, annualRatePct: number, years: number): LoanSummary {
  const months = Math.round(years * 12);
  const monthly = emi(principal, annualRatePct, years);
  const repaid = monthly * months;
  return { emi: monthly, months, interest: Math.max(0, repaid - principal), repaid };
}
