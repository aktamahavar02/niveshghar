"use client";
import { ScrollX } from "@/components/scroll-x";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@niveshghar/ui/components/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQueries, useQuery } from "@tanstack/react-query";
import { PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { loginHref } from "@/lib/login-redirect";

import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

import {
  AREA_UNIT_INFO,
  formatArea,
  formatAsOf,
  inrCompact,
  MAX_COMPARED,
  monthsSince,
  OVERDUE_AFTER_MONTHS,
  pricePerArea,
  soldPercent,
} from "./constants";
import { fmtDate, filingSummary, type ProjectDetail } from "./detail";
import { setCompareList, useCompareList } from "./compare-list";
import { useDetail } from "./detail-tabs";
import { Photo } from "./photo";
import { photoUrl } from "./photos";
import type { ProjectBasic, Property } from "./types";
import { useAreaUnit } from "./use-area-unit";

/** Same as opening the project: fetches its details from GujRERA if our copy is missing or old. */
/** A cover from GujRERA, or a plain panel when there is none or it fails to load. */
function Cover({ uid }: { uid: string | null | undefined }) {
  const [failed, setFailed] = useState(false);
  if (!uid || failed) return <div className="aspect-video w-full border bg-muted" />;
  return (
    <div className="aspect-video w-full border bg-muted">
      <Photo key={uid} src={photoUrl(uid)} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
    </div>
  );
}

function RefreshDetail({ p }: { p: Property }) {
  useDetail(p);
  return null;
}

function Row({ label, cells }: { label: string; cells: React.ReactNode[] }) {
  return (
    <tr className="border-t align-top">
      <th scope="row" className="sticky left-0 z-10 w-36 bg-background p-3 text-left max-md:w-24 max-md:min-w-24 max-md:p-2 text-xs font-normal text-muted-foreground">
        {label}
      </th>
      {cells.map((cell, i) => (
        <td key={i} className="min-w-52 p-3 text-sm max-md:min-w-40 max-md:p-2">
          {cell}
        </td>
      ))}
    </tr>
  );
}

/** Marks the lowest value, once at least two projects can be compared on it. */
function lowestOf(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v != null);
  return new Set(known).size >= 2 ? Math.min(...known) : null;
}

const NOT_AVAILABLE = <span className="text-muted-foreground">—</span>;

