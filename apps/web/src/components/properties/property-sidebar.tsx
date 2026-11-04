"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@niveshghar/ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";
import { Progress, ProgressLabel, ProgressValue } from "@niveshghar/ui/components/progress";
import { Label } from "@niveshghar/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@niveshghar/ui/components/radio-group";
import { ScrollArea } from "@niveshghar/ui/components/scroll-area";
import { Separator } from "@niveshghar/ui/components/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@niveshghar/ui/components/tabs";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useState } from "react";
import { ArrowLeftIcon, ExternalLinkIcon, Loader2Icon, MapPinIcon, SearchIcon, XIcon } from "lucide-react";

import {
  colorFor,
  colorForKey,
  formatAsOf,
  inr,
  type InventoryMap,
  type Recency,
  inrCompact,
  monthsSince,
  pricePerSqft,
  type SortKey,
  soldPercent,
  SORT_OPTIONS,
  STALE_AFTER_MONTHS,
  startingCost,
  TYPE_ORDER,
} from "./constants";
import {
  LoginPrompt,
  ProfileTab,
  ProgressTab,
  PromotersTab,
  SummaryExtras,
  useBasic,
  useDetail,
} from "./detail-tabs";
import { fmtDate, type ProjectDetail } from "./detail";
import { photoUrl } from "./photos";
import type { Inventory, Property } from "./types";

const LIST_LIMIT = 100;

