"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useBack } from "@/lib/back";
import { LoadError } from "@/components/load-error";
import { useState } from "react";

import { boundsOf, fitView } from "@/components/map/geo";
import MapCanvas from "@/components/map/map-canvas";
import { colorFor } from "@/components/properties/constants";
import { fmtDate } from "@/components/properties/detail";
import { DeclaredFacts, PreviousProjectLine } from "@/components/properties/detail-tabs";
import ProjectRow from "@/components/properties/project-row";
import { ScrollToTop } from "@/components/scroll-to-top";
import { trpc } from "@/utils/trpc";

import { RecordGrid } from "./developer-record";

/** Earlier projects can run to hundreds: this many until asked for all. */
const PREVIOUS_SHOWN = 8;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/**
 * A developer's page: firm details from GujRERA, the delivery record across its projects, the projects on a
 * map and in a list, and the earlier projects it declared. The map is OpenStreetMap: free, and a profile
 * visit should not cost a Google map load.
 */
export default function DeveloperProfile({ id }: { id: number }) {
  const router = useRouter();
  const back = useBack("/developers");
  const [allPrevious, setAllPrevious] = useState(false);
  const q = useQuery({
    ...trpc.developer.get.queryOptions({ id }),
    staleTime: 5 * 60_000,
    retry: (count, error) => error.data?.code !== "NOT_FOUND" && count < 2,
  });

  if (q.isPending) {
    return (
      <div className="flex w-full flex-col gap-4 p-4" aria-hidden>
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  // A failed load can be retried; a developer that does not exist cannot.
  if (q.isError && q.error.data?.code !== "NOT_FOUND") {
    return (
      <div className="p-4">
        <LoadError message="Could not load this developer." onRetry={() => void q.refetch()} retrying={q.isFetching} />
      </div>
    );
  }
  if (!q.data) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyTitle>Developer not available</EmptyTitle>
          <EmptyDescription>This developer is not in our records.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button nativeButton={false} render={<Link href="/developers" />}>
            All developers
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const d = q.data;
  const located = d.projects.filter(
    (p): p is typeof p & { lat: number; lng: number } => p.lat != null && p.lng != null,
  );
  const previous = allPrevious ? d.previousProjects : d.previousProjects.slice(0, PREVIOUS_SHOWN);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex w-full flex-col gap-4 p-4 max-md:pb-8">
        <Button
          variant="ghost"
          size="sm"
          className="self-start max-md:h-10"
          onClick={back}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Back
        </Button>

        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold break-words max-md:text-xl">{d.name}</h1>
          <div className="flex flex-wrap gap-1.5">
            {d.type && <Badge variant="outline">{d.type}</Badge>}
            {d.status && <Badge variant="secondary">{d.status === "REGISTERED" ? "Registered" : d.status}</Badge>}
            <Badge variant="secondary">GujRERA</Badge>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1 sm:grid-cols-4">
            <Fact label="Incorporated">{fmtDate(d.incorporatedOn)}</Fact>
            <Fact label="Registered with RERA">{fmtDate(d.registeredOn)}</Fact>
            <div className="col-span-2">
              <Fact label="Registered address">{d.address ?? "—"}</Fact>
            </div>
          </dl>
          <DeclaredFacts p={d.declared} />
        </header>

        <section className="flex flex-col gap-2" aria-labelledby="record">
          <div className="flex flex-col gap-0.5">
            <h2 id="record" className="text-sm font-medium">
              Delivery record
            </h2>
            <p className="text-xs text-muted-foreground">
              From this developer's GujRERA filings. Progress and filings are known only for projects someone has
              opened, so each figure says how many projects it covers.
            </p>
          </div>
          <RecordGrid record={d.record} />
        </section>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_24rem]">
          <section className="flex min-w-0 flex-col gap-2" aria-labelledby="projects">
            <h2 id="projects" className="text-sm font-medium">
              Projects on GujRERA · {d.projects.length}
            </h2>
            {d.projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No projects linked yet.</p>
            ) : (
              <ul className="flex flex-col border border-b-0">
                {d.projects.map((p) => (
                  <ProjectRow key={p.id} p={p} inventory={d.inventory[p.id]} />
                ))}
              </ul>
            )}
          </section>

          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4">
            {located.length > 0 && (
              <div className="isolate h-72 overflow-hidden border">
                <MapCanvas
                  provider="leaflet"
                  start={{ center: { lat: located[0]!.lat, lng: located[0]!.lng }, zoom: 13 }}
                  scrollZoom={false}
                  markers={located.map((p) => ({
                    id: String(p.id),
                    lat: p.lat,
                    lng: p.lng,
                    color: colorFor(p.projectType),
                    kind: "dot" as const,
                  }))}
                  onMarkerClick={(markerId) => router.push(`/projects/${markerId}`)}
                  onReady={(camera) => {
                    if (located.length < 2) return;
                    const { center, zoom } = fitView(boundsOf(located), camera.getSize(), 32, 16);
                    camera.setView(center, zoom);
                  }}
                />
              </div>
            )}

            {d.previousProjects.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Earlier projects</CardTitle>
                  <CardDescription>As declared by the developer when registering. Not verified.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <ul className="flex flex-col divide-y">
                    {previous.map((p, i) => (
                      <li key={`${p.name}-${i}`} className="flex min-w-0 flex-col gap-0.5 py-2 text-sm first:pt-0">
                        <PreviousProjectLine x={p} />
                      </li>
                    ))}
                  </ul>
                  {d.previousProjects.length > PREVIOUS_SHOWN && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="self-start max-md:h-10"
                      aria-expanded={allPrevious}
                      onClick={() => setAllPrevious(!allPrevious)}
                    >
                      {allPrevious ? "Show fewer" : `Show all ${d.previousProjects.length}`}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </aside>
        </div>

        <p className="text-xs text-muted-foreground">Source: Gujarat RERA public portal</p>
      </div>
      <ScrollToTop />
    </div>
  );
}
