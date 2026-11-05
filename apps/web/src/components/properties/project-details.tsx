"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { Progress, ProgressLabel, ProgressValue } from "@niveshghar/ui/components/progress";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@niveshghar/ui/components/tabs";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, ExternalLinkIcon, Loader2Icon } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { trpc } from "@/utils/trpc";

import {
  colorFor,
  formatAsOf,
  hasLocation,
  inr,
  inrCompact,
  monthsSince,
  pricePerArea,
  AREA_UNIT_INFO,
  formatArea,
  soldPercent,
  STALE_AFTER_MONTHS,
} from "./constants";
import { fmtDate, type ProjectDetail } from "./detail";
import { LoginPrompt, ProfileTab, ProgressTab, PromotersTab, SummaryExtras, useDetail } from "./detail-tabs";
// Nearby places card: switched off for now. Re-enable together with the line in the Summary tab below.
// import NearbyCard from "./nearby-card";
import { photoUrl } from "./photos";
import SaveButton from "./save-button";
import TypeDot from "./type-dot";
import { useAreaUnit } from "./use-area-unit";
import type { Inventory, ProjectBasic, Property } from "./types";

// Leaflet touches `window` at import time, so it must never render on the server.
const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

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

function Loaded({ basic }: { basic: ProjectBasic }) {
  const router = useRouter();
  const p = basic.project;
  const color = colorFor(p.projectType);
  const { auth, detail, refreshing, refreshFailed } = useDetail(p);
  const unit = useAreaUnit();
  const locked = auth === "signed-out";
  const loc = hasLocation(p) && !basic.badCoordinates ? p : null;
  // Cards of different heights: columns keep them tight instead of leaving gaps in a grid.
  const panel = "columns-1 gap-4 pt-4 lg:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid";
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        // Opened directly (a shared link) there is nothing to go back to.
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/map"))}
      >
        <ArrowLeftIcon data-icon="inline-start" />
        Back
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold">{p.name}</h1>
          <p className="text-sm text-muted-foreground">{p.promoter ?? "Promoter not listed"}</p>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">
              <TypeDot color={color} />
              {p.projectType ?? "Unknown type"}
            </Badge>
            {basic.promoterType && <Badge variant="secondary">{basic.promoterType}</Badge>}
            <Badge variant="secondary">GujRERA</Badge>
          </div>
        </div>
        <SaveButton projectId={p.id} labelled />
      </header>

      {(refreshing || (refreshFailed && detail)) && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-muted-foreground">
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

      <Tabs defaultValue="summary" className="gap-0">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="promoters">Promoters</TabsTrigger>
          <TabsTrigger value="progress">Progress & RERA</TabsTrigger>
        </TabsList>
        <TabsContent value="summary" className={panel}>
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
            {pricePerArea(p, unit) != null ? (
              <div className="flex items-center gap-2">
                <Badge>
                  ₹{pricePerArea(p, unit)!.toLocaleString("en-IN")} / {AREA_UNIT_INFO[unit].short}
                </Badge>
                <span className="text-xs text-muted-foreground">estimate</span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Price per {AREA_UNIT_INFO[unit].short} unavailable</span>
            )}
            <Separator />
            <dl className="grid grid-cols-2 gap-4">
              <Row label="Exact cost">{range(p.costRange[0], p.costRange[1], inr)}</Row>
              <Row label={`Unit area (${AREA_UNIT_INFO[unit].short})`}>
                {range(p.areaRange[0], p.areaRange[1], (n) => formatArea(n, unit, false))}
              </Row>
            </dl>
          </CardContent>
        </Card>

        <UnitsCard inv={basic.inventory ?? undefined} />

        {locked ? <LoginPrompt /> : <SummaryExtras d={detail} />}

        <Card>
          <CardHeader>
            <CardTitle>Location</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {loc ? (
              <div className="isolate h-56 overflow-hidden border">
                <LocationMap p={loc} polygon={basic.polygon} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No location data available for this project on GujRERA.</p>
            )}
            <dl className="flex flex-col gap-4">
              <Row label="Address">
                {p.address ?? "—"}
                {basic.pinCode ? ` – ${basic.pinCode}` : ""}
              </Row>
              {loc && (
                <Row label="Coordinates">
                  <span className="font-mono text-xs">
                    {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                  </span>
                </Row>
              )}
            </dl>
            {loc && (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lng}#map=18/${loc.lat}/${loc.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                <ExternalLinkIcon data-icon="inline-start" />
                Open in OpenStreetMap
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Nearby places: not needed for now. Uncomment (and the import above) to bring it back.
        {loc && <NearbyCard id={p.id} point={loc} />}
        */}

        <Card>
          <CardHeader>
            <CardTitle>Registration</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-4">
              <Row label="RERA number">
                <span className="break-all font-mono text-xs">{basic.regNo}</span>
              </Row>
              <Row label="Registration period">{basic.period ?? "—"}</Row>
              {basic.description && <Row label="Description">{basic.description}</Row>}
            </dl>
          </CardContent>
        </Card>

        <PhotosCard p={p} detail={detail} coverUid={basic.coverUid} />

        <p className="text-xs text-muted-foreground">Source: Gujarat RERA public portal</p>
        </TabsContent>
        <TabsContent value="profile" className={panel}>
          {locked ? <LoginPrompt /> : <ProfileTab d={detail} />}
        </TabsContent>
        <TabsContent value="promoters" className={panel}>
          {locked ? <LoginPrompt /> : <PromotersTab d={detail} />}
        </TabsContent>
        <TabsContent value="progress" className={panel}>
          {locked ? <LoginPrompt /> : <ProgressTab d={detail} p={p} />}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ProjectDetails({ id }: { id: number }) {
  const q = useQuery({
    ...trpc.rera.basic.queryOptions({ id }),
    staleTime: 5 * 60_000,
    retry: (count, error) => error.data?.code !== "NOT_FOUND" && count < 2,
  });
  if (q.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!q.data) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Project not available</EmptyTitle>
          <EmptyDescription>{q.error?.message ?? "This project could not be loaded."}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return <Loaded key={id} basic={q.data} />;
}
