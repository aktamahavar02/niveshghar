import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";

import { LandmarkIcon } from "lucide-react";

import CostCard from "@/components/properties/cost-card";

export const metadata = {
  title: "Home cost and EMI calculator for Gujarat",
  description:
    "What a home in Gujarat really costs: stamp duty, registration, GST and your home-loan EMI, including any part a builder asks in cash.",
  alternates: { canonical: "/calculator" },
};

/** RBI loan-to-value limits; `maxLoanShare` in packages/api/src/rera/cost.ts applies the same slabs. */
const LOAN_LIMITS = [
  { value: "Up to ₹30 lakh", lend: "90%", down: "10%" },
  { value: "₹30 lakh to ₹75 lakh", lend: "80%", down: "20%" },
  { value: "Above ₹75 lakh", lend: "75%", down: "25%" },
];

/** Why the down payment can show a shortfall: what banks may lend, with a worked example. */
function LoanLimits() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LandmarkIcon aria-hidden className="size-4 text-muted-foreground" />
          How much a bank will lend
        </CardTitle>
        <CardDescription>
          The RBI caps a home loan at a share of the agreement value, so part of the price always comes from you.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <table className="w-full max-w-xl text-left">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-2 pr-4 font-normal">
                Agreement value
              </th>
              <th scope="col" className="py-2 pr-4 font-normal">
                Bank lends at most
              </th>
              <th scope="col" className="py-2 font-normal">
                You pay at least
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {LOAN_LIMITS.map((r) => (
              <tr key={r.value} className="border-b last:border-b-0">
                <td className="py-2 pr-4">{r.value}</td>
                <td className="py-2 pr-4">{r.lend}</td>
                <td className="py-2 font-medium">{r.down}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex max-w-3xl flex-col gap-2 text-muted-foreground">
          <p>
            Set a down payment below the minimum and the calculator shows how much more you need to find. For example,
            on a ₹3.5&nbsp;crore agreement the bank lends at most ₹2.625&nbsp;crore, so you need at least ₹87.5&nbsp;lakh.
            With ₹84&nbsp;lakh down, the other ₹3.5&nbsp;lakh must come from savings or another loan, such as a personal loan, usually
            at a higher rate.
          </p>
          <p>
            Banks lend on the agreement value only. Stamp duty, registration and any part paid in cash are not
            covered, so they come from your own money too.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/** The cost calculator on its own, for a quote from any builder. Starts at ₹1 crore with 30% asked in cash. */
export default function CalculatorPage() {
  return (
    <div className="flex w-full flex-col gap-4 p-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold max-md:text-xl">Cost calculator</h1>
        <p className="text-sm text-muted-foreground">
          The real cost of a home in Gujarat: the amount quoted, government charges and your home loan.
        </p>
      </header>
      <CostCard start={{ price: 1e7, cashPct: 30 }} />
      <LoanLimits />
    </div>
  );
}
