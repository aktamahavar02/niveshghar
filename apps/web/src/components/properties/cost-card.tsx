"use client";
import { buyingCost, GUJARAT_RATES, loanSummary, maxLoanShare } from "@niveshghar/api/rera/cost";
import { inrCompact } from "@niveshghar/api/rera/format";
import type { ProjectBasic } from "@niveshghar/api/rera/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@niveshghar/ui/components/input-group";
import { Label } from "@niveshghar/ui/components/label";
import { Separator } from "@niveshghar/ui/components/separator";
import { Slider } from "@niveshghar/ui/components/slider";
import { cn } from "@niveshghar/ui/lib/utils";
import { useId, useState } from "react";

const LAKH = 1e5;
/** Used when GujRERA lists no price, so the calculator still works. */
const FALLBACK_PRICE = 50 * LAKH;

/** Validated as a categorical set in light and dark (CVD and lightness checks). */
const PARTS = [
  { key: "price", label: "Property price", swatch: "bg-[#2563eb] dark:bg-[#3b82f6]" },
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
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step: number;
  decimals: number;
  prefix?: string;
  suffix?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Label htmlFor={id}>{label}</Label>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        <NumberBox
          id={id}
          value={value}
          onChange={onChange}
          min={min}
          max={max}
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

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn("text-muted-foreground", strong && "font-medium text-foreground")}>{label}</dt>
      <dd className={cn("tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

/**
 * What the home really costs: price plus Gujarat stamp duty, registration and GST, and the home-loan EMI.
 * Laid out like a loan calculator: inputs with sliders on the left, the answer and its split on the right.
 */
export default function CostCard({ basic, className }: { basic: ProjectBasic; className?: string }) {
  const p = basic.project;
  const listed = p.costRange.filter((c): c is number => c != null && c > 0);
  const lo = listed.length ? Math.min(...listed) : null;
  const hi = listed.length ? Math.max(...listed) : null;
  const ranged = lo != null && hi != null && hi > lo;
  const priceMin = ranged ? lo : 5 * LAKH;
  const priceMax = ranged ? hi : 10_00 * LAKH;

  const [price, setPrice] = useState(lo ?? FALLBACK_PRICE);
  const [downPct, setDownPct] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const [womenOnly, setWomenOnly] = useState(false);
  const [ready, setReady] = useState((basic.progress?.overall ?? 0) >= 100);

  const commercial = p.projectType === "Commercial";
  const minDown = Math.round((1 - maxLoanShare(price)) * 100);
  const down = Math.max(downPct, minDown);
  const loan = price * (1 - down / 100);
  const cost = buyingCost({ price, commercial, womenOnly, ready });
  const l = loanSummary(loan, rate, years);
  const total = price + cost.charges + l.interest;
  const parts = { price, interest: l.interest, charges: cost.charges };
  const stampRate = commercial ? GUJARAT_RATES.stampDuty.commercial : GUJARAT_RATES.stampDuty.residential;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Cost and EMI</CardTitle>
        <CardDescription>
          {lo == null
            ? "GujRERA lists no price for this project, so enter one."
            : "Price plus Gujarat government charges and your home loan."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Control
            label="Property price"
            hint={ranged ? `GujRERA range ${inrCompact(lo)} – ${inrCompact(hi)}` : undefined}
            value={price / LAKH}
            onChange={(n) => setPrice(round(n * LAKH, 1000))}
            min={priceMin / LAKH}
            max={priceMax / LAKH}
            step={ranged ? Math.max(0.1, round((hi - lo) / LAKH / 100, 0.1)) : 1}
            decimals={2}
            prefix="₹"
            suffix="lakh"
          />
          <Control
            label="Down payment"
            hint={`${rupees((price * down) / 100)} · banks lend at most ${100 - minDown}% here`}
            value={down}
            onChange={(n) => setDownPct(Math.round(n))}
            min={minDown}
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
          <div className="flex flex-col gap-3">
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
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <p className="text-xs text-muted-foreground">Monthly EMI</p>
            <p className="text-3xl font-semibold tabular-nums" aria-live="polite">
              {loan > 0 ? rupees(l.emi) : "No loan"}
            </p>
            <p className="text-xs text-muted-foreground">
              {loan > 0 ? `for ${l.months} months on a ${inrCompact(loan)} loan` : "Paying the full price upfront"}
            </p>
          </div>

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
            <p className="text-xs text-muted-foreground">Cash needed before possession</p>
            <dl className="flex flex-col gap-1.5">
              <Line label={`Down payment (${down}%)`} value={rupees((price * down) / 100)} />
              <Line label={`Stamp duty (${pct(stampRate)})`} value={rupees(cost.stampDuty)} />
              <Line
                label={womenOnly ? "Registration (waived)" : `Registration (${pct(GUJARAT_RATES.registration)})`}
                value={rupees(cost.registration)}
              />
              <Line label={`GST (${pct(cost.gstRate)})`} value={rupees(cost.gst)} />
              <Line label="Total upfront" value={rupees((price * down) / 100 + cost.charges)} strong />
            </dl>
          </div>
        </div>

        <p className="text-xs text-muted-foreground md:col-span-2">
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
        </p>
      </CardContent>
    </Card>
  );
}
