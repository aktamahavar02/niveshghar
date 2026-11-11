import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@niveshghar/ui/components/input-group";
import { Progress, ProgressLabel, ProgressValue } from "@niveshghar/ui/components/progress";
import { Separator } from "@niveshghar/ui/components/separator";
import { cn } from "@niveshghar/ui/lib/utils";
import {
  ArrowRightIcon,
  BookmarkIcon,
  Building2Icon,
  CalendarClockIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  FileClockIcon,
  GitCompareIcon,
  HardHatIcon,
  MapIcon,
  MapPinIcon,
  RefreshCwIcon,
  SearchIcon,
  TriangleAlertIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { MAX_COMPARED } from "@/components/properties/constants";

import GlyphField from "./glyph-field";
import TopBar from "./top-bar";

/** Counted from the database on this date. Re-count before changing. */
const COUNTED_ON = "10 Nov 2026";
const COUNTS = [
  { n: "17,723", label: "RERA projects in Gujarat" },
  { n: "8,308", label: "builders with a record" },
  { n: "11.5 lakh", label: "units with booking status" },
];

/** The same icons, colours and words as the project page's health card. */
const LOOK = {
  ok: { icon: CircleCheckIcon, tone: "text-success", word: "Good" },
  warn: { icon: TriangleAlertIcon, tone: "text-warning", word: "Look closer" },
  bad: { icon: CircleAlertIcon, tone: "text-destructive", word: "Problem" },
} as const;
type State = keyof typeof LOOK;

/**
 * One made-up project, used all the way down the page: its advertisement, then its record. Each claim row
 * judges the advertisement against the filing, so a contradicted claim is a problem even if the project is fine.
 */
const SAMPLE = {
  name: "Sample Residency",
  area: "Bopal, Ahmedabad",
  units: { booked: 212, total: 384 },
  built: 38,
  timeUsed: 71,
  deadline: "30 Jun 2027",
  claims: [
    { ad: "Registered with RERA", state: "ok", fact: "True. The registration is on Gujarat RERA's record." },
    { ad: "90% sold out. Hurry!", state: "bad", fact: "212 of 384 units are booked. That is 55%, not 90%." },
    { ad: "Possession by Dec 2025", state: "bad", fact: "The deadline was extended to 30 Jun 2027." },
    { ad: "A builder you can trust", state: "warn", fact: "Of 5 earlier projects the builder declared, 2 were delayed." },
  ] satisfies { ad: string; state: State; fact: string }[],
  health: [
    { name: "Quarterly updates", state: "ok", text: "All 11 updates due so far were filed." },
    { name: "Construction pace", state: "bad", text: "Well behind: 38% built with 71% of the time used." },
    { name: "Completion deadline", state: "warn", text: "Extended to 30 Jun 2027." },
    { name: "Builder's earlier projects", state: "warn", text: "2 of 5 declared projects were delayed." },
    { name: "How recent the data is", state: "ok", text: "Updated on RERA 6 weeks ago." },
  ] satisfies { name: string; state: State; text: string }[],
};

/** The project page's health checks (packages/api/src/rera/health.ts), in a buyer's words. */
const CHECKS: { name: string; icon: typeof MapIcon; text: string }[] = [
  { name: "Quarterly updates", icon: FileClockIcon, text: "Has the builder filed every update RERA asks for, on time?" },
  { name: "Construction pace", icon: HardHatIcon, text: "Is the share built keeping up with the time used?" },
  { name: "Completion deadline", icon: CalendarClockIcon, text: "Was the deadline extended, or has it passed with work left?" },
  { name: "Builder's earlier projects", icon: Building2Icon, text: "Were they delayed, or do they have court cases or payments pending?" },
  { name: "How recent the data is", icon: RefreshCwIcon, text: "When did the builder last update RERA?" },
];

/** Gujarat's biggest cities by RERA projects, with what a search for each returns. Counted 11 Nov 2026. */
const CITIES: { name: string; projects: string }[] = [
  { name: "Ahmedabad", projects: "5,671" },
  { name: "Vadodara", projects: "2,947" },
  { name: "Surat", projects: "2,673" },
  { name: "Rajkot", projects: "2,024" },
  { name: "Gandhinagar", projects: "1,716" },
  { name: "Bhavnagar", projects: "749" },
  { name: "Valsad", projects: "403" },
  { name: "Jamnagar", projects: "315" },
];

const WAYS: { href: Route; icon: typeof MapIcon; name: string; text: string }[] = [
  { href: "/map", icon: MapIcon, name: "Projects on the map", text: "Every located project in Gujarat, by area. Filter by budget, size and possession year." },
  { href: "/compare", icon: GitCompareIcon, name: "Compare projects", text: `Put up to ${MAX_COMPARED} projects side by side: price, bookings, progress and deadline.` },
  { href: "/developers", icon: Building2Icon, name: "Builder records", text: "All projects of a builder in one place, with how many were extended or ran late." },
  { href: "/saved", icon: BookmarkIcon, name: "Saved projects", text: "Keep a shortlist and come back to it. Needs a free login." },
];

const SOURCE = [
  { title: "Filed with Gujarat RERA", text: "Every figure is what the builder (the promoter, in RERA's words) filed. The filing date is shown beside it, so you know how old it is." },
  { title: "Not verified by us", text: "We cannot verify a filing. Read it as the builder's own statement. It is not legal or financial advice." },
  { title: "Gujarat only, for now", text: "Search, the map and the basic facts need no login. The full RERA record of a project needs a free login." },
  { title: "No buyer details", text: "No buyer's personal details are stored or shown." },
];

/** One width and one side padding for every band, so every edge lines up. */
const WRAP = "mx-auto w-full max-w-6xl px-5 md:px-10";

function ProjectSearch({ id, map = true }: { id: string; map?: boolean }) {
  return (
    // A plain GET form, so it works before any script loads.
    <form action="/search" role="search" className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Project name, area, builder or RERA number
      </label>
      <div className="flex flex-wrap gap-2">
        <InputGroup className="h-12 min-w-56 flex-1 max-md:basis-full">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            id={id}
            name="q"
            type="search"
            required
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. Bopal, or a RERA number"
          />
        </InputGroup>
        <Button type="submit" size="lg" className="h-12 px-6 max-md:flex-1">
          Check project
        </Button>
        {map && (
          <Button variant="outline" size="lg" className="h-12 px-6 max-md:flex-1" nativeButton={false} render={<Link href="/map" />}>
            <MapIcon data-icon="inline-start" />
            Open map
          </Button>
        )}
      </div>
    </form>
  );
}

function StateWord({ state }: { state: State }) {
  const { icon: Icon, tone, word } = LOOK[state];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-medium", tone)}>
      <Icon aria-hidden className="size-4" />
      {word}
    </span>
  );
}

