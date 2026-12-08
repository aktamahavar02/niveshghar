"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@niveshghar/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@niveshghar/ui/components/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@niveshghar/ui/components/empty";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@niveshghar/ui/components/progress";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@niveshghar/ui/components/tabs";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  ExpandIcon,
  MapPinIcon,
  NavigationIcon,
  Loader2Icon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useBack } from "@/lib/back";
import { replaceParams } from "@/lib/url-params";
import { trpc } from "@/utils/trpc";

import {
  colorFor,
  formatAsOf,
  hasLocation,
  inrCompact,
  monthsSince,
  OVERDUE_AFTER_MONTHS,
  pricePerArea,
  AREA_UNIT_INFO,
  formatArea,
  soldPercent,
  STALE_AFTER_MONTHS,
} from "./constants";
import { fmtDate, type ProjectDetail } from "./detail";
import {
  BankCard,
  CardSkeleton,
  DocumentsTab,
  LoginPrompt,
  ProgressTab,
  PromotersTab,
  SummaryExtras,
  useDetail,
} from "./detail-tabs";
import NearbyCard from "./nearby-card";
import { TrackRecordTab } from "./track-record-tab";
import { Photo } from "./photo";
import { photoUrl } from "./photos";
import TrackRecordCard from "@/components/developers/track-record-card";
import { ScrollToTop } from "@/components/scroll-to-top";

import CompareButton from "./compare-button";
import CostCard, { CostPreview } from "./cost-card";
import HealthCard from "./health-card";
import SaveButton from "./save-button";
import TypeDot from "./type-dot";
import type { AreaUnit } from "@niveshghar/api/preferences";
import { useAreaUnit } from "./use-area-unit";
import type { Inventory, ProjectBasic, Property } from "./types";

// Map code runs only in the browser, so it must never render on the server.
const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

// Shared with the page skeleton, so nothing jumps when the project arrives.
const MEDIA_HEIGHT = "h-64 lg:h-[360px]";
const FACTS_GRID =
  "grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-6";
// items-start: a card keeps its own height instead of stretching to a long neighbour.
const PANEL = "grid grid-cols-1 items-start gap-4 pt-4 lg:grid-cols-2";

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** Some projects have hundreds of blocks: past this many, the rest wait behind a button. */
const BLOCKS_SHOWN = 8;