function TypeDot({ color }: { color: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} />;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function range(a: number | null, b: number | null, fmt: (n: number | null) => string) {
  return a === b ? fmt(a) : `${fmt(a)} – ${fmt(b)}`;
}

function UnitsCard({ inv }: { inv: Inventory | undefined }) {
  if (!inv) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Units</CardTitle>
          <CardDescription>
            No unit data on GujRERA for this project. The promoter may not have filed a quarterly update.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  const sold = soldPercent(inv) ?? 0;
  const age = inv.asOf ? monthsSince(inv.asOf) : null;
  const stale = age != null && age >= STALE_AFTER_MONTHS;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Units</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          {inv.asOf ? `Updated on RERA: ${formatAsOf(inv.asOf)}` : "Update date not available"}
          {stale && <Badge variant="destructive">{Math.floor(age! / 12)}+ yr old</Badge>}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress value={sold}>
          <ProgressLabel>{sold}% booked</ProgressLabel>
          <ProgressValue>{() => `${inv.booked} of ${inv.total} units`}</ProgressValue>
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
              {inv.blocks.map((b) => (
                <li key={b.name} className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Block {b.name}</span>
                  <span className="tabular-nums">
                    {b.booked} booked · {b.unbooked} unbooked
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Booked units as reported by the promoter in their latest quarterly filing on GujRERA. Not live sales data.
        </p>
      </CardContent>
    </Card>
  );
}

function PhotosCard({
  p,
  detail,
  coverUid,
}: {
  p: Property;
  /** Site photos, signed-in users only. */
  detail: ProjectDetail | null | undefined;
  coverUid: string | null | undefined;
}) {
  const [broken, setBroken] = useState<Set<string>>(new Set());

  const all = detail?.photos?.length ? detail.photos : coverUid ? [coverUid] : [];
  const uids = all.filter((u) => !broken.has(u));
  const loading = detail === undefined && coverUid === undefined;
  if (!loading && uids.length === 0) return null; // no photos: hide the card

  return (
    <Card>
      <CardHeader>
        <CardTitle>Photos</CardTitle>
        <CardDescription>From the promoter's GujRERA filing</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="aspect-[4/3] w-full" />
            <Skeleton className="aspect-[4/3] w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {uids.map((u, i) => (
              <a
                key={u}
                href={photoUrl(u)}
                target="_blank"
                rel="noreferrer"
                className={`block overflow-hidden border bg-muted ${i === 0 && uids.length % 2 === 1 ? "col-span-2" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl(u)}
                  alt={`${p.name} photo ${i + 1}`}
                  loading="lazy"
                  className="aspect-[4/3] size-full object-cover"
                  onError={() => setBroken((b) => new Set(b).add(u))}
                />
              </a>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PropertyDetails({
  p,
  inventory,
  onBack,
}: {
  p: Property;
  inventory: Inventory | undefined;
  onBack: () => void;
}) {
  const color = colorFor(p.projectType);
  const { auth, detail, refreshing, refreshFailed } = useDetail(p);
  const basic = useBasic(p);
  const locked = auth === "signed-out";
  const panel = "flex flex-col gap-4 p-3";
  return (
    <Tabs key={p.id} defaultValue="summary" className="min-h-0 flex-1 gap-0">
      <div className="flex flex-col gap-2 p-3">
        <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back to results
        </Button>
        <TabsList className="w-full">
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="promoters">Promoters</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
        </TabsList>
      </div>
      {(refreshing || (refreshFailed && detail)) && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 px-3 pb-2 text-xs text-muted-foreground">
          {refreshing ? (
            <>
              <Loader2Icon className="size-3 animate-spin" />
              Fetching latest from GujRERA…
            </>
          ) : (
            `Could not refresh. Showing the copy saved on ${fmtDate(detail?.fetchedAt)}.`
          )}
        </p>
      )}
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        <TabsContent value="profile" className={panel}>
          {locked ? <LoginPrompt /> : <ProfileTab d={detail} />}
        </TabsContent>
        <TabsContent value="promoters" className={panel}>
          {locked ? <LoginPrompt /> : <PromotersTab d={detail} />}
        </TabsContent>
        <TabsContent value="progress" className={panel}>
          {locked ? <LoginPrompt /> : <ProgressTab d={detail} p={p} />}
        </TabsContent>
        <TabsContent value="summary" className={panel}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{p.name}</CardTitle>
              <CardDescription>{p.promoter ?? "Promoter not listed"}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              <Badge variant="outline">
                <TypeDot color={color} />
                {p.projectType ?? "Unknown type"}
              </Badge>
              {basic?.promoterType && <Badge variant="secondary">{basic.promoterType}</Badge>}
              <Badge variant="secondary">GujRERA</Badge>
            </CardContent>
          </Card>

          <Card className="bg-primary/5 ring-primary/30">
            <CardHeader>
              <CardDescription>Unit cost</CardDescription>
              <CardTitle className="text-2xl font-semibold text-primary">
                {p.costRange[0] === p.costRange[1]
                  ? inrCompact(p.costRange[0])
                  : `${inrCompact(p.costRange[0])} – ${inrCompact(p.costRange[1])}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {pricePerSqft(p) != null ? (
                <div className="flex items-center gap-2">
                  <Badge>₹{pricePerSqft(p)!.toLocaleString("en-IN")} / sq ft</Badge>
                  <span className="text-xs text-muted-foreground">estimate</span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Price per sq ft unavailable</span>
              )}
              <Separator />
              <dl className="grid grid-cols-2 gap-4">
                <Row label="Exact cost">{range(p.costRange[0], p.costRange[1], inr)}</Row>
                <Row label="Unit area (m²)">
                  {range(p.areaRange[0], p.areaRange[1], (n) => (n == null ? "—" : String(n)))}
                </Row>
              </dl>
            </CardContent>
          </Card>

          <UnitsCard inv={basic?.inventory ?? inventory} />

          {locked ? <LoginPrompt /> : <SummaryExtras d={detail} />}

          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="flex flex-col gap-4">
                <Row label="Address">
                  {p.address ?? "—"}
                  {basic?.pinCode ? ` – ${basic.pinCode}` : ""}
                </Row>
                <Row label="Coordinates">
                  <span className="font-mono text-xs">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </span>
                </Row>
              </dl>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                <ExternalLinkIcon data-icon="inline-start" />
                Open in OpenStreetMap
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registration</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-4">
                <Row label="RERA number">
                  <span className="break-all font-mono text-xs">{basic?.regNo ?? "…"}</span>
                </Row>
                <Row label="Registration period">{basic ? (basic.period ?? "—") : "…"}</Row>
                {basic?.description && <Row label="Description">{basic.description}</Row>}
              </dl>
            </CardContent>
          </Card>

          <PhotosCard p={p} detail={detail} coverUid={basic ? basic.coverUid : undefined} />

          <p className="text-xs text-muted-foreground">Source: Gujarat RERA public portal</p>
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

type Props = {
  loading: boolean;
  /** A new map view or filter is being loaded; the previous results stay on screen meanwhile. */
  fetching: boolean;
  error: string | null;
  query: string;
  onQueryChange: (q: string) => void;
  sort: SortKey;
  onSortChange: (s: SortKey) => void;
  recency: Recency;
  onRecencyChange: (r: Recency) => void;
  recentCount: number;
  hideFullyBooked: boolean;
  onHideFullyBookedChange: (v: boolean) => void;
  fullyBookedCount: number;
  collapsed: boolean;
  inventory: InventoryMap;
  results: Property[];
  total: number;
  flaggedCount: number;
  counts: Map<string, number>;
  hiddenTypes: Set<string>;
  onToggleType: (type: string) => void;
  selected: Property | null;
  onSelect: (p: Property | null) => void;
};

export default function PropertySidebar(props: Props) {
  const { loading, error, query, results, total, flaggedCount, counts, hiddenTypes, selected } = props;

  return (
    <aside
      className={`h-full w-96 max-w-[45%] shrink-0 flex-col border-r bg-background ${props.collapsed ? "hidden" : "flex"}`}
    >
      {selected ? (
        <PropertyDetails p={selected} inventory={props.inventory[selected.id]} onBack={() => props.onSelect(null)} />
      ) : (
        <>
          <div className="flex flex-col gap-3 p-3">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                onChange={(e) => props.onQueryChange(e.target.value)}
                placeholder="Search project, promoter, address, RERA no."
                aria-label="Search projects"
              />
              {query && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => props.onQueryChange("")}>
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <div className="flex flex-wrap gap-1.5">
              {TYPE_ORDER.filter((t) => counts.has(t)).map((t) => {
                const off = hiddenTypes.has(t);
                return (
                  <Button
                    key={t}
                    variant={off ? "ghost" : "outline"}
                    size="xs"
                    aria-pressed={!off}
                    onClick={() => props.onToggleType(t)}
                    className={off ? "text-muted-foreground line-through" : undefined}
                  >
                    <TypeDot color={colorForKey(t)} />
                    {t}
                    <span className="text-muted-foreground">{counts.get(t)}</span>
                  </Button>
                );
              })}
            </div>

            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox
                checked={props.hideFullyBooked}
                onCheckedChange={(v) => props.onHideFullyBookedChange(v === true)}
              />
              Hide fully booked projects
              <span className="text-muted-foreground">{props.fullyBookedCount}</span>
            </Label>

            <RadioGroup
              value={props.recency}
              onValueChange={(v) => props.onRecencyChange(v as Recency)}
              aria-label="Data freshness"
              className="gap-2"
            >
              <Label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="all" />
                All projects
              </Label>
              <Label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="recent" />
                Only up to date (updated on RERA in 2025–2026)
                <span className="text-muted-foreground">{props.recentCount}</span>
              </Label>
            </RadioGroup>

            <Select
              value={props.sort}
              onValueChange={(v) => props.onSortChange(v as SortKey)}
              items={SORT_OPTIONS}
            >
              <SelectTrigger className="w-full" aria-label="Sort projects">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <p className="text-xs text-muted-foreground">
              {error
                ? `Failed to load data: ${error}`
                : loading
                  ? "Loading projects…"
                  : `${results.length} of ${total} ${query.trim() ? "matching" : "in this map view"}${props.fetching ? " · updating…" : ""}`}
              {flaggedCount > 0 && ` · ${flaggedCount} not plotted (invalid coordinates)`}
            </p>
          </div>
          <Separator />
          <ScrollArea className="min-h-0 flex-1">
            {loading ? (
              <div className="flex flex-col gap-2 p-3">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No projects found</EmptyTitle>
                  <EmptyDescription>Try a different search or turn a property type back on.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col">
                {results.slice(0, LIST_LIMIT).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => props.onSelect(p)}
                      className="flex w-full flex-col gap-1 border-b px-3 py-2.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    >
                      <span className="flex items-center gap-2">
                        <TypeDot color={colorFor(p.projectType)} />
                        <span className="truncate text-sm font-medium">{p.name}</span>
                      </span>
                      <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPinIcon className="size-3 shrink-0" />
                        <span className="truncate">{p.address ?? "No address"}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="font-semibold text-primary">
                          {startingCost(p) == null
                            ? "Price n/a"
                            : p.costRange[0] === p.costRange[1]
                              ? inrCompact(p.costRange[0])
                              : `${inrCompact(startingCost(p))} – ${inrCompact(Math.max(...p.costRange.map((c) => c ?? 0)))}`}
                        </Badge>
                        {soldPercent(props.inventory[p.id]) != null && (
                          <Badge variant="outline">{soldPercent(props.inventory[p.id])}% sold</Badge>
                        )}
                        {pricePerSqft(p) != null && (
                          <Badge variant="outline">₹{pricePerSqft(p)!.toLocaleString("en-IN")}/sq ft</Badge>
                        )}
                        <span className="truncate text-xs text-muted-foreground">{p.promoter ?? "—"}</span>
                      </span>
                    </button>
                  </li>
                ))}
                {results.length > LIST_LIMIT && (
                  <li className="p-3 text-center text-xs text-muted-foreground">
                    Showing first {LIST_LIMIT}. Search to narrow down.
                  </li>
                )}
              </ul>
            )}
          </ScrollArea>
        </>
      )}
    </aside>
  );
}
