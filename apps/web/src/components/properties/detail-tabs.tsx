"use client";
import { fetchDetail } from "@niveshghar/api/rera/detail-fetch";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@niveshghar/ui/components/card";
import { Progress } from "@niveshghar/ui/components/progress";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { CheckIcon, DownloadIcon, FileTextIcon, LogInIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import type { AreaUnit } from "@niveshghar/api/preferences";

import { formatArea, inrCompact } from "./constants";
import { useAreaUnit } from "./use-area-unit";
import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";

import { filingSummary, fmtDate, toDate, type ProjectDetail, type Quarter } from "./detail";
import { photoUrl } from "./photos";
import type { Property } from "./types";

export type DetailState = {
  auth: "pending" | "signed-in" | "signed-out";
  /** `undefined` while loading, `null` if there is no copy and none could be fetched. */
  detail: ProjectDetail | null | undefined;
  /** The browser is fetching from GujRERA right now. */
  refreshing: boolean;
  /** The last fetch from GujRERA failed: with a saved copy, that copy is shown. */
  refreshFailed: boolean;
  /** Try GujRERA again after a failure. */
  retry: () => void;
};

/**
 * The full project view, for signed-in users only. The server returns its saved copy and says whether it
 * is due. If so, this browser fetches from GujRERA (the server cannot reach it) and submits the result,
 * so everyone else gets the fresh copy for the next week.
 */
export function useDetail(p: Property): DetailState {
  const { data: session, isPending } = authClient.useSession();
  const signedIn = !!session;
  const view = useQuery({
    ...trpc.rera.detail.queryOptions({ id: p.id }),
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const refresh = useQuery({
    queryKey: ["rera-refresh", p.id],
    enabled: signedIn && !!view.data?.needsRefresh,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const data = await fetchDetail(p.id, null);
      if (!data)
        throw new Error(
          "Could not reach GujRERA for the latest project details",
        );
      const { outcome } = await trpcClient.rera.submitDetail.mutate({
        id: p.id,
        data,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: trpc.rera.detail.queryKey({ id: p.id }),
        }),
        queryClient.invalidateQueries({
          queryKey: trpc.rera.basic.queryKey({ id: p.id }),
        }),
      ]);
      return outcome;
    },
  });

  if (isPending)
    return {
      auth: "pending",
      detail: undefined,
      refreshing: false,
      refreshFailed: false,
      retry: () => {},
    };
  // Cached data may outlive a sign-out, so never read it unless signed in.
  if (!signedIn)
    return {
      auth: "signed-out",
      detail: undefined,
      refreshing: false,
      refreshFailed: false,
      retry: () => {},
    };

  const saved = view.data?.detail ?? null;
  const fetching =
    view.isPending || (!!view.data?.needsRefresh && refresh.isFetching);
  return {
    auth: "signed-in",
    detail: saved ?? (fetching ? undefined : null),
    refreshing: refresh.isFetching || (view.isError && view.isFetching),
    // Loading the saved copy can fail too; it then needs the same Retry as a failed GujRERA fetch.
    refreshFailed: refresh.isError || (view.isError && !view.isFetching),
    retry: () => void (view.isError ? view.refetch() : refresh.refetch()),
  };
}

export function LoginPrompt({
  className,
  title = "Log in to see more details",
  description = "Stage-wise progress, RERA compliance, promoter, documents and unit-wise booking are available after you log in.",
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button size="sm" nativeButton={false} render={<Link href={loginHref(pathname)} />}>
          <LogInIcon data-icon="inline-start" />
          Log in
        </Button>
      </CardContent>
    </Card>
  );
}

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

const pct = (n: number | null) =>
  n == null ? "—" : `${Math.round(n * 10) / 10}%`;

/** Placeholder for one card. It is a single grid item, so it lines up with the real cards around it. */
export function CardSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <Card className={className} aria-hidden>
      <CardHeader>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3.5 w-48 max-w-full" />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </CardContent>
    </Card>
  );
}

function Unavailable() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Details unavailable</CardTitle>
        <CardDescription>
          GujRERA did not return the full project view. Use Retry at the top of the page, or try again later.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function FileLink({
  uid,
  children,
}: {
  uid: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={photoUrl(uid)}
      target="_blank"
      rel="noreferrer"
      // GujRERA serves these as downloads, so say so rather than promise a preview.
      title="Downloads the file from GujRERA"
      className="inline-flex items-center gap-1 text-xs text-primary underline-offset-4 hover:underline max-md:min-h-10"
    >
      <FileTextIcon className="size-3" />
      {children}
      <DownloadIcon className="size-3" aria-hidden />
    </a>
  );
}

/* ------------------------------------------------------------------ Summary */

