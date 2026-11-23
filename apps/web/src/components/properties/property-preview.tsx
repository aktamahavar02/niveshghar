"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@niveshghar/ui/components/card";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { LoadError } from "@/components/load-error";
import { trpc } from "@/utils/trpc";

import { colorFor, formatAsOf, inrCompact, monthsSince, OVERDUE_AFTER_MONTHS, pricePerArea, soldPercent, AREA_UNIT_INFO } from "./constants";
import { Photo } from "./photo";
import { photoUrl } from "./photos";
import CompareButton from "./compare-button";
import SaveButton from "./save-button";
import TypeDot from "./type-dot";
import { useAreaUnit } from "./use-area-unit";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </>
  );
}

/** Short summary shown over the map, so opening a project does not leave it. */
/**
 * `takeFocus`: the list the visitor picked from was just hidden (phones), so focus moves here rather than being
 * lost with the row it was on.
 */
export default function PropertyPreview({ id, onClose, takeFocus = false }: { id: number; onClose: () => void; takeFocus?: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (takeFocus) card.current?.focus({ preventScroll: true });
  }, [takeFocus]);
  const [photoBroken, setPhotoBroken] = useState(false);
  const q = useQuery({
    ...trpc.rera.basic.queryOptions({ id }),
    staleTime: 5 * 60_000,
    retry: (count, error) => error.data?.code !== "NOT_FOUND" && count < 2,
  });
  const p = q.data?.project;
  const inv = q.data?.inventory ?? undefined;
  const sold = soldPercent(inv);
  const unit = useAreaUnit();
  const perArea = p ? pricePerArea(p, unit) : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Escape in a search box or an open dropdown belongs to that control.
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [role=listbox], [role=combobox], [role=menu]")) return;
      // Only an open menu counts: Google's map type control keeps hidden ones inside the map at all times.
      const openMenu = [...document.querySelectorAll("[role=listbox], [role=menu]")].some(
        (el) => !el.closest(".gm-style") && el.getClientRects().length > 0,
      );
      if (openMenu) return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const close = (
    <CardAction>
      <Button variant="ghost" size="icon-sm" className="max-md:size-10" aria-label="Close preview" onClick={onClose}>
        <XIcon />
      </Button>
    </CardAction>
  );

  return (
    <Card
      ref={card}
      tabIndex={-1}
      role="region"
      aria-label="Project preview"
      className="outline-none absolute top-3 right-3 z-[1000] md:@max-[1100px]:top-14 max-h-[calc(100%-7rem)] w-80 max-w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain shadow-lg max-md:top-auto max-md:right-0 max-md:bottom-0 max-md:left-0 max-md:max-h-[75%] max-md:w-full max-md:max-w-none">
      {q.isPending ? (
        <>
          <CardHeader>
            <Skeleton className="h-4 w-40" />
            {close}
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </>
      ) : q.isError && q.error.data?.code !== "NOT_FOUND" ? (
        <>
          <CardHeader>
            <CardTitle>Project not loaded</CardTitle>
            {close}
          </CardHeader>
          <CardContent>
            <LoadError message="Could not load this project." onRetry={() => void q.refetch()} retrying={q.isFetching} />
          </CardContent>
        </>
      ) : !p ? (
        <CardHeader>
          <CardTitle>Project not available</CardTitle>
          <CardDescription>This project is not in our records.</CardDescription>
          {close}
        </CardHeader>
      ) : (
        <>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TypeDot color={colorFor(p.projectType)} />
              <span className="min-w-0 break-words">{p.name}</span>
            </CardTitle>
            <CardDescription>{p.promoter ?? "Promoter not listed"}</CardDescription>
            {close}
          </CardHeader>
          {q.data?.coverUid && !photoBroken && (
            <div className="aspect-video w-full bg-muted max-md:aspect-[21/9]">
              <Photo
                key={q.data.coverUid}
                src={photoUrl(q.data.coverUid)}
                alt={p.name}
                className="size-full object-cover"
                onError={() => setPhotoBroken(true)}
              />
            </div>
          )}
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <Row label="Type">{p.projectType ?? "Unknown"}</Row>
              <Row label="Cost">
                {p.costRange[0] === p.costRange[1]
                  ? inrCompact(p.costRange[0])
                  : `${inrCompact(p.costRange[0])} – ${inrCompact(p.costRange[1])}`}
              </Row>
              <Row label={`Per ${AREA_UNIT_INFO[unit].short}`}>{perArea != null ? `≈ ₹${perArea.toLocaleString("en-IN")}` : "—"}</Row>
              <Row label="Units sold">{inv && sold != null ? `${inv.booked}/${inv.total} (${sold}%)` : "—"}</Row>
              <Row label="Updated on RERA">
                {!inv?.asOf ? (
                  "—"
                ) : monthsSince(inv.asOf) >= OVERDUE_AFTER_MONTHS ? (
                  <Badge variant="destructive">{formatAsOf(inv.asOf)}</Badge>
                ) : (
                  formatAsOf(inv.asOf)
                )}
              </Row>
              <Row label="Address">{p.address ?? "—"}</Row>
              {p.lat == null && <Row label="Map">No location data available</Row>}
            </dl>
          </CardContent>
          <CardFooter className="gap-2 max-md:sticky max-md:bottom-0 max-md:bg-card">
            <Button size="sm" className="flex-1 max-md:h-10" nativeButton={false} render={<Link href={`/projects/${id}`} />}>
              View details
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
            <CompareButton projectId={id} className="max-md:h-10" />
            <SaveButton projectId={id} labelled className="max-md:h-10" />
          </CardFooter>
        </>
      )}
    </Card>
  );
}