/** The advertisement against the filing, for the sample project. */
function AdVersusRecord() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>What the ad says, what RERA says</CardTitle>
        <CardDescription>{`${SAMPLE.name}: a sample project with made-up figures.`}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {SAMPLE.claims.map((c) => (
            <li key={c.ad} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm">
                  <span className="block text-xs text-muted-foreground">Ad says</span>
                  {`“${c.ad}”`}
                </p>
                <StateWord state={c.state} />
              </div>
              <p className="text-sm">
                <span className="block text-xs text-muted-foreground">RERA filing says</span>
                {c.fact}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** The sample project's record, laid out like its project page. */
function SampleRecord() {
  const booked = Math.round((SAMPLE.units.booked / SAMPLE.units.total) * 100);
  const bad = SAMPLE.health.filter((h) => h.state === "bad").length;
  const warn = SAMPLE.health.filter((h) => h.state === "warn").length;
  const ok = SAMPLE.health.filter((h) => h.state === "ok").length;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{SAMPLE.name}</CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <MapPinIcon aria-hidden className="size-3.5" />
          {`${SAMPLE.area} · deadline ${SAMPLE.deadline} · made-up figures`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="fill-on-view flex flex-col gap-4">
          <Progress value={booked}>
            <ProgressLabel>{`Booked: ${SAMPLE.units.booked} of ${SAMPLE.units.total} units`}</ProgressLabel>
            <ProgressValue />
          </Progress>
          <Progress value={SAMPLE.built}>
            <ProgressLabel>Construction done</ProgressLabel>
            <ProgressValue />
          </Progress>
          <Progress value={SAMPLE.timeUsed}>
            <ProgressLabel>Time used</ProgressLabel>
            <ProgressValue />
          </Progress>
        </div>
        <Separator />
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium">Health checks</p>
            <p className="text-sm text-muted-foreground">{`${bad} problem · ${warn} to look closer at · ${ok} good`}</p>
          </div>
          <ul className="flex flex-col divide-y">
            {SAMPLE.health.map((h) => {
              const { icon: Icon, tone, word } = LOOK[h.state];
              return (
                <li key={h.name} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone)} />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-sm font-medium">
                      {h.name}
                      <span className={cn("ml-2 text-xs font-normal", tone)}>{word}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{h.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Every section below the hero has the same shape: the heading and its point on the left, staying in view
 * while the evidence on the right scrolls past.
 */
function Band({ title, text, children, extra }: { title: string; text: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="border-t">
      <div className={cn(WRAP, "grid items-start gap-10 py-20 md:py-28 lg:grid-cols-[5fr_7fr] lg:gap-16")}>
        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{title}</h2>
          <p className="max-w-md text-base text-muted-foreground md:text-lg">{text}</p>
          {extra}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

/** The public landing page, in the app's own components and colours, without the app's sidebar. */
export default function Landing() {
  return (
    <div className="h-full overflow-y-auto">
      <TopBar />

      <div className="relative isolate overflow-hidden">
        {/* Fades out under the headline and towards the bottom, so the text stays easy to read. */}
        <GlyphField className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_80%_90%_at_70%_40%,black_30%,transparent_85%)]" />
      <section className={cn(WRAP, "grid items-start gap-12 pt-14 pb-20 md:pt-24 md:pb-28 lg:grid-cols-[7fr_5fr] lg:gap-16")}>
        <div className="flex flex-col gap-10">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Check the project before you pay the booking amount.
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground md:text-xl">
              Units booked, construction progress, the RERA deadline and the builder&apos;s record, for any
              project in Gujarat. Search is free. The full RERA record needs a free login.
            </p>
          </div>
          <div className="flex flex-col gap-5">
            <ProjectSearch id="search-top" />
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">Or pick a city</p>
              <ul className="flex flex-wrap gap-2">
                {CITIES.map((c) => (
                  <li key={c.name}>
                    <Button
                      variant="outline"
                      className="h-9 gap-2 px-3 text-sm max-md:h-11"
                      nativeButton={false}
                      render={<Link href={`/search?q=${encodeURIComponent(c.name)}`} />}
                    >
                      {c.name}
                      <span className="text-xs font-normal text-muted-foreground tabular-nums">{c.projects}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <AdVersusRecord />
      </section>
      </div>

      <section aria-label="What is on record" className="border-t bg-muted/40">
        <dl className={cn(WRAP, "grid grid-cols-3 gap-4 py-12 sm:gap-8 md:py-16")}>
          {COUNTS.map((c) => (
            <div key={c.label} className="flex flex-col-reverse gap-1">
              <dt className="text-xs text-muted-foreground sm:text-sm">{c.label}</dt>
              <dd className="text-xl font-semibold tracking-tight tabular-nums sm:text-4xl md:text-5xl">{c.n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Band
        title="Then read the whole record"
        text={`The same project, the way its page shows it. Bookings, building work and time against the deadline, with five checks that say what to worry about.`}
      >
        <SampleRecord />
      </Band>

      <Band
        title="Five checks on every project"
        text="Each project page runs the same five checks on the builder's own filings and says what it found, in one line. Missing data shows as “Not known”, never as good."
        extra={
          <ul className="flex flex-wrap gap-1.5 pt-2" aria-label="What the results mean">
            {(Object.keys(LOOK) as State[]).map((s) => {
              const { icon: Icon, tone, word } = LOOK[s];
              return (
                <li key={s}>
                  <Badge variant="outline" className={tone}>
                    <Icon data-icon="inline-start" aria-hidden />
                    {word}
                  </Badge>
                </li>
              );
            })}
          </ul>
        }
      >
        <ul className="flex flex-col divide-y border-y">
          {CHECKS.map(({ name, icon: Icon, text }) => (
            <li key={name} className="flex items-start gap-4 py-5">
              <span className="flex size-9 shrink-0 items-center justify-center border bg-muted/50">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-medium">{name}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Band>

      <Band title="Where the figures come from" text="Know what you are reading before you rely on it.">
        <ul className="flex flex-col divide-y border-y">
          {SOURCE.map((s) => (
            <li key={s.title} className="flex flex-col gap-1 py-5">
              <p className="font-medium">{s.title}</p>
              <p className="text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ul>
      </Band>

      <Band title="More ways to look" text="Start from a place, a shortlist or a builder.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {WAYS.map(({ href, icon: Icon, name, text }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full flex-col gap-3 border bg-card p-5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span className="flex items-center justify-between">
                  <Icon aria-hidden className="size-5 text-muted-foreground" />
                  <ArrowRightIcon
                    aria-hidden
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="font-medium">{name}</span>
                  <span className="text-sm text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Band>

      <section className="border-t bg-muted/40">
        <div className={cn(WRAP, "flex flex-col items-center gap-8 py-24 text-center md:py-32")}>
          <div className="flex max-w-2xl flex-col gap-4">
            <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-5xl">Got a project name? Check it.</h2>
            <p className="text-base text-muted-foreground md:text-lg">Type what the broker or the hoarding told you.</p>
          </div>
          <div className="w-full max-w-2xl text-left">
            <ProjectSearch id="search-end" map={false} />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className={cn(WRAP, "flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-muted-foreground")}>
          <p>Source: Gujarat RERA public portal · Counts as of {COUNTED_ON}</p>
          <p>Not legal or financial advice.</p>
        </div>
      </footer>
    </div>
  );
}