export function SummaryExtras({ d }: { d: ProjectDetail | null | undefined }) {
  const unit = useAreaUnit();
  if (d === undefined) {
    return (
      <>
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} className="lg:col-span-2" />
      </>
    );
  }
  if (d === null) return null;
  const hasAmenities = d.amenities.length > 0;
  return (
    <>
      {hasAmenities && (
        <Card>
          <CardHeader>
            <CardTitle>Common amenities</CardTitle>
            <CardDescription>Declared by the promoter</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {d.amenities.map((a) => (
              <Badge key={a.label} variant="secondary">
                {a.label}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {/* With amenities the row above is full, so this one takes a row of its own. */}
      <Card className={cn(hasAmenities && "lg:col-span-2")}>
        <CardHeader>
          <CardTitle>Project details</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-1.5">
            {d.status && <Badge variant="secondary">{d.status}</Badge>}
            {d.affordable === "YES" && (
              <Badge variant="outline">Affordable housing</Badge>
            )}
            {d.authority && (
              <Badge variant="outline">Plan: {d.authority}</Badge>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl
            className={cn(
              "grid grid-cols-2 gap-4",
              hasAmenities && "lg:grid-cols-4",
            )}
          >
            <Row label="Start date">{fmtDate(d.start)}</Row>
            <Row label="End date">{fmtDate(d.end)}</Row>
            {d.extendedEnd && (
              <Row label="Extended end date">{fmtDate(d.extendedEnd)}</Row>
            )}
            <Row label="Land area">{formatArea(d.land.total, unit)}</Row>
            <Row label="Open area">{formatArea(d.land.open, unit)}</Row>
            <Row label="Covered area">{formatArea(d.land.covered, unit)}</Row>
            <Row label="Total carpet area">
              {formatArea(d.land.carpet, unit)}
            </Row>
            <Row label="Blocks">{d.blockCount ?? "—"}</Row>
            <Row label="Covered parking">{d.coveredParking ?? "—"}</Row>
            {d.parking.coveredM2 != null && (
              <Row label="Covered parking area">{formatArea(d.parking.coveredM2, unit)}</Row>
            )}
            {d.parking.openM2 != null && (
              <Row label="Open parking area">{formatArea(d.parking.openM2, unit)}</Row>
            )}
            {d.parking.forSale != null && (
              <Row label="Parking for sale">{d.parking.forSale}</Row>
            )}
          </dl>
        </CardContent>
      </Card>

      {d.landRecords && <LandRecords r={d.landRecords} />}
    </>
  );
}

/** The numbers a buyer's lawyer looks the land up by. */
function LandRecords({ r }: { r: NonNullable<ProjectDetail["landRecords"]> }) {
  const rows: [string, string | null][] = [
    ["Taluka", r.taluka],
    ["Village (moje)", r.village],
    ["Town planning scheme", r.tpScheme],
    ["Final plot no.", r.finalPlotNo],
    ["Revenue survey no.", r.revenueSurveyNo],
    ["City survey no.", r.citySurveyNo],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Land records</CardTitle>
        <CardDescription>As filed with GujRERA, for checking title at the revenue office</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4">
          {rows
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <Row key={label} label={label}>
                <span className="break-words">{v}</span>
              </Row>
            ))}
        </dl>
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- Documents */

/** Long lists (one entry per block, up to hundreds) show this many until asked for all. */
const LIST_SHOWN = 8;

/** Documents: the project's own files, then NOCs, which can run to one per block. */
const DOCS_SHOWN = 20;

export function DocumentsTab({ d }: { d: ProjectDetail | null | undefined }) {
  const [allPermissions, setAllPermissions] = useState(false);
  const [allDocs, setAllDocs] = useState(false);
  if (d === undefined) {
    return (
      <>
        <CardSkeleton rows={3} />
        <CardSkeleton rows={3} />
      </>
    );
  }
  if (d === null) return <Unavailable />;
  return (
    <>
      {d.docs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Project documents</CardTitle>
            <CardDescription>Public files on GujRERA</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {(allDocs ? d.docs : d.docs.slice(0, DOCS_SHOWN)).map((x) => (
                <li
                  key={x.uid}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 break-words">{x.label}</span>
                  <FileLink uid={x.uid}>Download</FileLink>
                </li>
              ))}
            </ul>
            {d.docs.length > DOCS_SHOWN && (
              <Button
                variant="outline"
                size="sm"
                className="self-start max-md:h-10"
                aria-expanded={allDocs}
                onClick={() => setAllDocs(!allDocs)}
              >
                {allDocs ? "Show fewer" : `Show all ${d.docs.length} documents`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {d.filings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Certificates</CardTitle>
            <CardDescription>
              Architect, engineer and CA certificates per filing
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <CertifiedBy c={d.certifiedBy} />
            <ul className="flex flex-col divide-y">
              {d.filings.map((f, i) => (
                <li
                  key={`${f.type}-${i}`}
                  className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{f.type}</span>
                    <span className="text-xs text-muted-foreground">
                      {fmtDate(f.date)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {f.architect && (
                      <FileLink uid={f.architect}>Architect</FileLink>
                    )}
                    {f.engineer && (
                      <FileLink uid={f.engineer}>Engineer</FileLink>
                    )}
                    {f.ca && <FileLink uid={f.ca}>CA</FileLink>}
                    {f.form8 && <FileLink uid={f.form8}>Form 8</FileLink>}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {d.permissions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Building use permission</CardTitle>
            <CardDescription>Occupation / BU certificate</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {(allPermissions ? d.permissions : d.permissions.slice(0, LIST_SHOWN)).map((x, i) => (
              // Blocks can be blank or repeated in the filings.
              <div key={`${x.block}-${i}`} className="flex flex-col gap-2">
                <dl className="grid grid-cols-2 gap-4">
                  <Row label="Block">{x.block || "—"}</Row>
                  <Row label="Received on">{fmtDate(x.date)}</Row>
                </dl>
                {x.number && (
                  <Row label="Certificate no.">
                    {
                      <span className="break-all font-mono text-xs">
                        {x.number}
                      </span>
                    }
                  </Row>
                )}
                {x.pdf && <FileLink uid={x.pdf}>Certificate</FileLink>}
              </div>
            ))}
            {d.permissions.length > LIST_SHOWN && (
              <Button
                variant="outline"
                size="sm"
                className="self-start max-md:h-10"
                aria-expanded={allPermissions}
                onClick={() => setAllPermissions(!allPermissions)}
              >
                {allPermissions ? "Show fewer" : `Show all ${d.permissions.length} blocks`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** Who signed the latest progress certificates, and when they last saw the site. */
function CertifiedBy({ c }: { c: ProjectDetail["certifiedBy"] }) {
  if (!c.architect && !c.engineer) return null;
  return (
    <>
      <dl className="grid grid-cols-2 gap-4">
        {c.architect && (
          <Row label="Architect (Form 1)">
            <span className="flex flex-col gap-0.5">
              {c.architect.name}
              <span className="text-xs text-muted-foreground">
                {[
                  c.architect.coaRegNo && `COA ${c.architect.coaRegNo}`,
                  c.architect.visitedOn && `site visit ${fmtDate(c.architect.visitedOn)}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
              {c.architect.pdf && <FileLink uid={c.architect.pdf}>Certificate</FileLink>}
            </span>
          </Row>
        )}
        {c.engineer && (
          <Row label="Engineer (Form 2)">
            <span className="flex flex-col gap-0.5">
              {c.engineer.name}
              <span className="text-xs text-muted-foreground">
                {c.engineer.visitedOn ? `site visit ${fmtDate(c.engineer.visitedOn)}` : "—"}
              </span>
            </span>
          </Row>
        )}
      </dl>
      <Separator />
    </>
  );
}

/** The account buyers' money must be paid into. Kept apart so it can follow the documents. */
export function BankCard({ d }: { d: ProjectDetail }) {
  if (!d.collectionBank) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Collection bank</CardTitle>
        <CardDescription>RERA designated account</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-4">
          <Row label="Bank">{d.collectionBank.bank}</Row>
          <Row label="Branch">{d.collectionBank.branch ?? "—"}</Row>
          <Row label="IFSC">
            <span className="font-mono text-xs">
              {d.collectionBank.ifsc ?? "—"}
            </span>
          </Row>
          <Row label="Account no.">
            <span className="font-mono text-xs">
              {d.collectionBank.account ?? "—"}
            </span>
          </Row>
        </dl>
        {d.collectionBank.name && (
          <Row label="Account holder">{d.collectionBank.name}</Row>
        )}
        {d.reraAccount && (
          <>
            <Separator />
            <dl className="grid grid-cols-3 gap-4">
              <Row label="Deposited">{inrCompact(d.reraAccount.deposit)}</Row>
              <Row label="Withdrawn">
                {inrCompact(d.reraAccount.withdrawal)}
              </Row>
              <Row label="Balance">{inrCompact(d.reraAccount.balance)}</Row>
            </dl>
            {d.reraAccount.to && (
              <p className="text-xs text-muted-foreground">
                Project account statement to {fmtDate(d.reraAccount.to)}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- Promoters */

function People({
  title,
  list,
}: {
  title: string;
  list: ProjectDetail["architects"];
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not available</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((x, i) => (
            <li key={`${x.name}-${i}`} className="flex flex-col text-sm">
              <span className="font-medium">{x.name}</span>
              <span className="text-xs text-muted-foreground">
                {[
                  x.reg && `Reg. ${x.reg}`,
                  x.years && `${x.years} yrs experience`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Name, status and the problems the developer declared: delays, court cases, unpaid dues. */
export function PreviousProjectLine({ x }: { x: ProjectDetail["previous"][number] }) {
  const delayed = x.status === "Delay";
  return (
    <>
      <span className="flex items-start justify-between gap-2">
        {x.projectId ? (
          <Link href={`/projects/${x.projectId}`} className="font-medium underline-offset-4 hover:underline">
            {x.name}
          </Link>
        ) : (
          <span className="font-medium">{x.name}</span>
        )}
        {x.status && (
          <Badge variant={delayed ? "destructive" : "outline"} className="shrink-0">
            {delayed ? "Delayed" : x.status}
          </Badge>
        )}
      </span>
      {x.address && <span className="text-xs text-muted-foreground">{x.address}</span>}
      {(x.expectedCompletion || x.monthsDelayed || x.description) && (
        <span className="text-xs text-muted-foreground">
          {[
            x.description,
            x.expectedCompletion && `due ${fmtDate(x.expectedCompletion)}`,
            x.monthsDelayed && `${x.monthsDelayed} months late`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      )}
      {(x.casesPending || x.paymentPending || x.completionCertUid) && (
        <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {x.casesPending && <Badge variant="destructive">Court cases pending</Badge>}
          {x.paymentPending && <Badge variant="destructive">Payment dues pending</Badge>}
          {x.completionCertUid && <FileLink uid={x.completionCertUid}>Completion certificate</FileLink>}
        </span>
      )}
      {x.caseDetails && <span className="text-xs text-muted-foreground">Cases: {x.caseDetails}</span>}
    </>
  );
}

/** Only a website starting with http(s), or a bare domain, becomes a link. */
export function websiteHref(w: string): string | null {
  const url = /^https?:\/\//i.test(w) ? w : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(w) ? `https://${w}` : null;
  try {
    return url && ["http:", "https:"].includes(new URL(url).protocol) ? url : null;
  } catch {
    return null;
  }
}

/** What the firm said about itself when registering. */
export function DeclaredFacts({ p }: { p: NonNullable<ProjectDetail["promoter"]>["declared"] }) {
  const href = p.website ? websiteHref(p.website) : null;
  const rows: [string, React.ReactNode][] = [];
  if (p.groupName) rows.push(["Group", p.groupName]);
  if (p.experienceYears != null) rows.push(["Years in Gujarat", p.experienceYears]);
  if (p.projects != null)
    rows.push([
      "Projects to date",
      [`${p.projects}`, p.completed != null && `${p.completed} completed`, p.ongoing != null && `${p.ongoing} ongoing`]
        .filter(Boolean)
        .join(" · "),
    ]);
  if (href)
    rows.push([
      "Website",
      <a key="w" href={href} target="_blank" rel="noreferrer nofollow" className="break-all text-primary underline-offset-4 hover:underline">
        {p.website}
      </a>,
    ]);
  if (rows.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">Declared by the developer, not verified by GujRERA</p>
      <dl className="grid grid-cols-2 gap-4">
        {rows.map(([label, v]) => (
          <Row key={label} label={label}>
            {v}
          </Row>
        ))}
      </dl>
    </div>
  );
}

export function PromotersTab({ d }: { d: ProjectDetail | null | undefined }) {
  if (d === undefined) {
    return (
      <>
        <CardSkeleton rows={3} />
        <CardSkeleton rows={2} />
        <CardSkeleton rows={4} className="lg:col-span-2" />
      </>
    );
  }
  if (d === null) return <Unavailable />;
  const pr = d.promoter;
  return (
    <>
      {d.previous.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Promoter’s earlier projects</CardTitle>
            <CardDescription>
              Declared in the registration filing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {d.previous.map((x, i) => (
                <li
                  key={`${x.name}-${i}`}
                  className="flex flex-col gap-0.5 text-sm"
                >
                  <PreviousProjectLine x={x} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {pr && (
        <Card>
          <CardHeader>
            <CardTitle>{pr.name ?? "Promoter"}</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-1.5">
              {pr.type && <Badge variant="secondary">{pr.type}</Badge>}
              {pr.status && <Badge variant="outline">{pr.status}</Badge>}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {pr.address && <Row label="Office address">{pr.address}</Row>}
            <dl className="grid grid-cols-2 gap-4">
              <Row label="Incorporated">{fmtDate(pr.incorporated)}</Row>
              <Row label="Registered on RERA">{fmtDate(pr.registered)}</Row>
            </dl>
            <DeclaredFacts p={pr.declared} />
          </CardContent>
        </Card>
      )}

      {pr?.signatory && (
        <Card>
          <CardHeader>
            <CardTitle>Authorised signatory</CardTitle>
            <CardDescription>
              The person who signs for the developer with GujRERA.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{pr.signatory}</p>
          </CardContent>
        </Card>
      )}

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Project professionals</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <People title="Architects" list={d.architects} />
          <Separator />
          <People title="Engineers" list={d.engineers} />
          <Separator />
          <People title="Contractors" list={d.contractors} />
          <Separator />
          <People title="Agents" list={d.agents} />
        </CardContent>
      </Card>
    </>
  );
}

/* ------------------------------------------------------- Progress & RERA */

/** `problem` marks a figure a buyer should not miss, `watch` one to look closer at; `muted` keeps a zero or unknown quiet. */
export function Tile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "problem" | "watch" | "muted";
}) {
  return (
    <div className={cn("flex flex-col gap-0.5 border bg-background p-2.5", tone === "problem" && "border-destructive/40", tone === "watch" && "border-warning/40")}>
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-lg font-semibold tabular-nums",
          tone === "problem" && "text-destructive",
          tone === "watch" && "text-warning",
          tone === "muted" && "text-muted-foreground",
        )}
      >
        {value}
      </span>
      {hint && (
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      )}
    </div>
  );
}

function ProgressHero({ d }: { d: ProjectDetail }) {
  const s = d.scores;
  const overall = s?.overall ?? d.blocks[0]?.progress ?? null;
  if (overall == null) return null;
  const elapsed = s?.timeElapsed ?? null;
  const ahead = elapsed != null ? overall >= elapsed : null;
  return (
    <Card className="bg-primary/5 ring-primary/30">
      <CardHeader>
        <CardDescription>Construction progress</CardDescription>
        <CardTitle className="flex items-baseline gap-2 text-3xl font-semibold text-primary">
          {pct(overall)}
          {ahead != null && (
            <Badge
              variant={ahead ? "default" : "destructive"}
              className="align-middle"
            >
              {ahead ? "On / ahead of schedule" : "Behind schedule"}
            </Badge>
          )}
        </CardTitle>
        {s?.label && <CardDescription>{s.label}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Progress value={overall} />
        <div className="grid grid-cols-3 gap-2">
          <Tile
            label="Time elapsed"
            value={pct(elapsed)}
            hint="of registered period"
          />
          <Tile
            label="Architect cert."
            value={pct(s?.architect ?? null)}
            hint="work done"
          />
          <Tile
            label="Engineer cert."
            value={pct(s?.engineer ?? null)}
            hint="cost basis"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Self-reported by the promoter and certified by their architect and
          engineer in quarterly filings.
        </p>
      </CardContent>
    </Card>
  );
}

function TrendChart({ points }: { points: ProjectDetail["trend"] }) {
  if (points.length < 2) return null;
  const W = 320;
  const H = 110;
  const pad = { l: 28, r: 8, t: 8, b: 20 };
  const x = (i: number) =>
    pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (v: number) => pad.t + ((100 - v) * (H - pad.t - pad.b)) / 100;
  // About five dates fit under the chart; always the last, unless it would crowd the one before.
  const step = Math.ceil(points.length / 5);
  const last = points.length - 1;
  const labelled = (i: number) => i === last || (i % step === 0 && last - i >= step / 2);
  const now = Date.now();
  const future = points.map((pt) => {
    const t = toDate(`1 ${pt.label}`)?.getTime();
    return t != null && t > now;
  });
  const lastActual = future.lastIndexOf(false);
  const actual = points
    .slice(0, lastActual + 1)
    .map((pt, i) => `${x(i)},${y(pt.value)}`);
  const planned = points
    .slice(Math.max(lastActual, 0))
    .map((pt, i) => `${x(i + Math.max(lastActual, 0))},${y(pt.value)}`);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Progress over time</CardTitle>
        <CardDescription>
          Work done reported each quarter. Dashed = planned.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full text-primary"
          role="img"
          aria-label="Quarterly progress chart"
        >
          {[0, 50, 100].map((g) => (
            <g key={g}>
              <line
                x1={pad.l}
                x2={W - pad.r}
                y1={y(g)}
                y2={y(g)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={pad.l - 4}
                y={y(g) + 3}
                textAnchor="end"
                className="fill-muted-foreground"
                fontSize={9}
              >
                {g}%
              </text>
            </g>
          ))}
          {actual.length > 0 && (
            <>
              <polygon
                points={`${x(0)},${y(0)} ${actual.join(" ")} ${x(lastActual)},${y(0)}`}
                className="fill-primary/10"
              />
              <polyline
                points={actual.join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              />
            </>
          )}
          {planned.length > 1 && (
            <polyline
              points={planned.join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          )}
          {points.map((pt, i) => (
            <g key={i}>
              <circle
                cx={x(i)}
                cy={y(pt.value)}
                r={3}
                className={
                  future[i] ? "fill-background stroke-primary" : "fill-primary"
                }
              >
                <title>{`${pt.label}: ${pt.value}%`}</title>
              </circle>
              {labelled(i) && (
                <text
                  x={x(i)}
                  y={H - 6}
                  textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
                  className="fill-muted-foreground"
                  fontSize={9}
                >
                  {pt.label.split(" ")[0].slice(0, 3)}{" "}
                  {pt.label.split(" ")[1]?.slice(2)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </CardContent>
    </Card>
  );
}

type Block = ProjectDetail["blocks"][number];

/** "4 floors · 1 lift · 3 of 5 slabs cast", from the architect's certificate. */
function blockFacts(b: Block): string | null {
  const n = (v: number, one: string, many = `${one}s`) => `${v} ${v === 1 ? one : many}`;
  return (
    [
      b.floors ? n(b.floors, "floor") : null,
      b.lifts ? n(b.lifts, "lift") : null,
      b.slabs ? `${b.slabsDone ?? 0} of ${n(b.slabs, "slab")} cast` : null,
    ]
      .filter(Boolean)
      .join(" · ") || null
  );
}

/** Finished after its planned end. ISO dates compare as strings. */
const finishedLate = (s: Block["stages"][number]) =>
  s.done >= 100 && !!s.actualEnd && !!s.end && s.actualEnd > s.end;

function Stages({ d }: { d: ProjectDetail }) {
  const blocks = d.blocks.filter((b) => b.stages.length > 0);
  if (blocks.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Construction stages</CardTitle>
        <CardDescription>
          Work done per stage, with planned dates and, in newer filings, the actual dates the architect certified
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {blocks.map((b, i) => (
          <div key={`${b.name}-${i}`} className="flex flex-col gap-3">
            {(blocks.length > 1 || b.progress != null) && (
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-sm font-medium">
                  Block {b.name}
                  <span className="tabular-nums text-muted-foreground">
                    {pct(b.progress)}
                  </span>
                </div>
                {blockFacts(b) && (
                  <span className="text-xs text-muted-foreground">{blockFacts(b)}</span>
                )}
              </div>
            )}
            <ol className="flex flex-col gap-3 border-l pl-4">
              {b.stages.map((s) => (
                <li key={s.label} className="relative flex flex-col gap-1">
                  <span
                    className={`absolute -left-[21px] top-1 flex size-2.5 items-center justify-center rounded-full border bg-background ${s.done >= 100 ? "border-primary bg-primary" : ""}`}
                  />
                  <div className="flex items-center justify-between gap-2 text-sm">
                    {s.label}
                    <span className="flex items-center gap-1 tabular-nums text-xs text-muted-foreground">
                      {s.done >= 100 && (
                        <CheckIcon className="size-3 text-primary" />
                      )}
                      {s.done}%
                    </span>
                  </div>
                  <Progress value={s.done} />
                  {(s.start || s.end) && (
                    <span className="text-[11px] text-muted-foreground">
                      Planned {fmtDate(s.start)} → {fmtDate(s.end)}
                    </span>
                  )}
                  {(s.actualStart || s.actualEnd) && (
                    <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      Actual {fmtDate(s.actualStart)} → {fmtDate(s.actualEnd)}
                      {finishedLate(s) && <Badge variant="destructive">After planned end</Badge>}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AmenityProgress({ d }: { d: ProjectDetail }) {
  if (d.amenities.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Common amenities progress</CardTitle>
        <CardDescription>
          {d.commonProgress != null
            ? `${pct(d.commonProgress)} complete overall`
            : "Per amenity"}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3">
        {d.amenities.map((a) => (
          <div key={a.label} className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-sm">
              {a.label}
              <span className="tabular-nums text-xs text-muted-foreground">
                {a.done}%
              </span>
            </div>
            <Progress value={a.done} />
            {(a.start || a.end) && (
              <span className="text-[11px] text-muted-foreground">
                Planned {fmtDate(a.start)} → {fmtDate(a.end)}
              </span>
            )}
            {a.remarks && (
              <span className="text-[11px] text-muted-foreground">Architect: {a.remarks}</span>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Spend({ d }: { d: ProjectDetail }) {
  const f = d.finance;
  const declared = d.cost.total != null || d.cost.land != null;
  if (!f && !declared) return null;
  const share = f?.estimated
    ? Math.min(100, (f.incurred / f.estimated) * 100)
    : 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{f ? "Cost incurred" : "Project cost"}</CardTitle>
        <CardDescription>
          {f
            ? `Engineer-certified spend${f.asOf ? ` as on ${fmtDate(f.asOf)}` : ""}`
            : "Declared by the promoter"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {f && (
          <>
            <Progress value={share} />
            <dl className="grid grid-cols-3 gap-4">
              <Row label="Estimated">{inrCompact(f.estimated)}</Row>
              <Row label="Incurred">{inrCompact(f.incurred)}</Row>
              <Row label="Balance">
                {inrCompact(Math.max(0, f.estimated - f.incurred))}
              </Row>
            </dl>
          </>
        )}
        {f && declared && <Separator />}
        {declared && (
          <dl className="grid grid-cols-2 gap-4">
            <Row label="Project cost">{inrCompact(d.cost.total)}</Row>
            <Row label="Land cost">{inrCompact(d.cost.land)}</Row>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

const Q_STYLE: Record<Quarter["status"], string> = {
  submitted: "bg-primary text-primary-foreground",
  overdue: "bg-destructive text-white",
  upcoming: "border bg-background text-muted-foreground",
  skipped: "bg-muted text-muted-foreground line-through",
};
const Q_LABEL: Record<Quarter["status"], string> = {
  submitted: "Filed",
  overdue: "Overdue",
  upcoming: "Upcoming",
  skipped: "Not required",
};

const quarterText = (x: Quarter) =>
  `${x.name} (${x.period}) — ${Q_LABEL[x.status]}${x.submitted ? `, filed ${fmtDate(x.submitted)}` : x.due ? `, due ${fmtDate(x.due)}` : ""}`;

function Compliance({ d }: { d: ProjectDetail }) {
  const [pickedQuarter, setPickedQuarter] = useState<string | null>(null);
  const q = d.quarters;
  const { filed, overdue, due, annual: annualDone } = filingSummary(d);
  return (
    <Card>
      <CardHeader>
        <CardTitle>RERA compliance</CardTitle>
        <CardDescription>
          Quarterly and annual filings the promoter owes the regulator
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          <Tile label="Quarterly filed" value={`${filed}/${due}`} />
          <Tile label="Annual filed" value={String(annualDone)} />
          <Tile
            label="Overdue"
            value={String(overdue)}
            hint={overdue ? "needs attention" : "none"}
          />
        </div>
        {overdue > 0 && (
          <Badge variant="destructive">
            {overdue} quarterly filing{overdue > 1 ? "s" : ""} overdue
          </Badge>
        )}
        {q.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-6 gap-1">
              {q.map((x) => (
                <button
                  type="button"
                  key={x.name}
                  aria-pressed={pickedQuarter === x.name}
                  onClick={() => setPickedQuarter(pickedQuarter === x.name ? null : x.name)}
                  title={quarterText(x)}
                  className={cn(
                    "flex h-7 items-center justify-center text-[10px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-10",
                    Q_STYLE[x.status],
                    pickedQuarter === x.name && "ring-2 ring-ring ring-offset-1 ring-offset-background",
                  )}
                >
                  {x.name}
                </button>
              ))}
            </div>
            <p aria-live="polite" className="text-xs text-muted-foreground">
              {(() => {
                const x = q.find((y) => y.name === pickedQuarter);
                return x ? quarterText(x) : "Select a quarter for its dates.";
              })()}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              {(["submitted", "overdue", "upcoming", "skipped"] as const).map(
                (k) => (
                  <span key={k} className="flex items-center gap-1">
                    <span
                      className={`inline-block size-2.5 ${Q_STYLE[k].split(" ")[0]} ${k === "upcoming" ? "border" : ""}`}
                    />
                    {Q_LABEL[k]}
                  </span>
                ),
              )}
            </div>
          </div>
        )}
        {d.status_rows.length > 0 && (
          <>
            <Separator />
            <ul className="flex flex-col divide-y">
              {d.status_rows.map((r, i) => {
                const pdf = d.annual.find((a) => a.year === r.number)?.pdf;
                return (
                  <li
                    key={`${r.type}-${r.number}-${i}`}
                    className="flex items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span>{r.type}</span>
                      <span className="break-all text-xs text-muted-foreground">
                        {r.type === "Registration" ? fmtDate(r.date) : r.number}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {r.status === "SUBMITTED" || r.type === "Registration" ? (
                        <Badge>
                          {r.type === "Registration" ? "Approved" : "Submitted"}
                        </Badge>
                      ) : (
                        <Badge variant="outline">{r.status ?? "Pending"}</Badge>
                      )}
                      {pdf && <FileLink uid={pdf}>File</FileLink>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

type Unit = ProjectDetail["units"][number];

const unitText = (u: Unit, unit: AreaUnit) =>
  [
    `${u.block ? `Block ${u.block} · ` : ""}Unit ${u.flat}`,
    u.usage,
    u.carpet != null ? `Carpet ${formatArea(u.carpet, unit)}` : null,
    u.extra != null ? `Balcony/terrace ${formatArea(u.extra, unit)}` : null,
    u.booked ? `Booked${u.agreementDate ? ` (agreement ${fmtDate(u.agreementDate)})` : ""}` : "Unbooked",
  ]
    .filter(Boolean)
    .join(" · ");

/** Unit buttons drawn before "Show all": the 90th percentile project has 258 units. */
const UNITS_SHOWN = 300;

function UnitGrid({ d }: { d: ProjectDetail }) {
  const unit = useAreaUnit();
  // By block and flat, not by object: a refetch brings new objects for the same units.
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [allUnits, setAllUnits] = useState(false);
  if (d.units.length === 0) return null;
  const keyOf = (u: Unit) => `${u.block}-${u.flat}`;
  const picked = d.units.find((u) => keyOf(u) === pickedKey) ?? null;
  const booked = d.units.filter((u) => u.booked).length;
  // Most projects have under 100 units, but some file thousands (4,798 at most): a few hundred buttons show at
  // first, the rest on request, so a big project's page stays quick.
  const limit = allUnits ? d.units.length : UNITS_SHOWN;
  const byBlock = new Map<string, ProjectDetail["units"]>();
  for (const u of d.units.slice(0, limit)) {
    const list = byBlock.get(u.block);
    if (list) list.push(u);
    else byBlock.set(u.block, [u]);
  }
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Unit-wise booking</CardTitle>
        <CardDescription>
          {booked} booked · {d.units.length - booked} unbooked · select a unit
          for details
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {[...byBlock].map(([block, units]) => (
          <div key={block} className="flex flex-col gap-1.5">
            {byBlock.size > 1 && (
              <h3 className="text-xs font-medium text-muted-foreground">
                {block ? `Block ${block}` : "Other units"}
              </h3>
            )}
            <div className="flex flex-wrap gap-1">
              {units.map((u) => (
                <button
                  type="button"
                  key={keyOf(u)}
                  aria-pressed={pickedKey === keyOf(u)}
                  onClick={() => setPickedKey(pickedKey === keyOf(u) ? null : keyOf(u))}
                  title={unitText(u, unit)}
                  className={cn(
                    "flex h-6 min-w-9 items-center justify-center px-1 text-[10px] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-8 max-md:min-w-10",
                    u.booked ? "bg-primary text-primary-foreground" : "border bg-background text-muted-foreground",
                    pickedKey === keyOf(u) && "ring-2 ring-ring ring-offset-1 ring-offset-background",
                  )}
                >
                  {u.flat}
                </button>
              ))}
            </div>
          </div>
        ))}
        {d.units.length > UNITS_SHOWN && (
          <Button
            variant="outline"
            size="sm"
            className="self-start max-md:h-10"
            aria-expanded={allUnits}
            onClick={() => setAllUnits(!allUnits)}
          >
            {allUnits ? `Show first ${UNITS_SHOWN} units` : `Show all ${d.units.length.toLocaleString("en-IN")} units`}
          </Button>
        )}
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {picked ? unitText(picked, unit) : "Select a unit for its size and booking."}
        </p>
        <div className="flex gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="inline-block size-2.5 bg-primary" />
            Booked
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block size-2.5 border" />
            Unbooked
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProgressTab({
  d,
  p,
}: {
  d: ProjectDetail | null | undefined;
  p: Property;
}) {
  if (d === undefined) {
    return (
      <>
        <CardSkeleton rows={3} />
        <CardSkeleton rows={3} />
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} />
      </>
    );
  }
  if (d === null) return <Unavailable />;
  const empty =
    !d.scores &&
    d.trend.length === 0 &&
    d.blocks.length === 0 &&
    d.quarters.length === 0;
  if (empty) {
    return (
      <>
        <Card>
          <CardHeader>
            <CardTitle>No progress filings yet</CardTitle>
            <CardDescription>
              {p.name} has no published progress or compliance data on GujRERA.
            </CardDescription>
          </CardHeader>
        </Card>
        <Spend d={d} />
      </>
    );
  }
  return (
    <>
      <ProgressHero d={d} />
      <Compliance d={d} />
      <TrendChart points={d.trend} />
      <Spend d={d} />
      <Stages d={d} />
      <AmenityProgress d={d} />
      <UnitGrid d={d} />
    </>
  );
}
