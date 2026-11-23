"use client";
import type { DeveloperSort, DeveloperSummary } from "@niveshghar/api/developer/types";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@niveshghar/ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { GitCompareIcon, Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useDebounced } from "@/components/properties/use-debounced";
import { ScrollToTop } from "@/components/scroll-to-top";
import { replaceParams } from "@/lib/url-params";
import { trpc } from "@/utils/trpc";

import { MAX_COMPARED_DEVELOPERS } from "./constants";
import type { DevelopersListState } from "./list-state";


const SORTS: { value: DeveloperSort; label: string }[] = [
  { value: "projects", label: "Most projects" },
  { value: "units", label: "Most units" },
  { value: "name", label: "Name A–Z" },
];

/** "COMPETENT AUTHORITY/ GOVERNMENT" reads as "Government"; other types in sentence case, short acronyms kept. */
function shortType(type: string | null) {
  if (!type) return null;
  if (/government/i.test(type)) return "Government";
  return type
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) =>
      w.length <= 3 && /^[a-z]+$/.test(w) && !["of", "and"].includes(w)
        ? w.toUpperCase()
        : i === 0
          ? w[0]!.toUpperCase() + w.slice(1)
          : w,
    )
    .join(" ");
}

/** One figure in a row's stats: the number large, what it counts small beneath. Fixed width, so they line up. */
function Stat({ value, label, children }: { value: string; label: string; children?: React.ReactNode }) {
  return (
    // dt must come first in the markup; reversed so the number shows on top.
    <div className="flex w-24 flex-col-reverse gap-0.5 max-md:w-auto md:items-end">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      {children}
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function Row({
  d,
  picked,
  canPick,
  onPick,
}: {
  d: DeveloperSummary;
  picked: boolean;
  canPick: boolean;
  onPick: (on: boolean) => void;
}) {
  const booked = d.units > 0 ? Math.round((d.booked / d.units) * 100) : null;
  return (
    // Phones: name, then the figures beneath. Wider: the figures in columns on the right, lined up row to row.
    // "Show more" pages through 15,000+ developers: rows off screen skip layout and paint (see project-row.tsx).
    <li className="relative grid grid-cols-[auto_1fr] items-center [content-visibility:auto] [contain-intrinsic-size:auto_96px] gap-x-3 gap-y-3 border-b p-3 hover:bg-muted/50 md:grid-cols-[auto_1fr_auto] md:px-4">
      <Checkbox
        className="relative z-10 self-start max-md:mt-0.5 max-md:size-5 md:self-center"
        checked={picked}
        disabled={!picked && !canPick}
        onCheckedChange={(on) => onPick(on === true)}
        aria-label={`Compare ${d.name}`}
      />
      <div className="flex min-w-0 flex-col gap-1">
        {/* The whole row opens the profile; the checkbox sits above the link. */}
        <Link href={`/developers/${d.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
          {d.name}
        </Link>
        <span className="text-xs text-muted-foreground" title={d.type ?? undefined}>
          {[shortType(d.type), d.district].filter(Boolean).join(" · ") || "—"}
        </span>
        {/* Only what needs a closer look; a clean record shows nothing here. */}
        {(d.late > 0 || d.extended > 0) && (
          <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {d.late > 0 && <Badge variant="destructive">{`${d.late} past deadline`}</Badge>}
            {d.extended > 0 && <Badge variant="outline">{`${d.extended} extended`}</Badge>}
          </span>
        )}
      </div>
      <dl className="col-start-2 grid grid-cols-3 gap-4 md:col-start-3 md:flex md:gap-6">
        <Stat value={d.projects.toLocaleString("en-IN")} label={d.projects === 1 ? "project" : "projects"} />
        <Stat value={d.units > 0 ? d.units.toLocaleString("en-IN") : "—"} label="units" />
        <Stat value={booked != null ? `${booked}%` : "—"} label="booked">
          {booked != null && (
            <span aria-hidden className="h-1 w-full bg-muted md:w-16">
              <span className="block h-full bg-primary" style={{ width: `${booked}%` }} />
            </span>
          )}
        </Stat>
      </dl>
    </li>
  );
}

/** Every developer with a project on GujRERA, searchable, with up to three picked for comparison. */
export default function DevelopersList({ initial }: { initial: DevelopersListState }) {
  const [text, setText] = useState(initial.q);
  const query = useDebounced(text.trim(), 300);
  const [sort, setSort] = useState<DeveloperSort>(initial.sort);
  const [picked, setPicked] = useState<number[]>(initial.picked);
  // In the URL, so Back from a profile or the compare page comes back to the same search, sort and picks.
  useEffect(() => {
    replaceParams({ q: query || null, sort: sort === "projects" ? null : sort, pick: picked.join(",") || null });
  }, [query, sort, picked]);

  const list = useInfiniteQuery(
    trpc.developer.list.infiniteQueryOptions(
      { ...(query ? { query } : {}), sort },
      { getNextPageParam: (last) => last.nextOffset, placeholderData: keepPreviousData, staleTime: 5 * 60_000 },
    ),
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;
  const updating = list.isPlaceholderData || (list.isFetching && !list.isFetchingNextPage);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex w-full flex-col gap-4 p-4 max-md:pb-24">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold max-md:text-xl">Developers</h1>
          <p className="text-sm text-muted-foreground">
            Promoters registered with GujRERA, with their delivery record from RERA filings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <InputGroup className="h-10 min-w-56 flex-1">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={text}
              maxLength={100}
              onChange={(e) => setText(e.target.value)}
              placeholder="Developer or firm name, e.g. Shivalik…"
              autoComplete="off"
              spellCheck={false}
              aria-label="Search developers"
            />
            {text && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" className="max-md:size-10" aria-label="Clear search" onClick={() => setText("")}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <div className="w-48 max-md:flex-1">
            <Select value={sort} onValueChange={(v) => setSort(v as DeveloperSort)} items={SORTS}>
              <SelectTrigger className="w-full data-[size=default]:h-10" aria-label="Sort developers">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SORTS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          {updating && <Loader2Icon className="size-3.5 animate-spin" aria-hidden />}
          {list.error
            ? `Failed to load developers: ${list.error.message}`
            : list.isPending
              ? "Loading developers…"
              : `${total.toLocaleString("en-IN")} ${total === 1 ? "developer" : "developers"}${query ? ` matching “${query}”` : ""}`}
        </p>

        {list.isPending ? (
          <div className="flex flex-col gap-2" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : items.length === 0 && list.error ? (
          <Button variant="outline" size="sm" className="self-start max-md:h-10" disabled={list.isFetching} onClick={() => void list.refetch()}>
            Retry
          </Button>
        ) : items.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>{query ? `No developers match “${query}”` : "No developers yet"}</EmptyTitle>
              {query && <EmptyDescription>Try part of the firm name, without words like “Pvt” or “LLP”.</EmptyDescription>}
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col border border-b-0">
            {items.map((d) => (
              <Row
                key={d.id}
                d={d}
                picked={picked.includes(d.id)}
                canPick={picked.length < MAX_COMPARED_DEVELOPERS}
                onPick={(on) => setPicked(on ? [...picked, d.id] : picked.filter((x) => x !== d.id))}
              />
            ))}
          </ul>
        )}

        {list.hasNextPage && (
          <Button variant="outline" size="sm" className="max-md:h-10" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {list.isFetchingNextPage ? "Loading…" : `Show more · ${(total - items.length).toLocaleString("en-IN")} left`}
          </Button>
        )}
      </div>

      {picked.length > 0 && (
        // Stays in reach while scrolling, above the phone's tab bar.
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-2 border-t bg-background p-3">
          <span className="text-sm text-muted-foreground">
            {picked.length} of {MAX_COMPARED_DEVELOPERS} picked
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" className="max-md:h-10" onClick={() => setPicked([])}>
              Clear
            </Button>
            {picked.length < 2 ? (
              <Button size="sm" className="max-md:h-10" disabled>
                <GitCompareIcon data-icon="inline-start" />
                Pick one more
              </Button>
            ) : (
              <Button
                size="sm"
                className="max-md:h-10"
                nativeButton={false}
                render={<Link href={`/developers/compare?ids=${picked.join(",")}`} />}
              >
                <GitCompareIcon data-icon="inline-start" />
                Compare
              </Button>
            )}
          </div>
        </div>
      )}
      {/* Above the compare bar when it shows. */}
      <ScrollToTop className={cn(picked.length > 0 && "bottom-20")} />
    </div>
  );
}
