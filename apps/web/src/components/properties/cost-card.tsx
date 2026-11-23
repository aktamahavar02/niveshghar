"use client";
import {
  buyingCost,
  financePlan,
  GUJARAT_RATES,
  type LoanYear,
  loanSummary,
  maxLoanShare,
  splitDeal,
  yearlySchedule,
} from "@niveshghar/api/rera/cost";
import { inrCompact } from "@niveshghar/api/rera/format";
import type { ProjectBasic } from "@niveshghar/api/rera/types";
import { Alert, AlertDescription, AlertTitle } from "@niveshghar/ui/components/alert";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@niveshghar/ui/components/input-group";
import { InfoTip } from "@niveshghar/ui/components/info-tip";
import { Label } from "@niveshghar/ui/components/label";
import { Separator } from "@niveshghar/ui/components/separator";
import { Slider } from "@niveshghar/ui/components/slider";
import { cn } from "@niveshghar/ui/lib/utils";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  InfoIcon,
  LandmarkIcon,
  RotateCcwIcon,
  TriangleAlertIcon,
  WalletIcon,
} from "lucide-react";
import { useId, useState } from "react";

const LAKH = 1e5;
/** Where the calculator starts; the Summary tab's preview uses the same numbers. */
const DEFAULTS = { downPct: 20, rate: 8.5, years: 20 } as const;
/** A top-up or personal loan costs more and runs shorter than a home loan. */
const OTHER_DEFAULTS = { rate: 11, years: 7 } as const;
/** Banks charge about 0.5–1.5% of the loan to process it. */
const FEE_DEFAULT_PCT = 1;
const OWN_CASH_DEFAULT = 10 * LAKH;
/** Cash outside the agreement is commonly 20–50% where it happens; the slider goes a little past that. */
const MAX_CASH_PCT = 60;
/** Used when GujRERA lists no price, so the calculator still works. */
const FALLBACK_PRICE = 50 * LAKH;

/** Validated as a categorical set in light and dark (CVD and lightness checks). */
const PARTS = [
  { key: "price", label: "Amount paid to the builder", swatch: "bg-[#2563eb] dark:bg-[#3b82f6]" },
  { key: "interest", label: "Loan interest", swatch: "bg-[#ea580c]" },
  { key: "charges", label: "Stamp duty, registration, GST and fees", swatch: "bg-[#0d9488]" },
] as const;

const pct = (n: number) => `${+(n * 100).toFixed(2)}%`;
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, step: number) => Math.round(n / step) * step;

/**
 * A typed value beside a slider. Typing applies as soon as the number is in range; leaving the box snaps an
 * out-of-range number to the nearest limit.
 */