export default function CompareProjects({ ids }: { ids: number[] }) {
  const router = useRouter();
  const unit = useAreaUnit();
  const { short } = AREA_UNIT_INFO[unit];
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = !!session;

  const basics = useQueries({
    queries: ids.map((id) => ({
      ...trpc.rera.basic.queryOptions({ id }),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });
  const details = useQueries({
    queries: ids.map((id) => ({
      ...trpc.rera.detail.queryOptions({ id }),
      enabled: signedIn,
      staleTime: 5 * 60_000,
      retry: 1,
    })),
  });
  const saved = useQuery({ ...trpc.rera.saved.queryOptions(), enabled: signedIn });

  const remembered = useCompareList();
  // After a removal, focus the next remove button (or the page heading), since the pressed one is gone.
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    if (refocus.current == null) return;
    const buttons = document.querySelectorAll<HTMLElement>("[data-remove-compare]");
    const target = buttons[Math.min(refocus.current, buttons.length - 1)] ?? document.querySelector<HTMLElement>("main h1");
    refocus.current = null;
    target?.focus();
    // Keyed on the ids as text: the array is new on every render, and only the URL changing means it is done.
  }, [ids.join(",")]);
  const go = (next: number[]) => {
    setCompareList(next);
    router.replace(next.length ? `/compare?ids=${next.join(",")}` : "/compare");
  };
  // A link naming projects becomes the remembered list. With none named, open the remembered list.
  const urlIds = ids.join(",");
  useEffect(() => {
    if (urlIds) setCompareList(urlIds.split(",").map(Number));
  }, [urlIds]);
  useEffect(() => {
    if (!urlIds && remembered.length) router.replace(`/compare?ids=${remembered.join(",")}`);
  }, [urlIds, remembered, router]);
  const choices = (saved.data?.markers ?? []).filter((p) => !ids.includes(p.id));
  const projects: (ProjectBasic | undefined)[] = basics.map((q) => q.data);

  const addButton = ids.length < MAX_COMPARED && signedIn && choices.length > 0 && (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="max-md:h-10" />}>
        <PlusIcon data-icon="inline-start" />
        Add saved project
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 w-72 overflow-y-auto">
        <DropdownMenuGroup>
          {choices.map((p) => (
            <DropdownMenuItem key={p.id} onClick={() => go([...ids, p.id])}>
              <span className="truncate">{p.name}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /** One table row, taking a value from each project. Still-loading columns show a placeholder. */
  const row = (label: string, value: (b: ProjectBasic, i: number) => React.ReactNode) => (
    <Row
      label={label}
      cells={ids.map((_, i) => {
        const b = projects[i];
        if (b) return value(b, i);
        return basics[i]?.isPending ? <Skeleton className="h-5 w-24" /> : NOT_AVAILABLE;
      })}
    />
  );

  const filingCell = (q: (typeof details)[number] | undefined, show: (d: ProjectDetail) => React.ReactNode) => {
    const d = q?.data?.detail;
    if (!signedIn) {
      return sessionPending ? (
        <Skeleton className="h-5 w-24" />
      ) : (
        <Link href={loginHref(ids.length ? `/compare?ids=${ids.join(",")}` : "/compare")} className="relative text-xs text-primary underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-3.5 hover:underline">
          Log in to see
        </Link>
      );
    }
    if (q?.isPending) return <Skeleton className="h-5 w-24" />;
    if (d) return show(d);
    // A failed load is not the same as no filings yet, and it can be tried again.
    if (q?.isError) {
      return (
        <span className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
          Could not load
          <Button variant="link" size="xs" className="h-auto p-0" disabled={q.isFetching} onClick={() => void q.refetch()}>
            Retry
          </Button>
        </span>
      );
    }
    return <span className="text-muted-foreground">Not available yet</span>;
  };

  const rates = projects.map((b) => (b ? pricePerArea(b.project, unit) : null));
  const lowestRate = lowestOf(rates);
  const lowestCost = lowestOf(projects.map((b) => b?.project.costRange[0] ?? null));

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex w-full flex-col gap-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 tabIndex={-1} className="text-2xl font-semibold outline-none">Compare projects</h1>
            <p className="text-sm text-muted-foreground">Up to {MAX_COMPARED} projects side by side, from GujRERA filings.</p>
          </div>
          {addButton}
        </div>

        {ids.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>No projects to compare yet</EmptyTitle>
              <EmptyDescription>
                {`Press Compare on any project, on the map or its page, to add it here. Up to ${MAX_COMPARED} at a time.`}
                {signedIn && choices.length > 0 && " Or use Add saved project above."}
              </EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/search" />}>
              Find projects
            </Button>
          </Empty>
        ) : (
          <ScrollX pad="6rem">
            {signedIn && projects.map((b) => b && <RefreshDetail key={b.project.id} p={b.project} />)}
            {/* Figures in every column line up digit for digit. */}
            <table className="w-full border-collapse tabular-nums">
              <thead>
                <tr className="align-top">
                  <td className="sticky left-0 z-10 w-36 bg-background p-3 max-md:w-24 max-md:min-w-24 max-md:p-2" />
                  {ids.map((id, i) => {
                    const b = projects[i];
                    return (
                      <th
                        key={id}
                        scope="col"
                        // Equal columns, so names and photos line up whatever their content.
                        style={{ width: `${100 / ids.length}%` }}
                        className="min-w-52 snap-start p-3 text-left font-normal max-md:min-w-40 max-md:p-2"
                      >
                        <div className="flex flex-col gap-2">
                          <Cover key={b?.coverUid} uid={b?.coverUid} />
                          <div className="flex items-start justify-between gap-2">
                            {b ? (
                              <Link href={`/projects/${id}`} className="min-w-0 text-sm font-medium underline-offset-4 hover:underline">
                                {b.project.name}
                              </Link>
                            ) : basics[i]?.isPending ? (
                              <Skeleton className="h-5 w-32" />
                            ) : (
                              <span className="text-sm text-muted-foreground">Project not available</span>
                            )}
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              className="max-md:size-10"
                              aria-label={`Remove ${b?.project.name ?? "project"} from comparison`}
                              data-remove-compare
                              onClick={() => {
                                refocus.current = i;
                                const before = ids;
                                go(ids.filter((x) => x !== id));
                                toast(`Removed ${b?.project.name ?? "project"} from comparison`, {
                                  action: { label: "Undo", onClick: () => go(before) },
                                });
                              }}
                            >
                              <XIcon />
                            </Button>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {row("Promoter", (b) => b.project.promoter ?? NOT_AVAILABLE)}
                {row("Type", (b) => b.project.projectType ?? NOT_AVAILABLE)}
                {row("Price", (b) => {
                  const [low, high] = b.project.costRange;
                  return (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {low === high ? inrCompact(low) : `${inrCompact(low)} – ${inrCompact(high)}`}
                      {low != null && low === lowestCost && <Badge variant="secondary">Lowest</Badge>}
                    </span>
                  );
                })}
                {row(`₹ per ${short} (estimate)`, (_, i) =>
                  rates[i] == null ? (
                    NOT_AVAILABLE
                  ) : (
                    <span className="flex flex-wrap items-center gap-1.5">
                      ≈ ₹{rates[i].toLocaleString("en-IN")}
                      {rates[i] === lowestRate && <Badge variant="secondary">Lowest</Badge>}
                    </span>
                  ),
                )}
                {row("Unit size", (b) => {
                  const [low, high] = b.project.areaRange;
                  if (low == null && high == null) return NOT_AVAILABLE;
                  return low === high ? formatArea(low, unit) : `${formatArea(low, unit, false)} – ${formatArea(high, unit)}`;
                })}
                {row("Possession (RERA deadline)", (b) =>
                  b.possession ? (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {fmtDate(b.possession.date)}
                      {b.possession.extended && <Badge variant="destructive">Extended</Badge>}
                    </span>
                  ) : (
                    NOT_AVAILABLE
                  ),
                )}
                {row("Construction", (b) => {
                  const built = b.progress?.overall ?? null;
                  const elapsed = b.progress?.timeElapsed ?? null;
                  if (built == null) return <span className="text-muted-foreground">Not available yet</span>;
                  return (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {Math.round(built * 10) / 10}%
                      {elapsed != null && (
                        <Badge variant={built >= elapsed ? "secondary" : "destructive"}>
                          {built >= elapsed ? "On schedule" : "Behind schedule"}
                        </Badge>
                      )}
                    </span>
                  );
                })}
                {row("Booked", (b) => {
                  const inv = b.inventory ?? undefined;
                  const sold = soldPercent(inv);
                  return inv && sold != null ? `${sold}% (${inv.booked} of ${inv.total} units)` : NOT_AVAILABLE;
                })}
                {row("RERA update", (b) => {
                  const asOf = b.inventory?.asOf;
                  if (!asOf) return NOT_AVAILABLE;
                  return (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {formatAsOf(asOf)}
                      {monthsSince(asOf) >= OVERDUE_AFTER_MONTHS && <Badge variant="destructive">Over 2 years old</Badge>}
                    </span>
                  );
                })}
                {row("Quarterly filings", (_, i) =>
                  filingCell(details[i], (d) => {
                    const f = filingSummary(d);
                    return (
                      <span className="flex flex-wrap items-center gap-1.5">
                        {f.filed} of {f.due} filed
                        {f.overdue > 0 && <Badge variant="destructive">{f.overdue} overdue</Badge>}
                      </span>
                    );
                  }),
                )}
                {row("Annual filings", (_, i) =>
                  filingCell(details[i], (d) => `${filingSummary(d).annual} filed`),
                )}
                {row("Address", (b) => b.project.address ?? NOT_AVAILABLE)}
                {row("RERA number", (b) => <span className="break-all font-mono text-xs">{b.regNo}</span>)}
              </tbody>
            </table>
          </ScrollX>
        )}

        {ids.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Source: Gujarat RERA public portal. Prices and ₹ per {short} are estimates from filed ranges, not quotes.
          </p>
        )}
      </div>
    </div>
  );
}