function UnitsCard({ inv }: { inv: Inventory | undefined }) {
  const [allBlocks, setAllBlocks] = useState(false);
  // A filing with no units would read "0% booked · 0 of 0 units".
  if (!inv || inv.total === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Units</CardTitle>
          <CardDescription>
            No unit data on GujRERA for this project. The promoter may not have
            filed a quarterly update.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  const sold = soldPercent(inv) ?? 0;
  const age = inv.asOf ? monthsSince(inv.asOf) : null;
  const stale = age != null && age >= STALE_AFTER_MONTHS;
  // Numeric order, so Block 2 comes before Block 10.
  const blocks = [...inv.blocks].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
  const shownBlocks = allBlocks ? blocks : blocks.slice(0, BLOCKS_SHOWN);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Units</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          {inv.asOf
            ? `Updated on RERA: ${formatAsOf(inv.asOf)}`
            : "Update date not available"}
          {stale && (
            <Badge variant="destructive">{Math.floor(age! / 12)}+ yr old</Badge>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress value={sold}>
          <ProgressLabel>{sold}% booked</ProgressLabel>
          <ProgressValue>
            {() => `${inv.booked} of ${inv.total} units`}
          </ProgressValue>
        </Progress>
        <dl className="grid grid-cols-3 gap-4">
          <Row label="Total">{inv.total}</Row>
          <Row label="Booked">{inv.booked}</Row>
          <Row label="Unbooked">{inv.unbooked}</Row>
        </dl>
        {inv.blocks.length > 1 && (
          <>
            <Separator />
            <ul className="flex flex-col gap-1.5 text-sm">
              {shownBlocks.map((b) => (
                <li
                  key={b.name}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-muted-foreground">Block {b.name}</span>
                  <span className="tabular-nums">
                    {b.booked} booked · {b.unbooked} unbooked
                  </span>
                </li>
              ))}
            </ul>
            {blocks.length > BLOCKS_SHOWN && (
              <Button
                variant="outline"
                size="sm"
                className="self-start max-md:h-10"
                aria-expanded={allBlocks}
                onClick={() => setAllBlocks(!allBlocks)}
              >
                {allBlocks
                  ? "Show fewer blocks"
                  : `Show all ${blocks.length} blocks`}
              </Button>
            )}
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Booked units as reported by the promoter in their latest quarterly
          filing on GujRERA. Not live sales data.
        </p>
      </CardContent>
    </Card>
  );
}

/** One large photo with a thumbnail strip. The large photo opens a full-screen viewer. */
function Gallery({
  name,
  uids,
  onBroken,
}: {
  name: string;
  uids: string[];
  onBroken: (uid: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const main = active && uids.includes(active) ? active : uids[0]!;
  const index = uids.indexOf(main);
  const step = (by: number) => setActive(uids[(index + by + uids.length) % uids.length]!);
  // Swipe on phones: a mostly sideways drag of 40px or more turns the page.
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="flex min-w-0 flex-col gap-2 lg:col-span-3">
      <Dialog>
        {/* Not a link: GujRERA serves photos as downloads, so clicking would save a file. */}
        <DialogTrigger
          aria-label={`View photo ${index + 1} of ${uids.length} full screen`}
          className={cn(
            "group relative block w-full cursor-zoom-in overflow-hidden border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
            MEDIA_HEIGHT,
          )}
        >
          <Photo
            key={main}
            src={photoUrl(main)}
            alt={name}
            className="size-full object-cover"
            onError={() => onBroken(main)}
          />
          <span className="absolute right-2 bottom-2 flex items-center gap-1 bg-background/80 px-2 py-1 text-xs opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 max-md:opacity-100">
            <ExpandIcon className="size-3.5" aria-hidden />
            {uids.length > 1 ? `${index + 1} / ${uids.length}` : "View"}
          </span>
        </DialogTrigger>
        <DialogContent
          className="max-w-[calc(100%-1rem)] gap-2 p-2 sm:max-w-5xl"
          onKeyDown={(e) => {
            if (uids.length < 2) return;
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }}
        >
          <DialogHeader className="px-2 pt-1">
            <DialogTitle className="truncate">{name}</DialogTitle>
            <DialogDescription>
              Photo {index + 1} of {uids.length} · from GujRERA
            </DialogDescription>
          </DialogHeader>
          <div
            className="relative flex h-[70svh] items-center justify-center bg-muted"
            onPointerDown={(e) => (swipeFrom.current = { x: e.clientX, y: e.clientY })}
            onPointerUp={(e) => {
              const from = swipeFrom.current;
              swipeFrom.current = null;
              if (!from || uids.length < 2) return;
              const dx = e.clientX - from.x;
              if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(e.clientY - from.y)) step(dx < 0 ? 1 : -1);
            }}
          >
            <Photo
              key={main}
              src={photoUrl(main)}
              alt={`${name}, photo ${index + 1}`}
              className="size-full object-contain select-none"
              draggable={false}
              onError={() => onBroken(main)}
            />
            {uids.length > 1 && (
              <>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute top-1/2 left-2 -translate-y-1/2 max-md:size-10"
                  aria-label="Previous photo"
                  onClick={() => step(-1)}
                >
                  <ChevronLeftIcon />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute top-1/2 right-2 -translate-y-1/2 max-md:size-10"
                  aria-label="Next photo"
                  onClick={() => step(1)}
                >
                  <ChevronRightIcon />
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {uids.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {uids.map((u, i) => (
            <button
              key={u}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-current={u === main}
              onClick={() => setActive(u)}
              className={cn(
                "h-16 w-24 shrink-0 overflow-hidden border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
                u === main && "ring-2 ring-primary",
              )}
            >
              <Photo
                src={photoUrl(u)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
                onError={() => onBroken(u)}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Photos and map side by side. Either one takes the full width when the other has nothing to show. */
function Hero({
  basic,
  detail,
  photosPending,
  loc,
}: {
  basic: ProjectBasic;
  /** Site photos, signed-in users only. */
  detail: ProjectDetail | null | undefined;
  /** The full photo list may still arrive, so keep room for it when there is no cover to show yet. */
  photosPending: boolean;
  loc: (Property & { lat: number; lng: number }) | null;
}) {
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const all = detail?.photos?.length
    ? detail.photos
    : basic.coverUid
      ? [basic.coverUid]
      : [];
  const uids = all.filter((u) => !broken.has(u));
  const showPhotos = uids.length > 0 || photosPending;
  const address = `${basic.project.address ?? "Address not listed"}${basic.pinCode ? ` – ${basic.pinCode}` : ""}`;

  return (
    <div className="grid grid-cols-1 gap-4 lg:col-span-2 lg:grid-cols-5">
      {uids.length > 0 ? (
        <Gallery
          name={basic.project.name}
          uids={uids}
          onBroken={(u) => setBroken((b) => new Set(b).add(u))}
        />
      ) : (
        photosPending && (
          <Skeleton className={cn("lg:col-span-3", MEDIA_HEIGHT)} />
        )
      )}
      <div
        className={cn(
          "flex min-w-0 flex-col gap-2",
          showPhotos ? "lg:col-span-2" : "lg:col-span-5",
        )}
      >
        {loc ? (
          <div className={cn("isolate overflow-hidden border", MEDIA_HEIGHT)}>
            <LocationMap p={loc} polygon={basic.polygon} />
          </div>
        ) : (
          <Empty className={cn("border", MEDIA_HEIGHT)}>
            <EmptyHeader>
              <EmptyTitle>No map location</EmptyTitle>
              <EmptyDescription>
                GujRERA has no location data for this project.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <div className="flex items-start justify-between gap-3 max-md:flex-col max-md:items-stretch">
          <p className="flex min-w-0 gap-1.5 text-sm">
            <MapPinIcon
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            {address}
          </p>
          {loc && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 max-md:h-10"
              nativeButton={false}
              render={
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              <NavigationIcon data-icon="inline-start" />
              Directions
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Fact({
  label,
  value,
  hint,
  badge,
  primary,
}: {
  label: string;
  value: string;
  hint?: string;
  badge?: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "text-sm font-semibold tabular-nums",
          primary && "text-primary",
        )}
      >
        {value}
      </dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
      {badge && <dd>{badge}</dd>}
    </div>
  );
}

/** Within this share of the median, a price reads as "about the same" rather than cheaper or dearer. */
const AREA_PRICE_SAME = 0.05;

/**
 * The project's ₹ per area against the median of projects of the same type around it: green when cheaper, red
 * when dearer, as on the map's price layer. Both sides are estimates from filed ranges.
 */
function AreaPriceBadge({ id, perSqm, unit }: { id: number; perSqm: number; unit: AreaUnit }) {
  const q = useQuery({ ...trpc.rera.areaPrice.queryOptions({ id }), staleTime: 30 * 60_000 });
  const area = q.data;
  if (!area) return null;
  const diff = (perSqm - area.medianPerSqm) / area.medianPerSqm;
  const pct = Math.round(Math.abs(diff) * 100);
  const { perSqm: factor, short } = AREA_UNIT_INFO[unit];
  return (
    <span className="flex flex-col items-start gap-1">
      {Math.abs(diff) < AREA_PRICE_SAME ? (
        <Badge variant="outline">About the area median</Badge>
      ) : diff < 0 ? (
        <Badge variant="success">{`${pct}% below area median`}</Badge>
      ) : (
        <Badge variant="destructive">{`${pct}% above area median`}</Badge>
      )}
      <span className="text-xs text-muted-foreground">
        {`Median ₹${Math.round(area.medianPerSqm / factor).toLocaleString("en-IN")}/${short} of ${area.count} similar projects within ${area.radiusKm} km`}
      </span>
    </span>
  );
}

/** The six numbers a buyer checks first. */
function KeyFacts({ basic }: { basic: ProjectBasic }) {
  const unit = useAreaUnit();
  const { project: p, possession, progress, inventory: inv } = basic;
  const { short } = AREA_UNIT_INFO[unit];

  const [cost1, cost2] = p.costRange;
  const [area1, area2] = p.areaRange;
  const perArea = pricePerArea(p, unit);
  const size =
    area1 == null && area2 == null
      ? "—"
      : area1 === area2
        ? formatArea(area1, unit)
        : `${formatArea(area1, unit, false)} – ${formatArea(area2, unit)}`;

  const built = progress?.overall ?? null;
  const elapsed = progress?.timeElapsed ?? null;
  const ahead = built != null && elapsed != null ? built >= elapsed : null;
  const sold = soldPercent(inv ?? undefined);
  const overdue = !!inv?.asOf && monthsSince(inv.asOf) >= OVERDUE_AFTER_MONTHS;

  return (
    <Card className="lg:col-span-2">
      <CardContent>
        <dl className={FACTS_GRID}>
          <Fact
            label="Price"
            primary
            value={
              cost1 === cost2
                ? inrCompact(cost1)
                : `${inrCompact(cost1)} – ${inrCompact(cost2)}`
            }
            hint={
              perArea != null
                ? `≈ ₹${perArea.toLocaleString("en-IN")}/${short} (estimate)`
                : undefined
            }
            badge={
              perArea != null ? (
                <AreaPriceBadge id={p.id} perSqm={pricePerArea(p, "sqm")!} unit={unit} />
              ) : undefined
            }
          />
          <Fact label="Unit size" value={size} />
          <Fact
            label="Possession"
            value={possession ? fmtDate(possession.date) : "—"}
            hint={possession ? "RERA deadline" : undefined}
            badge={
              possession?.extended ? (
                <Badge variant="destructive">Extended</Badge>
              ) : undefined
            }
          />
          <Fact
            label="Construction"
            value={built != null ? `${Math.round(built * 10) / 10}%` : "—"}
            hint={built == null ? "Not available yet" : undefined}
            badge={
              ahead == null ? undefined : (
                <Badge variant={ahead ? "secondary" : "destructive"}>
                  {ahead ? "On schedule" : "Behind schedule"}
                </Badge>
              )
            }
          />
          <Fact
            label="Booked"
            value={sold != null ? `${sold}%` : "—"}
            hint={
              inv && sold != null
                ? `${inv.booked} of ${inv.total} units`
                : undefined
            }
          />
          <Fact
            label="RERA update"
            value={inv?.asOf ? formatAsOf(inv.asOf) : "—"}
            badge={
              overdue ? (
                <Badge variant="destructive">Over 2 years old</Badge>
              ) : undefined
            }
          />
        </dl>
      </CardContent>
    </Card>
  );
}

/** Only what a buyer should not miss. Nothing renders when all is well. */
function RegistrationCard({ basic }: { basic: ProjectBasic }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Registration</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-4">
          <Row label="Registration period">{basic.period ?? "—"}</Row>
          {basic.description && (
            <Row label="Description">{basic.description}</Row>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}

function RegNumber({ regNo }: { regNo: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(regNo);
      toast.success("RERA number copied");
    } catch {
      toast.error("Could not copy the RERA number");
    }
  };
  return (
    <div className="flex items-center gap-1">
      <span className="min-w-0 break-all font-mono text-xs">{regNo}</span>
      <Button
        variant="ghost"
        size="icon-xs"
        className="max-md:size-10"
        aria-label="Copy RERA number"
        onClick={copy}
      >
        <CopyIcon />
      </Button>
    </div>
  );
}

const TABS = ["summary", "progress", "cost", "promoters", "track", "documents"];

function Loaded({ basic, initialTab }: { basic: ProjectBasic; initialTab: string | null }) {
  const back = useBack("/search");
  const p = basic.project;
  const color = colorFor(p.projectType);
  const { auth, detail, refreshing, refreshFailed, retry } = useDetail(p);
  // Big projects mean hundreds of GujRERA requests, so say why it is taking a while.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!refreshing) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(timer);
  }, [refreshing]);
  const locked = auth === "signed-out";
  const [tab, setTabState] = useState(initialTab && TABS.includes(initialTab) ? initialTab : "summary");
  // In the URL, so a refresh or a shared link opens the same tab.
  const setTab = (next: string) => {
    setTabState(next);
    replaceParams({ tab: next === "summary" ? null : next });
  };
  // On a phone the tab list scrolls sideways: keep the open tab in view, and fade an edge that has more tabs past it.
  const tabList = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const measureTabs = () => {
    const l = tabList.current;
    if (!l) return;
    const start = l.scrollLeft > 1;
    const end = l.scrollLeft + l.clientWidth < l.scrollWidth - 1;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  };
  useEffect(() => {
    // Scroll the list only, never the page: scrollIntoView would also move the page to a list below the fold.
    const list = tabList.current;
    const active = list?.querySelector<HTMLElement>("[data-active]");
    if (list && active) {
      const l = list.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      if (a.left < l.left) list.scrollTo({ left: list.scrollLeft + a.left - l.left });
      else if (a.right > l.right) list.scrollTo({ left: list.scrollLeft + a.right - l.right });
    }
    measureTabs();
  }, [tab]);
  useEffect(() => {
    window.addEventListener("resize", measureTabs);
    return () => window.removeEventListener("resize", measureTabs);
  }, []);
  const tabFade = `linear-gradient(to right, ${edges.start ? "transparent, black 1.5rem" : "black"}, ${edges.end ? "black calc(100% - 1.5rem), transparent" : "black"})`;
  const loc = hasLocation(p) && !basic.badCoordinates ? p : null;
  return (
    <div className="flex w-full flex-col gap-4 p-4">
      <Button
        variant="ghost"
        size="sm"
        className="self-start max-md:h-10"
        // Opened directly (a shared link) there is nothing in the app to go back to.
        onClick={back}
      >
        <ArrowLeftIcon data-icon="inline-start" />
        Back
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-3 max-md:flex-col max-md:items-stretch">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold break-words max-md:text-xl">{p.name}</h1>
          <p className="text-sm text-muted-foreground">
            {basic.promoterId ? (
              <Link
                href={`/developers/${basic.promoterId}`}
                className="underline-offset-4 hover:text-foreground hover:underline max-md:inline-block max-md:py-2"
              >
                {p.promoter ?? "Developer profile"}
              </Link>
            ) : (
              (p.promoter ?? "Promoter not listed")
            )}
          </p>
          <RegNumber regNo={basic.regNo} />
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">
              <TypeDot color={color} />
              {p.projectType ?? "Unknown type"}
            </Badge>
            {basic.promoterType && (
              <Badge variant="secondary">{basic.promoterType}</Badge>
            )}
            <Badge variant="secondary">GujRERA</Badge>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <CompareButton projectId={p.id} className="max-md:h-10 max-md:flex-1" />
          <SaveButton projectId={p.id} labelled className="max-md:h-10 max-md:flex-1" />
        </div>
      </header>

      {(refreshing || refreshFailed) && (
        <p
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          {refreshing ? (
            <>
              <Loader2Icon className="size-3 animate-spin" />
              {slow
                ? "Fetching latest from GujRERA… Large projects can take a minute or two."
                : "Fetching latest from GujRERA…"}
            </>
          ) : (
            <>
              {detail
                ? `Could not refresh. Showing the copy saved on ${fmtDate(detail.fetchedAt)}.`
                : "Could not load this project’s details."}
              <Button variant="outline" size="xs" className="max-md:h-10" onClick={retry}>
                Retry
              </Button>
            </>
          )}
        </p>
      )}

      <Tabs value={tab} onValueChange={setTab} className="gap-0">
        {/* Six tabs do not fit a phone: the list scrolls sideways instead of squeezing the labels. */}
        <TabsList
          ref={tabList}
          onScroll={measureTabs}
          style={{ maskImage: tabFade }}
          className="w-full justify-start overflow-x-auto [scrollbar-width:none] sm:w-fit max-md:group-data-horizontal/tabs:h-12"
        >
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="progress">
            <span className="sm:hidden">Progress</span>
            <span className="max-sm:hidden">Progress & RERA</span>
          </TabsTrigger>
          <TabsTrigger value="cost">Cost</TabsTrigger>
          <TabsTrigger value="promoters">Promoters</TabsTrigger>
          <TabsTrigger value="track">
            <span className="sm:hidden">Record</span>
            <span className="max-sm:hidden">Track record</span>
          </TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>
        <TabsContent value="summary" className={PANEL}>
          <Hero
            basic={basic}
            detail={detail}
            photosPending={auth !== "signed-out" && detail === undefined}
            loc={loc}
          />
          <KeyFacts basic={basic} />
          <HealthCard
            className="lg:col-span-2"
            basic={basic}
            detail={detail}
            locked={locked}
            onOpenTab={setTab}
          />
          <CostPreview className="lg:col-span-2" basic={basic} onOpen={() => setTab("cost")} />
          <UnitsCard inv={basic.inventory ?? undefined} />
          {basic.promoterId && (
            <TrackRecordCard promoterId={basic.promoterId} onOpenTab={() => setTab("track")} />
          )}
          {locked ? <LoginPrompt /> : <SummaryExtras d={detail} />}

          {loc && <NearbyCard id={p.id} point={loc} />}

          <p className="text-xs text-muted-foreground lg:col-span-2">
            Source: Gujarat RERA public portal
          </p>
        </TabsContent>
        <TabsContent value="progress" className={PANEL}>
          {locked ? <LoginPrompt className="lg:col-span-2" /> : <ProgressTab d={detail} p={p} />}
        </TabsContent>
        <TabsContent value="cost" className={PANEL}>
          <CostCard className="lg:col-span-2" basic={basic} />
        </TabsContent>
        <TabsContent value="promoters" className={PANEL}>
          {locked ? <LoginPrompt className="lg:col-span-2" /> : <PromotersTab d={detail} />}
        </TabsContent>
        <TabsContent value="track" className={PANEL}>
          {locked ? (
            <LoginPrompt
              className="lg:col-span-2"
              description="GujRERA's track record of this developer, its partners and their other projects is available after you log in."
            />
          ) : (
            <TrackRecordTab promoterId={basic.promoterId} ready={auth === "signed-in"} />
          )}
        </TabsContent>
        <TabsContent value="documents" className={PANEL}>
          {locked ? <LoginPrompt /> : <DocumentsTab d={detail} />}
          <RegistrationCard basic={basic} />
          {!locked && detail && <BankCard d={detail} />}
        </TabsContent>
      </Tabs>
      {/* The page scrolls in <main>; this pins to its bottom while in view. */}
      <ScrollToTop />
    </div>
  );
}

/** The same shape as the Summary tab, so nothing jumps when the project arrives. */
function PageSkeleton() {
  return (
    <div
      className="flex w-full flex-col gap-4 p-4"
      aria-busy="true"
    >
      <span role="status" className="sr-only">
        Loading project…
      </span>
      <Skeleton className="h-7 w-20" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-2/3 max-w-md" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-6 w-72 max-w-full" />
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-16" />
          </div>
        </div>
        <Skeleton className="h-7 w-20" />
      </div>
      <div>
        <Skeleton className="h-8 w-full sm:w-96" />
        <div className={PANEL}>
          <div className="grid grid-cols-1 gap-4 lg:col-span-2 lg:grid-cols-5">
            <Skeleton className={cn("lg:col-span-3", MEDIA_HEIGHT)} />
            <div className="flex flex-col gap-2 lg:col-span-2">
              <Skeleton className={MEDIA_HEIGHT} />
              <Skeleton className="h-7 w-full" />
            </div>
          </div>
          <Card className="lg:col-span-2">
            <CardContent className={FACTS_GRID}>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-5 w-24 max-w-full" />
                  <Skeleton className="h-3.5 w-20" />
                </div>
              ))}
            </CardContent>
          </Card>
          <CardSkeleton rows={3} />
          <CardSkeleton rows={3} />
        </div>
      </div>
    </div>
  );
}

export default function ProjectDetails({ id, tab = null }: { id: number; tab?: string | null }) {
  const q = useQuery({
    ...trpc.rera.basic.queryOptions({ id }),
    staleTime: 5 * 60_000,
    retry: (count, error) => error.data?.code !== "NOT_FOUND" && count < 2,
  });
  if (q.isPending) return <PageSkeleton />;
  if (!q.data) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Project not available</EmptyTitle>
          <EmptyDescription>
            {q.error?.message ?? "This project could not be loaded."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button nativeButton={false} render={<Link href="/search" />}>
            Back to search
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  return <Loaded key={id} basic={q.data} initialTab={tab} />;
}
