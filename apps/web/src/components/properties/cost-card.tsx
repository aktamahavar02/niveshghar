"use client";
import { buyingCost, GUJARAT_RATES, loanSummary, maxLoanShare, splitDeal } from "@niveshghar/api/rera/cost";
import { inrCompact } from "@niveshghar/api/rera/format";
import type { ProjectBasic } from "@niveshghar/api/rera/types";
import { Alert, AlertDescription, AlertTitle } from "@niveshghar/ui/components/alert";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@niveshghar/ui/components/input-group";
import { Label } from "@niveshghar/ui/components/label";
import { Separator } from "@niveshghar/ui/components/separator";
import { Slider } from "@niveshghar/ui/components/slider";
import { cn } from "@niveshghar/ui/lib/utils";
import { ArrowRightIcon, InfoIcon, RotateCcwIcon, TriangleAlertIcon, WalletIcon } from "lucide-react";
import { useId, useState } from "react";

const LAKH = 1e5;
/** Where the calculator starts; the Summary tab's preview uses the same numbers. */
const DEFAULTS = { downPct: 20, rate: 8.5, years: 20 } as const;
/** Cash outside the agreement is commonly 20–50% where it happens; the slider goes a little past that. */
const MAX_CASH_PCT = 60;
/** Used when GujRERA lists no price, so the calculator still works. */
const FALLBACK_PRICE = 50 * LAKH;

