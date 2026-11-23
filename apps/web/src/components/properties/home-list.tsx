"use client";
import { Button } from "@niveshghar/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@niveshghar/ui/components/input-group";
import { Badge } from "@niveshghar/ui/components/badge";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Loader2Icon, MapIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { replaceParams } from "@/lib/url-params";
import { LoadError } from "@/components/load-error";
import { ScrollToTop } from "@/components/scroll-to-top";

import { trpc } from "@/utils/trpc";

import { filterParams, readUrlFilters } from "./url-filters";
import { AREA_SHORTCUTS, PAGE_SIZE, type SortKey } from "./constants";
import { activeFilterCount, clearFilters, type FilterState, toCriteria } from "./filters";
import { readPreferences, savePreferences, setPendingPlace } from "./map-state";
import MobileSearch from "./mobile-search";
import ProjectRow from "./project-row";
import PropertyFilters from "./property-filters";
import SortSelect from "./sort-select";
import { useAreaUnit } from "./use-area-unit";

/** The counts do not depend on the zoom, but the search query needs one. */
const COUNTS_ZOOM = 7;

/**
 * The home page: search and filters over a list of projects, with the map one button away. It shares its
 * filters and sort with the map, through the same remembered preferences, so both show the same projects.
 */
export default function HomeList({ q }: { q: string }) {
  const router = useRouter();
  const unit = useAreaUnit();
  const [draft, setDraft] = useState(q);
  // A link naming filters or a sort wins over the ones remembered in this browser.
  const [remembered] = useState(() => {
    const prefs = readPreferences();
    return { ...prefs, ...readUrlFilters(prefs) };
  });
  const [sort, setSort] = useState<SortKey>(remembered.sort);
  const [filters, setFilters] = useState<FilterState>(remembered.filters);
  // Only narrow screens can hide the panel: wide ones have room for it beside the list.
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    savePreferences({ ...readPreferences(), sort, filters });
    replaceParams(filterParams(filters, sort));
    // `q`: a new search replaces the URL, which then needs these again.
  }, [sort, filters, q]);

  // The URL owns the search, so back, forward and shared links land on the same results.
  useEffect(() => setDraft(q), [q]);

  const scoped = { ...(q ? { query: q } : {}), criteria: toCriteria(filters, unit) };
  const summary = useQuery({
    ...trpc.rera.search.queryOptions({ ...scoped, zoom: COUNTS_ZOOM }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const list = useInfiniteQuery(
    trpc.rera.list.infiniteQueryOptions(
      { ...scoped, sort },
      { getNextPageParam: (last) => last.nextOffset, placeholderData: keepPreviousData, staleTime: 60_000 },
    ),
  );

  const pages = list.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const inventory = Object.assign({}, ...pages.map((page) => page.inventory));
  const counts = summary.data?.counts;
  const matching = counts?.matching ?? 0;
  const left = Math.max(0, matching - items.length);
  const hidden = Math.max(0, (counts?.total ?? 0) - matching);
  const active = activeFilterCount(filters, unit);
  const typeCounts = new Map(Object.entries(counts?.byType ?? {}));
  const error = summary.error ?? list.error;
  const loading = !error && (!summary.data || !list.data);
  // The old results stay on screen while a new filter or search loads, so their counts must not read as current.
  const updating = !error && !loading && (summary.isPlaceholderData || list.isPlaceholderData);
  const typed = draft.trim();
  const mapHref = typed ? (`/map?q=${encodeURIComponent(typed)}` as const) : ("/map" as const);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex w-full flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold max-md:text-xl">Find a property in Gujarat</h1>
          <p className="text-sm text-muted-foreground">Search RERA-registered projects, then explore them on the map.</p>
        </div>

        {/* Stays in reach while scrolling the list. */}
        <div className="sticky top-0 z-20 -mx-4 -my-2 flex gap-1.5 bg-background px-4 py-2 md:hidden">
          <MobileSearch
            className="min-w-0 flex-1"
            value={q}
            initial={q}
            onClear={() => {
              setDraft("");
              router.push("/search");
            }}
            onPlace={(place) => {
              setPendingPlace(place);
              router.push("/map");
            }}
            onProject={(project) => router.push(`/projects/${project.id}`)}
            onSubmit={(next) => router.push(`/search?q=${encodeURIComponent(next)}`)}
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Open map"
            nativeButton={false}
            render={<Link href={mapHref} />}
          >
            <MapIcon />
          </Button>
        </div>

        <form
          role="search"
          className="flex flex-wrap gap-2 max-md:hidden"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(typed ? `/search?q=${encodeURIComponent(typed)}` : "/search");
          }}
        >
          <InputGroup className="h-10 min-w-56 flex-1 max-md:basis-full">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              value={draft}
              maxLength={100}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Area, project, promoter or RERA no.…"
              autoComplete="off"
              spellCheck={false}
              aria-label="Search projects"
            />
            {draft && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="Clear search"
                  onClick={() => {
                    setDraft("");
                    if (q) router.push("/search");
                  }}
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <Button type="submit" size="lg" className="h-10 max-md:h-10 max-md:flex-1">
            Search
          </Button>
          {/* Carries what was typed. With nothing typed, it opens the whole map. */}
          <Button variant="outline" size="lg" className="h-10 max-md:h-10 max-md:flex-1" nativeButton={false} render={<Link href={mapHref} />}>
            <MapIcon data-icon="inline-start" />
            Open map
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5 max-md:hidden">
          {AREA_SHORTCUTS.map((s) => (
            <Button key={s} variant="outline" size="xs" nativeButton={false} render={<Link href={`/search?q=${encodeURIComponent(s)}`} />}>
              {s}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[18rem_1fr]">
          <aside className={cn("min-w-0 lg:sticky lg:top-4 lg:block", !panelOpen && "hidden")}>
            <PropertyFilters
              filters={filters}
              unit={unit}
              typeCounts={typeCounts}
              active={active}
              onChange={setFilters}
              onClear={() => clearFilters(filters, setFilters)}
              className="max-md:max-h-none lg:max-h-[calc(100vh-2rem)]"
            />
            {/* On phones the panel pushes the Filters button down the page, so it closes from here. */}
            <Button className="mt-2 w-full md:hidden" onClick={() => setPanelOpen(false)}>
              {loading || updating ? "Loading projects…" : `Show ${matching.toLocaleString("en-IN")} ${matching === 1 ? "project" : "projects"}`}
            </Button>
          </aside>

          <section className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="lg:hidden"
                aria-expanded={panelOpen}
                onClick={() => setPanelOpen(!panelOpen)}
              >
                <SlidersHorizontalIcon data-icon="inline-start" />
                Filters
                {active > 0 && <Badge>{active}</Badge>}
              </Button>
              <p role="status" className="flex min-w-40 flex-1 items-center gap-2 text-sm text-muted-foreground max-md:order-last max-md:basis-full">
                {(loading || updating) && <Loader2Icon className="size-3.5 shrink-0 animate-spin" aria-hidden />}
                <span className="min-w-0">
                  {error
                    ? "Could not load projects."
                    : loading || updating
                      ? "Loading projects…"
                      : summary.data?.closeMatch
                        ? `No exact match for “${q}”. Showing ${matching.toLocaleString("en-IN")} close ${matching === 1 ? "match" : "matches"}`
                        : `${matching.toLocaleString("en-IN")} ${matching === 1 ? "project" : "projects"}${q ? ` matching “${q}”` : ""}`}
                  {!loading && !updating && hidden > 0 && ` · ${hidden.toLocaleString("en-IN")} hidden by filters`}
                </span>
              </p>
              <div className="w-56 max-w-full max-md:w-auto max-md:min-w-0 max-md:flex-1">
                <SortSelect value={sort} searching={!!q} onChange={setSort} />
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col gap-2" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : items.length === 0 && error ? (
              <LoadError
                message="Could not load projects."
                retrying={summary.isFetching || list.isFetching}
                onRetry={() => {
                  if (summary.isError) void summary.refetch();
                  if (list.isError) void list.refetch();
                }}
              />
            ) : items.length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyTitle>{q ? `No projects match “${q}”` : "No projects found"}</EmptyTitle>
                  <EmptyDescription>
                    {hidden > 0
                      ? "Every match is hidden by the filters."
                      : "Try fewer words, a locality name, a promoter name or a RERA number."}
                  </EmptyDescription>
                </EmptyHeader>
                {hidden > 0 && (
                  <Button variant="outline" size="sm" onClick={() => clearFilters(filters, setFilters)}>
                    Clear filters
                  </Button>
                )}
              </Empty>
            ) : (
              <ul className="flex flex-col border border-b-0">
                {items.map((p) => (
                  <ProjectRow key={p.id} p={p} inventory={inventory[p.id]} />
                ))}
              </ul>
            )}

            {left > 0 && !loading && (
              <Button
                variant="outline"
                size="sm"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage
                  ? "Loading…"
                  : `Show ${Math.min(PAGE_SIZE, left)} more · ${left.toLocaleString("en-IN")} left`}
              </Button>
            )}
          </section>
        </div>
      </div>
      <ScrollToTop />
    </div>
  );
}
