import type { Route } from "next";
import { Big_Shoulders } from "next/font/google";
import Link from "next/link";

import { AREA_SHORTCUTS, MAX_COMPARED } from "@/components/properties/constants";

import Claims from "./claims";
import "./landing.css";

/** Condensed signage capitals, the lettering of a printed hoarding. */
const sign = Big_Shoulders({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-sign", display: "swap" });

/** Counted from the database on this date. Re-count before changing. */
const COUNTED_ON = "10 Nov 2026";
const COUNTS = [
  { n: "17,723", label: "Gujarat projects on record" },
  { n: "8,308", label: "developers" },
  { n: "11.5 lakh", label: "units with booking status" },
];

const NAV: { href: Route; label: string; wide?: boolean }[] = [
  { href: "/search", label: "Projects" },
  { href: "/map", label: "Map" },
  { href: "/developers", label: "Developers", wide: true },
  { href: "/compare", label: "Compare", wide: true },
  { href: "/login", label: "Login" },
];

/** The rules of the project page's health checks (packages/api/src/rera/health.ts), in a buyer's words. */
const CHECKS: { name: string; state: "bad" | "warn"; word: string; when: string }[] = [
  { name: "Quarterly filings", state: "bad", word: "Problem", when: "when an update to RERA is overdue." },
  { name: "Construction pace", state: "bad", word: "Problem", when: "when the built share is 25 points or more behind the time used." },
  { name: "Completion deadline", state: "bad", word: "Problem", when: "when the RERA deadline has passed and the project is not complete." },
  { name: "Developer's earlier projects", state: "bad", word: "Problem", when: "when earlier projects have court cases or payments pending." },
  { name: "Data freshness", state: "warn", word: "Check", when: "when the promoter has not updated RERA for over 12 months." },
];

const WAYS: { href: Route; name: string; text: string }[] = [
  { href: "/map", name: "Projects on the map", text: "Every located project in Gujarat, by area. Filter by budget, size and possession year." },
  { href: "/compare", name: "Compare projects", text: `Put up to ${MAX_COMPARED} projects side by side: price, bookings, progress and deadline.` },
  { href: "/developers", name: "Developer records", text: "All projects of a developer in one place, with how many were extended or ran late." },
  { href: "/saved", name: "Saved projects", text: "Keep a shortlist and come back to it. Needs a free login." },
];

function ReraSearch({ id }: { id: string }) {
  return (
    // A plain GET form, so it works before any script loads.
    <form action="/search" role="search" className="lp-rera">
      <label htmlFor={id} className="lp-sign">
        RERA No.
      </label>
      <input
        id={id}
        name="q"
        type="search"
        maxLength={100}
        required
        autoComplete="off"
        spellCheck={false}
        placeholder="Project, area or RERA no."
      />
      <button type="submit" className="lp-sign lp-go">
        Check
      </button>
    </form>
  );
}

/**
 * The public landing page. A site hoarding shouts the dream and prints the RERA number small; here the RERA
 * line is the biggest thing on the board and it is the search box.
 */
export default function Landing() {
  return (
    <div className={`lp ${sign.variable}`}>
      <section className="lp-hero">
        <nav className="lp-wrap lp-nav" aria-label="Main">
          <Link href="/" className="lp-sign lp-mark">
            NiveshGhar
          </Link>
          <ul>
            {NAV.map((n) => (
              <li key={n.href} className={n.wide ? "lp-wide" : undefined}>
                <Link href={n.href}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lp-wrap">
          <div className="lp-board lp-flex">
            <p className="lp-dream" aria-hidden>
              2 &amp; 3 BHK luxury living · world-class amenities
            </p>
            <h1 className="lp-sign lp-h1">Read the small print first.</h1>
            <p className="lp-lead">
              Check any Gujarat project on RERA before you pay the booking amount: units booked, construction
              progress, the deadline and the developer&apos;s record.
            </p>
            <ReraSearch id="rera-top" />
            <p className="lp-try">
              Try an area:
              {AREA_SHORTCUTS.map((area) => (
                <Link key={area} href={`/search?q=${encodeURIComponent(area)}`}>
                  {area}
                </Link>
              ))}
            </p>
            <dl className="lp-counts">
              {COUNTS.map((c) => (
                <div key={c.label}>
                  <dt className="sr-only">{c.label}</dt>
                  <dd>
                    <b className="lp-sign">{c.n}</b>
                    <span aria-hidden>{c.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="lp-legs" aria-hidden />
        <div className="lp-stripe" aria-hidden />
      </section>

      {/* The page's <main> is in the root layout. */}
      <div>
        <section id="claims" className="lp-section lp-wrap">
          <Claims />
        </section>

        <section id="checks" className="lp-section lp-wrap lp-split">
          <div>
            <h2 className="lp-sign lp-h2">Five checks on every project.</h2>
            <p className="lp-say">
              Each project page runs the same five checks on the promoter&apos;s own filings and tells you what it
              found, in one line, with the filing behind it.
            </p>
          </div>
          <div className="lp-board lp-paper">
            <ul className="lp-checks">
              {CHECKS.map((c) => (
                <li key={c.name}>
                  <h3 className="lp-sign">{c.name}</h3>
                  <p>
                    <span className="lp-sign lp-chip" data-state={c.state}>
                      {c.word}
                    </span>
                    {c.when}
                  </p>
                </li>
              ))}
            </ul>
            <p className="lp-fine">Missing data is shown as “Not known”. It is never counted as good.</p>
          </div>
        </section>

        <section id="more" className="lp-section lp-wrap">
          <div className="lp-head">
            <h2 className="lp-sign lp-h2">More ways to look.</h2>
          </div>
          <div className="lp-ways">
            {WAYS.map((w) => (
              <Link key={w.href} href={w.href} className="lp-way lp-paper">
                <b className="lp-sign">{w.name}</b>
                <span>{w.text}</span>
              </Link>
            ))}
          </div>
        </section>

        <section id="source" className="lp-section lp-wrap lp-split">
          <h2 className="lp-sign lp-h2">Where the figures come from.</h2>
          <div className="lp-source">
            <p>
              <strong>Every figure is what the promoter filed with Gujarat RERA.</strong> The date of the filing is
              shown beside it, so you know how old it is.
            </p>
            <p>
              <strong>We cannot verify a filing.</strong> Read it as the promoter&apos;s own statement. It is not
              legal or financial advice.
            </p>
            <p>
              <strong>Gujarat only, for now.</strong> Search, the map and the basic facts need no login. The full
              RERA record of a project needs a free login.
            </p>
            <p>
              <strong>No buyer&apos;s personal details are stored or shown.</strong>
            </p>
          </div>
        </section>

        <section id="check" className="lp-section lp-wrap lp-close">
          <div className="lp-board lp-flex">
            <h2 className="lp-sign lp-h2">Got a project name? Check it.</h2>
            <ReraSearch id="rera-end" />
          </div>
        </section>
      </div>

      <div className="lp-stripe" aria-hidden />
      <footer className="lp-foot">
        <div className="lp-wrap">
          <p>
            Source: Gujarat RERA public portal.
            <br />
            Counts as of {COUNTED_ON}.
          </p>
          <ul>
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