/** Validated as a categorical set in light and dark (CVD and lightness checks). */
const PARTS = [
  { key: "price", label: "Amount paid to the builder", swatch: "bg-[#2563eb] dark:bg-[#3b82f6]" },
  { key: "interest", label: "Loan interest", swatch: "bg-[#ea580c]" },
  { key: "charges", label: "Stamp duty, registration and GST", swatch: "bg-[#0d9488]" },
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
}: {
  label: string;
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
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Label htmlFor={id}>{label}</Label>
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

function Headline({ label, value, note, warn }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums sm:text-3xl">{value}</dd>
      <dd className={cn("text-xs", warn ? "flex gap-1 text-destructive" : "text-muted-foreground")}>
        {warn && <TriangleAlertIcon aria-hidden className="mt-px size-3 shrink-0" />}
        {note}
      </dd>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn("text-muted-foreground", strong && "font-medium text-foreground")}>{label}</dt>
      <dd className={cn("tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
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
export function CostPreview({ basic, onOpen, className }: { basic: ProjectBasic; onOpen: () => void; className?: string }) {
  const { lo } = listedPrices(basic);
  const commercial = basic.project.projectType === "Commercial";
  const price = lo ?? 0;
  const down = Math.max(DEFAULTS.downPct, Math.round((1 - maxLoanShare(price)) * 100));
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
              <dd className="text-xl font-semibold tabular-nums">{inrCompact((price * down) / 100 + cost.charges)}</dd>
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
 * What the home really costs: the amount paid to the builder, Gujarat stamp duty, registration and GST, and the
 * home-loan EMI. Laid out like a loan calculator: inputs with sliders on the left, the answer and its split on the
 * right. Any amount can be typed; the slider spans the price range the builder filed with GujRERA.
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
  const priceMin = ranged ? lo : 5 * LAKH;
  const priceMax = ranged ? hi : 5_00 * LAKH;

  const initial = {
    price: lo ?? start?.price ?? FALLBACK_PRICE,
    cashPct: start?.cashPct ?? 0,
    downPct: DEFAULTS.downPct as number,
    rate: DEFAULTS.rate as number,
    years: DEFAULTS.years as number,
    womenOnly: false,
    ready: (basic?.progress?.overall ?? 0) >= 100,
    commercialPick: false,
  };
  const [price, setPrice] = useState(initial.price);
  const [cashPct, setCashPct] = useState(initial.cashPct);
  const [downPct, setDownPct] = useState(initial.downPct);
  const [rate, setRate] = useState(initial.rate);
  const [years, setYears] = useState(initial.years);
  const [womenOnly, setWomenOnly] = useState(initial.womenOnly);
  const [ready, setReady] = useState(initial.ready);
  // A project's type is known; on the standalone calculator the buyer says.
  const [commercialPick, setCommercialPick] = useState(initial.commercialPick);
  const current = { price, cashPct, downPct, rate, years, womenOnly, ready, commercialPick };
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).some((k) => initial[k] !== current[k]);
  const reset = () => {
    setPrice(initial.price);
    setCashPct(initial.cashPct);
    setDownPct(initial.downPct);
    setRate(initial.rate);
    setYears(initial.years);
    setWomenOnly(initial.womenOnly);
    setReady(initial.ready);
    setCommercialPick(initial.commercialPick);
  };
  const commercial = basic ? basic.project.projectType === "Commercial" : commercialPick;
  // Taxes and the loan go by the agreement value; any cash part comes out of the buyer's own pocket.
  const { agreement, cash } = splitDeal(price, cashPct / 100);
  // The RBI caps what a bank may lend, but a buyer may still plan a smaller down payment (a builder scheme, a
  // top-up or personal loan), so any value from 0 is allowed and the shortfall is flagged instead.
  const minDown = Math.round((1 - maxLoanShare(agreement)) * 100);
  const down = downPct;
  const belowBankLimit = down < minDown;
  const downAmount = (agreement * down) / 100;
  const loan = agreement - downAmount;
  const cost = buyingCost({ price: agreement, commercial, womenOnly, ready });
  const l = loanSummary(loan, rate, years);
  const total = price + cost.charges + l.interest;
  const parts = { price, interest: l.interest, charges: cost.charges };
  const stampRate = commercial ? GUJARAT_RATES.stampDuty.commercial : GUJARAT_RATES.stampDuty.residential;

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
            : "Enter the total you were quoted; the slider covers the price range the builder filed with GujRERA."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-10">
          <InputGroupSection title="The deal">
            <Control
              label="Total amount quoted"
              hint={ranged ? `GujRERA range ${inrCompact(lo)} – ${inrCompact(hi)}` : "Everything paid to the builder"}
              value={price / LAKH}
              onChange={(n) => setPrice(round(n * LAKH, 1000))}
              min={priceMin / LAKH}
              max={priceMax / LAKH}
              typeMin={1}
              typeMax={100_00}
              step={ranged ? Math.max(0.1, round((hi - lo) / LAKH / 100, 0.1)) : 1}
              decimals={2}
              prefix="₹"
              suffix="lakh"
            />
            <Control
              label="Part asked in cash"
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
            <Control
              label="Down payment"
              hint={
                belowBankLimit
                  ? `Banks need at least ${minDown}% (${rupees((minDown * agreement) / 100)}) here. Find ${rupees(((minDown - down) * agreement) / 100)} more from savings or another loan.`
                  : `${rupees(downAmount)} of the agreement value · banks lend at most ${100 - minDown}% here`
              }
              warn={belowBankLimit}
              value={down}
              onChange={(n) => setDownPct(Math.round(n))}
              min={0}
              max={100}
              step={1}
              decimals={0}
              suffix="%"
            />
            <Control
              label="Interest rate"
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
              value={years}
              onChange={(n) => setYears(Math.round(n))}
              min={1}
              max={30}
              step={1}
              decimals={0}
              suffix="years"
            />
          </InputGroupSection>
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
          {/* The two numbers everything else hangs on: what the bank collects monthly, and the whole price, with the
              value on paper under it when part is asked in cash. */}
          <dl className="grid grid-cols-2 gap-4" aria-live="polite">
            <Headline
              label="Monthly EMI"
              value={loan > 0 ? rupees(l.emi) : "No loan"}
              note={loan > 0 ? `${l.months} months on a ${inrCompact(loan)} loan` : "Paying the full price upfront"}
            />
            <Headline
              label="Total value"
              value={rupees(price)}
              note={
                cash > 0
                  ? `Agreement value ${rupees(agreement)} · ${cashPct}% less`
                  : "All of it in the agreement"
              }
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
                  <span className="tabular-nums">{inrCompact(parts[part.key]) === "—" ? "₹0" : inrCompact(parts[part.key])}</span>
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
              Cash needed before possession
            </p>
            <dl className="flex flex-col gap-1.5">
              {cash > 0 && <Line label={`Cash part (${cashPct}%)`} value={rupees(cash)} />}
              <Line label={`Down payment (${down}%)`} value={rupees(downAmount)} />
              <Line label={`Stamp duty (${pct(stampRate)})`} value={rupees(cost.stampDuty)} />
              <Line
                label={womenOnly ? "Registration (waived)" : `Registration (${pct(GUJARAT_RATES.registration)})`}
                value={rupees(cost.registration)}
              />
              <Line label={`GST (${pct(cost.gstRate)})`} value={rupees(cost.gst)} />
              <Line label="Total upfront" value={rupees(cash + downAmount + cost.charges)} strong />
            </dl>
          </div>
        </div>

        {cash > 0 && (
          <Alert variant="destructive" className="md:col-span-2">
            <TriangleAlertIcon />
            <AlertTitle>Cash outside the agreement is not legal, and the risk is yours</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                <li>
                  It is not in the sale deed, so RERA or a court cannot get it back if the project stalls or is
                  cancelled.
                </li>
                <li>The bank lends only on the agreement value, so the whole cash part comes from your savings.</li>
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
          Estimate. Stamp duty is charged on the agreement value or the jantri value, whichever is higher, so it can be
          more than shown. Banks usually do not lend for stamp duty or registration. Not included: parking, maintenance
          deposit, legal fees and loan processing fees. GST at 1% applies only to affordable homes, up to ₹45 lakh and
          90 m² carpet area. Rates checked November 2026; confirm on{" "}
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
