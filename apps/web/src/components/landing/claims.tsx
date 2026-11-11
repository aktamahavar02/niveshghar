"use client";
import { ArrowUpIcon } from "lucide-react";
import { useState } from "react";

type Claim = { ad: string; state: "ok" | "warn" | "bad"; word: string; fact: string };

/** Sample figures for one made-up project, in the words the project page uses. Never a real project's data. */
const CLAIMS: Claim[] = [
  { ad: "Possession by Dec 2025", state: "warn", word: "Check", fact: "The RERA deadline was extended to 30 Jun 2027." },
  { ad: "90% sold out. Hurry!", state: "ok", word: "On record", fact: "212 of 384 units are booked. That is 55%." },
  { ad: "Work in full swing", state: "bad", word: "Problem", fact: "Well behind: 38% built with 71% of the time used." },
  { ad: "A developer you can trust", state: "warn", word: "Check", fact: "Of 5 earlier projects the developer declared, 2 were delayed." },
];

/**
 * The advertising claims of a hoarding, each a strip of yellow flex over the RERA record line. Pressing a strip
 * lifts it. The first one starts lifted, to show what pressing does.
 */
export default function Claims() {
  const [open, setOpen] = useState<boolean[]>(() => CLAIMS.map((_, i) => i === 0));
  const all = open.every(Boolean);

  return (
    <>
      <div className="lp-head">
        <div>
          <h2 className="lp-sign lp-h2">The hoarding says one thing. RERA says another.</h2>
          <p className="lp-say">Press a claim to lift it and read the record behind it.</p>
        </div>
        <button type="button" className="lp-sign lp-btn" onClick={() => setOpen(CLAIMS.map(() => !all))}>
          {all ? "Put the hoarding back" : "Lift every claim"}
        </button>
      </div>

      <ul className="lp-claims">
        {CLAIMS.map((c, i) => (
          <li key={c.ad}>
            <button
              type="button"
              className="lp-claim lp-paper"
              aria-expanded={open[i]}
              onClick={() => setOpen(open.map((on, j) => (j === i ? !on : on)))}
            >
              <span className="lp-fact">
                <span className="lp-sign lp-chip" data-state={c.state}>
                  {c.word}
                </span>
                <span>{c.fact}</span>
                <s>{`Hoarding: “${c.ad}”`}</s>
              </span>
              {/* Hidden from screen readers once lifted, so the record is not read under the claim. */}
              <span className="lp-ad lp-flex lp-sign" aria-hidden={open[i]}>
                {c.ad}
                <small>
                  Lift
                  <ArrowUpIcon aria-hidden className="size-4" />
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="lp-note">An example with sample figures, not a real project.</p>
    </>
  );
}