function NumberBox({
  id,
  value,
  onChange,
  min,
  max,
  decimals,
  prefix,
  suffix,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  decimals: number;
  prefix?: string;
  suffix?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(+value.toFixed(decimals));
  return (
    <InputGroup className="w-32 shrink-0">
      {prefix && (
        <InputGroupAddon>
          <InputGroupText>{prefix}</InputGroupText>
        </InputGroupAddon>
      )}
      <InputGroupInput
        id={id}
        inputMode="decimal"
        autoComplete="off"
        className="text-right font-medium tabular-nums"
        value={shown}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = Number(draft);
          if (draft != null && draft !== "" && Number.isFinite(n)) onChange(clamp(n, min, max));
          setDraft(null);
        }}
      />
      {suffix && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/** One input: label and typed value on a row, the slider under them. */
function Control({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
  decimals,
  prefix,
  suffix,
  typeMin = min,
  typeMax = max,
  warn,
  labelAction,
  info,
}: {
  label: string;
  /** What the input means, behind a "?" beside the label. */
  info?: React.ReactNode;
  hint?: string;
  /** Show the hint as a caution. */
  warn?: boolean;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step: number;
  decimals: number;
  prefix?: string;
  suffix?: string;
  /** Limits for the typed value when they are wider than the slider's. */
  typeMin?: number;
  typeMax?: number;
  /** Beside the label, such as a switch between % and ₹. */
  labelAction?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <Label htmlFor={id}>{label}</Label>
              {info && <InfoTip label={label}>{info}</InfoTip>}
            </span>
            {labelAction}
          </div>
          {hint && (
            <p className={cn("text-xs", warn ? "flex gap-1 text-destructive" : "text-muted-foreground")}>
              {warn && <TriangleAlertIcon aria-hidden className="mt-px size-3 shrink-0" />}
              {hint}
            </p>
          )}
        </div>
        <NumberBox
          id={id}
          value={value}
          onChange={onChange}
          min={typeMin}
          max={typeMax}
          decimals={decimals}
          prefix={prefix}
          suffix={suffix}
        />
      </div>
      <Slider
        className="max-md:py-2"
        thumbLabel={label}
        min={min}
        max={max}
        step={step}
        value={[clamp(value, min, max)]}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      />
    </div>
  );
}

type DownMode = "pct" | "amount";
/** Plan from a chosen down payment, or from the cash the buyer has in all. */
type PlanMode = "down" | "cash";

/** A small two-or-more-way switch, such as % or ₹ for the down payment. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  wide,
}: {
  label: string;
  value: T;
  options: readonly { value: T; text: string; label?: string }[];
  onChange: (v: T) => void;
  /** Full-width with text labels, rather than a compact symbol switch. */
  wide?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex border", wide && "w-full")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-label={o.label}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
            wide
              ? "h-8 flex-1 px-2 max-md:h-10"
              // The compact switch sits in a label row; on phones its tap area reaches 40px tall without moving the row.
              : "relative h-5 min-w-6 px-1.5 max-md:h-8 max-md:min-w-10 max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-1",
            value === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}

const DOWN_UNITS = [
  { value: "pct", text: "%", label: "Percentage" },
  { value: "amount", text: "₹", label: "Amount in rupees" },
] as const;
const PLAN_MODES = [
  { value: "down", text: "I know my down payment" },
  { value: "cash", text: "I know the cash I have" },
] as const;

/** A titled group of inputs, headed like "Cash needed before possession" on the results side. */
function InputGroupSection({ title, tight, children }: { title: string; tight?: boolean; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-xs font-medium text-muted-foreground">
        {title}
      </h3>
      <div className={cn("flex flex-col", tight ? "gap-3" : "gap-6")}>{children}</div>
    </section>
  );
}

function Headline({
  label,
  value,
  note,
  warn,
  info,
}: {
  label: string;
  value: string;
  note: string;
  warn?: boolean;
  info?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="flex items-center gap-1 text-xs text-muted-foreground">
        {label}
        {info && <InfoTip label={label}>{info}</InfoTip>}
      </dt>
      <dd className="text-2xl font-semibold tabular-nums sm:text-3xl">{value}</dd>
      <dd className={cn("text-xs", warn ? "flex gap-1 text-destructive" : "text-muted-foreground")}>
        {warn && <TriangleAlertIcon aria-hidden className="mt-px size-3 shrink-0" />}
        {note}
      </dd>
    </div>
  );
}

function Line({
  label,
  value,
  strong,
  info,
}: {
  label: string;
  value: string;
  strong?: boolean;
  info?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn("flex items-center gap-1 text-muted-foreground", strong && "font-medium text-foreground")}>
        {label}
        {info && <InfoTip label={label}>{info}</InfoTip>}
      </dt>
      <dd className={cn("tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

const PRINCIPAL_SWATCH = "bg-[#2563eb] dark:bg-[#3b82f6]";
const INTEREST_SWATCH = "bg-[#ea580c]";

/**
 * Year-by-year repayment of the home loan and any other loan together, folded away by default. The EMI only
 * changes when a loan is repaid, so it heads each stretch of years once instead of repeating on every row. Each
 * row shows that year's split of principal and interest as a bar, in the colours of the cost split above.
 */
function YearlyTable({ home, other }: { home: LoanYear[]; other: LoanYear[] }) {
  const rows = Array.from({ length: Math.max(home.length, other.length) }, (_, i) => {
    const h = home[i];
    const o = other[i];
    const principal = (h?.principal ?? 0) + (o?.principal ?? 0);
    const interest = (h?.interest ?? 0) + (o?.interest ?? 0);
    return {
      year: i + 1,
      homeEmi: h?.emi ?? 0,
      otherEmi: o?.emi ?? 0,
      principal,
      interest,
      paid: principal + interest,
      balance: (h?.balance ?? 0) + (o?.balance ?? 0),
    };
  });
  const borrowed = rows[0] ? rows[0].balance + rows[0].principal : 0;

  // Stretches of years with the same monthly payment.
  const phases: { from: number; to: number; home: number; other: number }[] = [];
  for (const r of rows) {
    const last = phases.at(-1);
    if (last && last.home === r.homeEmi && last.other === r.otherEmi) last.to = r.year;
    else phases.push({ from: r.year, to: r.year, home: r.homeEmi, other: r.otherEmi });
  }
  const crossover = rows.find((r) => r.principal > r.interest)?.year;
  const halfway = rows.find((r) => r.balance <= borrowed / 2)?.year;
  const years = (p: { from: number; to: number }) => (p.from === p.to ? `Year ${p.from}` : `Years ${p.from}–${p.to}`);

  return (
    <details className="group md:col-span-2">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        Year-by-year EMIs
        <span className="font-normal text-muted-foreground">· {rows.length} years</span>
      </summary>

      <div className="mt-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 max-md:hidden">
            <span aria-hidden className={cn("size-2.5 rounded-sm", PRINCIPAL_SWATCH)} />
            Principal
          </span>
          <span className="flex items-center gap-1.5 max-md:hidden">
            <span aria-hidden className={cn("size-2.5 rounded-sm", INTEREST_SWATCH)} />
            Interest
          </span>
          {crossover && (
            <span className="flex items-center gap-1">
              Principal overtakes interest in <span className="font-medium text-foreground">year {crossover}</span>
              <InfoTip label="principal and interest">
                Early EMIs go mostly to interest, because interest is charged on the balance still owed. Paying extra
                in the first years (a prepayment) cuts the balance soonest, so it saves the most interest.
              </InfoTip>
            </span>
          )}
          {halfway && (
            <span>
              Half the loan repaid by <span className="font-medium text-foreground">year {halfway}</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">
              For each year: principal and interest paid, and the balance left at the end of the year
            </caption>
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="w-12 py-2 pr-2 text-left font-normal">
                  Year
                </th>
                <th scope="col" className="w-[40%] px-2 py-2 text-left font-normal max-md:hidden">
                  Paid this year
                </th>
                <th scope="col" className="px-2 py-2 text-right font-normal">
                  Principal
                </th>
                <th scope="col" className="px-2 py-2 text-right font-normal">
                  Interest
                </th>
                <th scope="col" className="py-2 pl-2 text-right font-normal">
                  Balance left
                </th>
              </tr>
            </thead>
            {phases.map((ph) => (
              <tbody key={ph.from}>
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={5}
                    className={cn("pb-1.5 text-left font-normal", ph.from === 1 ? "pt-2" : "pt-5")}
                  >
                    <span className="text-xs text-muted-foreground">{years(ph)} · </span>
                    <span className="font-medium tabular-nums">{rupees(ph.home + ph.other)} a month</span>
                    {ph.home > 0 && ph.other > 0 && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {" "}
                        ({rupees(ph.home)} home + {rupees(ph.other)} other)
                      </span>
                    )}
                    {ph.from > 1 && (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        · {ph.other === 0 ? "other loan repaid" : "home loan repaid"}
                      </span>
                    )}
                  </th>
                </tr>
                {rows.slice(ph.from - 1, ph.to).map((r) => (
                  <tr key={r.year} className="border-t">
                    <td className="py-1.5 pr-2 text-muted-foreground tabular-nums">{r.year}</td>
                    <td className="px-2 py-1.5 max-md:hidden">
                      <div
                        className="flex h-2 w-full gap-0.5"
                        title={`${inrCompact(r.principal)} principal, ${inrCompact(r.interest)} interest`}
                      >
                        <div
                          className={cn("h-full rounded-l-sm", PRINCIPAL_SWATCH)}
                          style={{ width: `${(r.principal / r.paid) * 100}%` }}
                        />
                        <div
                          className={cn("h-full rounded-r-sm", INTEREST_SWATCH)}
                          style={{ width: `${(r.interest / r.paid) * 100}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{inrCompact(r.principal)}</td>
                    <td className="px-2 py-1.5 text-right text-muted-foreground tabular-nums">{inrCompact(r.interest)}</td>
                    <td className="py-1.5 pl-2 text-right font-medium tabular-nums">
                      {r.balance >= 1 ? inrCompact(r.balance) : "Repaid"}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
    </details>
  );
}

function listedPrices(basic: ProjectBasic) {
  const listed = basic.project.costRange.filter((c): c is number => c != null && c > 0);
  const lo = listed.length ? Math.min(...listed) : null;
  const hi = listed.length ? Math.max(...listed) : null;
  return { lo, hi };
}

/**
 * The Summary tab's preview: the EMI and cash needed at the calculator's starting values, at the lowest listed
 * price, with a button to the Cost tab.
 */
/** The down payment both the preview and the calculator start at: 20%, or the bank's minimum when that is more. */
const startDownPct = (price: number) => Math.max(DEFAULTS.downPct, Math.round((1 - maxLoanShare(price)) * 100));

export function CostPreview({ basic, onOpen, className }: { basic: ProjectBasic; onOpen: () => void; className?: string }) {
  const { lo } = listedPrices(basic);
  const commercial = basic.project.projectType === "Commercial";
  const price = lo ?? 0;
  const down = startDownPct(price);
  const cost = buyingCost({ price, commercial, womenOnly: false, ready: (basic.progress?.overall ?? 0) >= 100 });
  const l = loanSummary(price * (1 - down / 100), DEFAULTS.rate, DEFAULTS.years);
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Cost and EMI</CardTitle>
        <CardDescription>
          {lo == null
            ? "GujRERA lists no price for this project. Enter the amount you were quoted to see the EMI and charges."
            : `At ${inrCompact(lo)}, ${down}% down, ${DEFAULTS.rate}% for ${DEFAULTS.years} years`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end justify-between gap-4">
        {lo != null && (
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">Monthly EMI</dt>
              <dd className="text-xl font-semibold tabular-nums">{rupees(l.emi)}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">Cash needed upfront</dt>
              <dd className="text-xl font-semibold tabular-nums">
                {inrCompact((price * down) / 100 + cost.charges + (price * (1 - down / 100) * FEE_DEFAULT_PCT) / 100)}
              </dd>
            </div>
          </dl>
        )}
        <Button variant="outline" size="sm" className="max-md:h-10 max-md:w-full" onClick={onOpen}>
          Open cost calculator
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * What the home really costs: the amount paid to the builder, Gujarat stamp duty, registration and GST, the loan
 * processing fee, and the EMI. Laid out like a loan calculator: inputs with sliders on the left, the answer and its
 * split on the right. The buyer plans either from a down payment or from the cash they have in all; when that leaves
 * more to borrow than a bank will lend on the agreement value, the rest shows as a separate, costlier loan.
 */
export default function CostCard({
  basic,
  start,
  className,
}: {
  /** The project being priced. Without it the card is the standalone calculator, starting from `start`. */
  basic?: ProjectBasic;
  start?: { price: number; cashPct: number };
  className?: string;
}) {
  const { lo, hi } = basic ? listedPrices(basic) : { lo: null, hi: null };
  const ranged = lo != null && hi != null && hi > lo;
  // GujRERA prices are agreement values. A quote that adds a cash part can be well above them (₹40 L on a
  // ₹20 L flat when half is asked in cash), so the slider reaches 3× the top listed price, not just the range.
  const priceMin = lo != null ? Math.max(LAKH, Math.floor(lo / 2 / LAKH) * LAKH) : 5 * LAKH;
  const priceMax = hi != null ? Math.ceil((hi * 3) / LAKH) * LAKH : 5_00 * LAKH;

  const startPrice = lo ?? start?.price ?? FALLBACK_PRICE;
  const initial = {
    price: startPrice,
    cashPct: start?.cashPct ?? 0,
    planMode: "down" as PlanMode,
    ownCash: OWN_CASH_DEFAULT,
    // The same start as the Summary preview, so "Open cost calculator" shows the EMI the preview did.
    downPct: startDownPct(startPrice),
    downMode: "pct" as DownMode,
    downFixed: 0,
    feePct: FEE_DEFAULT_PCT as number,
    rate: DEFAULTS.rate as number,
    years: DEFAULTS.years as number,
    otherRate: OTHER_DEFAULTS.rate as number,
    otherYears: OTHER_DEFAULTS.years as number,
    womenOnly: false,
    ready: (basic?.progress?.overall ?? 0) >= 100,
    commercialPick: false,
  };
  const [price, setPrice] = useState(initial.price);
  const [cashPct, setCashPct] = useState(initial.cashPct);
  const [planMode, setPlanMode] = useState(initial.planMode);
  const [ownCash, setOwnCash] = useState(initial.ownCash);
  const [downPct, setDownPct] = useState(initial.downPct);
  const [downMode, setDownMode] = useState(initial.downMode);
  // Rupees, used when the down payment is entered as an amount; it stays put when the price changes.
  const [downFixed, setDownFixed] = useState(initial.downFixed);
  const [feePct, setFeePct] = useState(initial.feePct);
  const [rate, setRate] = useState(initial.rate);
  const [years, setYears] = useState(initial.years);
  const [otherRate, setOtherRate] = useState(initial.otherRate);
  const [otherYears, setOtherYears] = useState(initial.otherYears);
  const [womenOnly, setWomenOnly] = useState(initial.womenOnly);
  const [ready, setReady] = useState(initial.ready);
  // A project's type is known; on the standalone calculator the buyer says.
  const [commercialPick, setCommercialPick] = useState(initial.commercialPick);
  const current = {
    price,
    cashPct,
    planMode,
    ownCash,
    downPct,
    downMode,
    downFixed,
    feePct,
    rate,
    years,
    otherRate,
    otherYears,
    womenOnly,
    ready,
    commercialPick,
  };
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).some((k) => initial[k] !== current[k]);
  const reset = () => {
    setPrice(initial.price);
    setCashPct(initial.cashPct);
    setPlanMode(initial.planMode);
    setOwnCash(initial.ownCash);
    setDownPct(initial.downPct);
    setDownMode(initial.downMode);
    setDownFixed(initial.downFixed);
    setFeePct(initial.feePct);
    setRate(initial.rate);
    setYears(initial.years);
    setOtherRate(initial.otherRate);
    setOtherYears(initial.otherYears);
    setWomenOnly(initial.womenOnly);
    setReady(initial.ready);
    setCommercialPick(initial.commercialPick);
  };

  const commercial = basic ? basic.project.projectType === "Commercial" : commercialPick;
  // Taxes and the home loan go by the agreement value.
  const { agreement, cash } = splitDeal(price, cashPct / 100);
  const cost = buyingCost({ price: agreement, commercial, womenOnly, ready });
  const bankShare = maxLoanShare(agreement);
  const minDown = Math.round((1 - bankShare) * 100);
  const downAmount = downMode === "pct" ? (agreement * downPct) / 100 : Math.min(downFixed, agreement);
  const down = downMode === "pct" ? downPct : agreement > 0 ? (downAmount / agreement) * 100 : 0;
  const downLabel = `${+down.toFixed(1)}%`;
  // Switching keeps the same down payment, shown the other way.
  const switchDownMode = (next: DownMode) => {
    if (next === downMode) return;
    if (next === "amount") setDownFixed(round(downAmount, 1000));
    else setDownPct(Math.round(down));
    setDownMode(next);
  };

  const plan = financePlan({
    price,
    agreement,
    charges: cost.charges,
    feeRate: feePct / 100,
    ...(planMode === "down" ? { mode: "down" as const, downAmount } : { mode: "cash" as const, ownCash }),
  });
  const home = loanSummary(plan.homeLoan, rate, years);
  const other = loanSummary(plan.otherLoan, otherRate, otherYears);
  const hasOther = plan.otherLoan >= 1;
  const borrowed = plan.homeLoan + plan.otherLoan;
  const emiTotal = home.emi + other.emi;
  const fees = cost.charges + plan.fee;
  const cashShort = planMode === "cash" && plan.towardsPrice < 0;
  const spare = planMode === "cash" ? Math.max(0, ownCash - price - fees) : 0;
  const total = price + fees + home.interest + other.interest;
  const parts = { price, interest: home.interest + other.interest, charges: fees };
  const stampRate = commercial ? GUJARAT_RATES.stampDuty.commercial : GUJARAT_RATES.stampDuty.residential;

  const otherLoanHint = hasOther
    ? `Banks lend at most ${Math.round(bankShare * 100)}% of the agreement value (${rupees(agreement * bankShare)}). The other ${rupees(plan.otherLoan)} is a top-up or personal loan, below.`
    : null;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Cost and EMI</CardTitle>
        <CardAction>
          <Button variant="outline" size="sm" className="max-md:h-10" disabled={!changed} onClick={reset}>
            <RotateCcwIcon data-icon="inline-start" />
            Reset
          </Button>
        </CardAction>
        <CardDescription>
          {!basic
            ? "Enter the total a builder quoted you. Stamp duty, registration and GST use Gujarat's rates."
            : lo == null
              ? "GujRERA lists no price for this project. Enter the amount you were quoted."
              : "Enter the total the builder quoted, including any part asked in cash, then set the cash share."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-10">
          <InputGroupSection title="The deal">
            <Control
              label="Total amount quoted"
              info="Everything the builder asked for: the agreement value plus any part in cash. GujRERA shows only the agreement value the builder filed."
              hint={
                lo == null
                  ? "Everything paid to the builder"
                  : `Cash included · GujRERA lists ${ranged ? `${inrCompact(lo)} – ${inrCompact(hi)}` : inrCompact(lo)} on paper`
              }
              value={price / LAKH}
              onChange={(n) => setPrice(round(n * LAKH, 1000))}
              min={priceMin / LAKH}
              max={priceMax / LAKH}
              typeMin={1}
              typeMax={100_00}
              step={Math.max(0.1, round((priceMax - priceMin) / LAKH / 200, 0.1))}
              decimals={2}
              prefix="₹"
              suffix="lakh"
            />
            <Control
              label="Part asked in cash"
              info="The share paid outside the agreement (on-money). It is not in the sale deed, so stamp duty is not charged on it, but no bank lends for it and the law does not protect it."
              hint={
                cash > 0
                  ? `${rupees(cash)} in cash, not in the agreement`
                  : "Outside the agreement, if the builder asks for it"
              }
              value={cashPct}
              onChange={(n) => setCashPct(Math.round(n))}
              min={0}
              max={MAX_CASH_PCT}
              step={1}
              decimals={0}
              suffix="%"
            />
          </InputGroupSection>
          <InputGroupSection title="Your loan">
            <Segmented label="Plan from" value={planMode} options={PLAN_MODES} onChange={setPlanMode} wide />
            {planMode === "down" ? (
              <Control
                label="Down payment"
                info="Your own money towards the agreement value. Banks lend at most 90% of it up to ₹30 lakh, 80% up to ₹75 lakh and 75% above, so you pay at least the rest. Switch between % and ₹ beside the label."
                hint={
                  otherLoanHint ??
                  (downMode === "pct"
                    ? `${rupees(downAmount)} of the agreement value · banks lend at most ${100 - minDown}% here`
                    : `${downLabel} of the agreement value · banks lend at most ${100 - minDown}% here`)
                }
                warn={hasOther}
                labelAction={
                  <Segmented label="Enter down payment as" value={downMode} options={DOWN_UNITS} onChange={switchDownMode} />
                }
                {...(downMode === "pct"
                  ? {
                      value: downPct,
                      onChange: (n: number) => setDownPct(Math.round(n)),
                      min: 0,
                      max: 100,
                      step: 1,
                      decimals: 0,
                      suffix: "%",
                    }
                  : {
                      value: downAmount / LAKH,
                      onChange: (n: number) => setDownFixed(round(n * LAKH, 1000)),
                      min: 0,
                      max: Math.max(1, agreement / LAKH),
                      step: Math.max(0.1, round(agreement / LAKH / 200, 0.1)),
                      decimals: 2,
                      prefix: "₹",
                      suffix: "lakh",
                    })}
              />
            ) : (
              <Control
                label="Cash you have"
                info="All the money you can put in. It pays stamp duty, registration, GST and the processing fee first, then goes towards the price; the calculator borrows whatever is left."
                hint={
                  cashShort
                    ? `Not enough for stamp duty, registration, GST and fees (${rupees(fees)}). Banks do not lend for these.`
                    : (otherLoanHint ??
                      `Pays ${rupees(fees)} in charges and fees, and ${rupees(plan.towardsPrice)} towards the price`)
                }
                warn={cashShort || hasOther}
                value={ownCash / LAKH}
                onChange={(n) => setOwnCash(round(n * LAKH, 1000))}
                min={0}
                max={Math.max(1, Math.ceil((price + fees) / LAKH))}
                typeMax={100_00}
                step={Math.max(0.1, round((price + fees) / LAKH / 200, 0.1))}
                decimals={2}
                prefix="₹"
                suffix="lakh"
              />
            )}
            <Control
              label="Interest rate"
              info="Your bank's home-loan rate. Most are floating: when the rate changes, banks usually change the tenure first and the EMI only if you ask."
              value={rate}
              onChange={(n) => setRate(round(n, 0.05))}
              min={6}
              max={15}
              step={0.05}
              decimals={2}
              suffix="% a year"
            />
            <Control
              label="Loan tenure"
              info="How long you repay. A longer tenure lowers the EMI but adds more interest in total; the bar above shows how much."
              value={years}
              onChange={(n) => setYears(Math.round(n))}
              min={1}
              max={30}
              step={1}
              decimals={0}
              suffix="years"
            />
            <Control
              label="Processing fee"
              info="A one-time charge for sanctioning the loan, usually 0.5–1.5% of it. Banks deduct it or ask for it upfront, so it comes from your cash."
              hint={borrowed > 0 ? `${rupees(plan.fee)} on ${rupees(borrowed)} borrowed, paid from your cash` : "Charged on the amount borrowed"}
              value={feePct}
              onChange={(n) => setFeePct(round(n, 0.05))}
              min={0}
              max={3}
              step={0.05}
              decimals={2}
              suffix="%"
            />
          </InputGroupSection>
          {hasOther && (
            <InputGroupSection title="Other loan (top-up or personal)">
              <Control
                label="Interest rate"
                info="A top-up or personal loan costs more than a home loan, and personal-loan interest gets no home-loan tax benefit."
                hint="Usually 1–4% above a home loan"
                value={otherRate}
                onChange={(n) => setOtherRate(round(n, 0.05))}
                min={8}
                max={20}
                step={0.05}
                decimals={2}
                suffix="% a year"
              />
              <Control
                label="Loan tenure"
                hint="Personal loans run up to about 7 years"
                value={otherYears}
                onChange={(n) => setOtherYears(Math.round(n))}
                min={1}
                max={20}
                step={1}
                decimals={0}
                suffix="years"
              />
            </InputGroupSection>
          )}
          <InputGroupSection title="Charges" tight>
            <Label className="flex min-h-8 cursor-pointer items-start gap-2 font-normal">
              <Checkbox className="mt-0.5" checked={womenOnly} onCheckedChange={setWomenOnly} />
              <span className="flex flex-col gap-0.5">
                Every buyer on the deed is a woman
                <span className="text-xs text-muted-foreground">No registration fee</span>
              </span>
            </Label>
            <Label className="flex min-h-8 cursor-pointer items-start gap-2 font-normal">
              <Checkbox className="mt-0.5" checked={ready} onCheckedChange={setReady} />
              <span className="flex flex-col gap-0.5">
                Ready to move, occupancy certificate received
                <span className="text-xs text-muted-foreground">No GST</span>
              </span>
            </Label>
            {!basic && (
              <Label className="flex min-h-8 cursor-pointer items-start gap-2 font-normal">
                <Checkbox className="mt-0.5" checked={commercialPick} onCheckedChange={setCommercialPick} />
                <span className="flex flex-col gap-0.5">
                  Shop or office, not a home
                  <span className="text-xs text-muted-foreground">5% stamp duty and 12% GST</span>
                </span>
              </Label>
            )}
          </InputGroupSection>
        </div>

        <div className="flex flex-col gap-5">
          {/* The two numbers everything else hangs on: what goes out monthly, and the whole price, with the value
              on paper under it when part is asked in cash. */}
          <dl className="grid grid-cols-2 gap-4" aria-live="polite">
            <Headline
              label="Monthly EMI"
              info="Equated monthly instalment: the same amount every month. It covers interest first, and more of it goes to the loan itself as the years pass; open Year-by-year EMIs below to see the split."
              value={borrowed > 0 ? rupees(emiTotal) : "No loan"}
              note={
                borrowed <= 0
                  ? "Paying the full price upfront"
                  : hasOther
                    ? `${rupees(home.emi)} home loan + ${rupees(other.emi)} other loan`
                    : `${home.months} months on a ${inrCompact(plan.homeLoan)} loan`
              }
            />
            <Headline
              label="Total value"
              info="Everything you pay the builder. The agreement value is the part written in the sale deed; stamp duty, registration, GST and the home loan all go by it."
              value={rupees(price)}
              note={cash > 0 ? `Agreement value ${rupees(agreement)} · ${cashPct}% less` : "All of it in the agreement"}
              warn={cash > 0}
            />
          </dl>

          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">
              Total you pay <span className="font-medium text-foreground tabular-nums">{inrCompact(total)}</span>
            </p>
            <div className="flex h-3 w-full gap-0.5" role="img" aria-label="Split of the total cost, listed below">
              {PARTS.map((part) =>
                parts[part.key] > 0 ? (
                  <div
                    key={part.key}
                    title={`${part.label}: ${inrCompact(parts[part.key])}`}
                    className={cn("h-full first:rounded-l-sm last:rounded-r-sm", part.swatch)}
                    style={{ width: `${(parts[part.key] / total) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <ul className="flex flex-col gap-1.5 text-sm">
              {PARTS.map((part) => (
                <li key={part.key} className="flex items-center gap-2">
                  <span aria-hidden className={cn("size-2.5 shrink-0 rounded-sm", part.swatch)} />
                  <span className="flex-1 text-muted-foreground">{part.label}</span>
                  <span className="tabular-nums">{parts[part.key] > 0 ? inrCompact(parts[part.key]) : "₹0"}</span>
                  <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                    {Math.round((parts[part.key] / total) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <Separator />

          <div className="flex flex-col gap-2 text-sm">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <WalletIcon aria-hidden className="size-3.5" />
              {planMode === "down" ? "Cash needed before possession" : "Where your cash goes"}
            </p>
            <dl className="flex flex-col gap-1.5">
              {planMode === "down" ? (
                <>
                  {cash > 0 && <Line label={`Cash part (${cashPct}%)`} value={rupees(cash)} />}
                  <Line label={`Down payment (${downLabel})`} value={rupees(downAmount)} />
                </>
              ) : (
                <Line label="Towards the price" value={rupees(Math.max(0, plan.towardsPrice))} />
              )}
              <Line
                label={`Stamp duty (${pct(stampRate)})`}
                value={rupees(cost.stampDuty)}
                info="Gujarat's tax on the sale deed: 3.5% plus a 40% surcharge on homes. It is charged on the agreement value or the jantri (government rate) value, whichever is higher."
              />
              <Line
                label={womenOnly ? "Registration (waived)" : `Registration (${pct(GUJARAT_RATES.registration)})`}
                value={rupees(cost.registration)}
                info="1% to register the deed at the sub-registrar's office. Waived when every buyer on the deed is a woman."
              />
              <Line
                label={`GST (${pct(cost.gstRate)})`}
                value={rupees(cost.gst)}
                info="5% on a home still being built, 1% on an affordable one (up to ₹45 lakh and 90 m² carpet), none on a ready home with its occupancy certificate."
              />
              <Line label={`Processing fee (${+feePct.toFixed(2)}%)`} value={rupees(plan.fee)} />
              <Line
                label={planMode === "down" ? "Total upfront" : "Your cash"}
                value={rupees(planMode === "down" ? plan.ownCash : ownCash)}
                strong
              />
              {spare > 0 && <Line label="Left over" value={rupees(spare)} />}
            </dl>
          </div>

          {borrowed > 0 && (
            <div className="flex flex-col gap-2 text-sm">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <LandmarkIcon aria-hidden className="size-3.5" />
                Borrowed
              </p>
              <dl className="flex flex-col gap-1.5">
                <Line
                  label={`Home loan · ${+rate.toFixed(2)}%, ${years} yr`}
                  value={`${rupees(plan.homeLoan)} · ${rupees(home.emi)}/mo`}
                />
                {hasOther && (
                  <Line
                    label={`Other loan · ${+otherRate.toFixed(2)}%, ${otherYears} yr`}
                    value={`${rupees(plan.otherLoan)} · ${rupees(other.emi)}/mo`}
                  />
                )}
                <Line label="Total borrowed" value={rupees(borrowed)} strong />
              </dl>
            </div>
          )}
        </div>

        {borrowed > 0 && (
          <YearlyTable
            home={yearlySchedule(plan.homeLoan, rate, years)}
            other={hasOther ? yearlySchedule(plan.otherLoan, otherRate, otherYears) : []}
          />
        )}

        {cash > 0 && (
          <Alert variant="destructive" role="status" className="md:col-span-2">
            <TriangleAlertIcon />
            <AlertTitle>Cash outside the agreement is not legal, and the risk is yours</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                <li>
                  It is not in the sale deed, so RERA or a court cannot get it back if the project stalls or is
                  cancelled.
                </li>
                <li>The home loan covers only the agreement value, never the cash part.</li>
                {hasOther && (
                  <li>
                    A top-up or personal loan taken for another stated purpose, such as furniture or renovation, cannot
                    be used for this payment under the loan’s terms.
                  </li>
                )}
                <li>
                  Income-tax law bars paying ₹20,000 or more in cash towards a property (section 269SS), and you may
                  have to show where the cash came from.
                </li>
                <li>
                  If the jantri value is more than 10% above the agreement value, the difference is taxed as your
                  income (section 56(2)(x)).
                </li>
                <li>When you sell, the lower recorded price means a larger taxable gain.</li>
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <p className="flex gap-1.5 text-xs text-muted-foreground md:col-span-2">
          <InfoIcon aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>
            Estimate. Stamp duty is charged on the agreement value or the jantri value, whichever is higher, so it can
            be more than shown. Banks do not lend for stamp duty, registration, GST or fees, so these come from your
            cash. Not included: parking, maintenance deposit and legal fees. GST at 1% applies only to affordable
            homes, up to ₹45 lakh and 90 m² carpet area. Rates checked November 2026; confirm on{" "}
            <a
              href="https://garvi.gujarat.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              garvi.gujarat.gov.in
            </a>
            .
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
