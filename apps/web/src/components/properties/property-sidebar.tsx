"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@niveshghar/ui/components/input-group";
import { ScrollArea } from "@niveshghar/ui/components/scroll-area";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { GitCompareIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";

import { ScrollToTop } from "@/components/scroll-to-top";
import Link from "next/link";

import { LoadError } from "@/components/load-error";

import { type InventoryMap, MAX_COMPARED, PAGE_SIZE, type SortKey } from "./constants";
import { LoginPrompt } from "./detail-tabs";
import type { FilterState } from "./filters";
import ProjectRow from "./project-row";
import PropertyFilters from "./property-filters";
import SortSelect from "./sort-select";
import { useAreaUnit } from "./use-area-unit";
import type { Property } from "./types";


type Props = {
  /** `saved` shows only the user's saved projects, so the map-view filters do not apply. */
  mode: "map" | "saved";
  /** The whole map with no search, so results are whatever is in view. */
  browsing: boolean;
  needsLogin: boolean;
  loading: boolean;
  /** A new map view or filter is being loaded; the previous results stay on screen meanwhile. */
  fetching: boolean;
  error: string | null;
  /** Tries the failed load again. */
  onRetry: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  sort: SortKey;
  onSortChange: (s: SortKey) => void;
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  onClearFilters: () => void;
  /** How many filters are on. */
  activeFilters: number;
  panelOpen: boolean;
  onPanelOpenChange: (open: boolean) => void;
  typeCounts: Map<string, number>;
  collapsed: boolean;
  /** Phones only: the list fills the screen over the map, which stays mounted at full size beneath it. */
  mobileList: boolean;
  inventory: InventoryMap;
  /** The projects loaded so far, in order. */
  results: Property[];
  /** How many match in all, so how many more "Show more" can bring. */
  matching: number;
  /** The submitted search, empty when browsing the map. */
  searchTerm: string;
  loadingMore: boolean;
  onShowMore: () => void;
  /** Nothing matched exactly; these are the closest spellings. */
  closeMatch: boolean;
  /** Matches the filters hide. */
  hiddenByFilters: number;
  selectedId: number | null;
  /** Opens the project in the map's preview. Without it, a click goes to the project's page. */
  onSelect?: (p: Property) => void;
  /** No map beside the list: it fills the page. */
  wide?: boolean;
  /** Shown beside the sort menu, such as the Saved page's map switch. */
  action?: React.ReactNode;
  total: number;
  flaggedCount: number;
  /** Empty for `saved`, where the box filters as you type. */
  onQuerySubmit: () => void;
  onQueryClear: () => void;
};

export default function PropertySidebar(props: Props) {
  const { loading, error, query, results, matching, total, flaggedCount } = props;
  const left = Math.max(0, matching - results.length);
  const savedMode = props.mode === "saved";
  const unit = useAreaUnit();
  const searching = props.searchTerm.length > 0;
  const status =
    (error
      ? "Could not load projects."
      : loading
        ? "Loading projects…"
        : savedMode
          ? props.needsLogin
            ? "Login required"
            : `${matching.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} saved`
          : props.closeMatch
            ? `No exact match for “${props.searchTerm}”. Showing ${total.toLocaleString("en-IN")} close ${total === 1 ? "match" : "matches"}${props.fetching ? " · updating…" : ""}`
            : `${matching.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} ${props.browsing ? "in this map view" : "matching"}${props.fetching ? " · updating…" : ""}`) +
    (flaggedCount > 0 ? ` · ${flaggedCount.toLocaleString("en-IN")} without map location` : "");

  return (
    <aside
      className={cn(
        "h-full shrink-0 flex-col bg-background max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-10 max-md:h-auto max-md:w-full max-md:max-w-none",
        savedMode ? "max-md:bottom-0" : "max-md:bottom-14",
        props.wide
          ? "flex w-full"
          : cn(
              "w-96 max-w-[45%] border-r max-md:border-r-0",
              props.collapsed ? "md:hidden" : "md:flex",
              props.mobileList ? "max-md:flex" : "max-md:hidden",
            ),
      )}
    >
        <>
          <div className={cn("flex flex-col gap-3 p-3", props.wide && "gap-4 p-4")}>
            {/* Shaped like the search page: title, then search and map, then count, compare and sort. Beside the map
                the column is narrow, so the title is kept for screen readers only. */}
            {savedMode && (
              <div className={props.wide ? "flex flex-col gap-1" : "sr-only"}>
                <h1 className="text-2xl font-semibold max-md:text-xl">Saved projects</h1>
                <p className="text-sm text-muted-foreground">
                  Your shortlist. Search it, sort it, compare up to {MAX_COMPARED} side by side or see them on the map.
                </p>
              </div>
            )}
            {/* On phones the map has its own search bar below it. Saved projects filter here, as you type. */}
            <div className={cn("flex gap-2", !savedMode && "max-md:hidden")}>
            <form
              className="min-w-0 flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                props.onQuerySubmit();
              }}
            >
              <InputGroup className={cn(savedMode && "h-10")}>
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  value={query}
                  onChange={(e) => props.onQueryChange(e.target.value)}
                  placeholder={savedMode ? "Search saved properties…" : "Search project, promoter, address, RERA no.…"}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Search projects"
                  maxLength={100}
                />
                {query && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-xs" className="max-md:size-10" aria-label="Clear search" onClick={props.onQueryClear}>
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </form>
            {savedMode && props.action}
            </div>

            <div className="flex items-center gap-2">
              {!savedMode && (
                <Button
                  variant="outline"
                  className="max-md:hidden"
                  aria-expanded={props.panelOpen}
                  onClick={() => props.onPanelOpenChange(!props.panelOpen)}
                >
                  <SlidersHorizontalIcon data-icon="inline-start" />
                  Filters
                  {props.activeFilters > 0 && <Badge>{props.activeFilters}</Badge>}
                </Button>
              )}
              {savedMode && (
                <p role="status" className="min-w-0 flex-1 text-sm text-muted-foreground">
                  {status}
                </p>
              )}
              {/* `matching`, not `total`: the ids come from the list as the search box narrows it. */}
              {savedMode && matching >= 2 && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  className="shrink-0"
                  render={<Link href={`/compare?ids=${results.slice(0, MAX_COMPARED).map((p) => p.id).join(",")}`} />}
                >
                  <GitCompareIcon data-icon="inline-start" />
                  {matching > MAX_COMPARED ? `Compare first ${MAX_COMPARED}` : "Compare"}
                </Button>
              )}
              <div className={savedMode ? "w-40 shrink-0" : "min-w-0 flex-1"}>
                <SortSelect value={props.sort} searching={searching} onChange={props.onSortChange} />
              </div>
            </div>

            {!savedMode && props.panelOpen && (
              <PropertyFilters
                // Phones open the filters as a sheet from the bottom bar instead (property-explorer.tsx).
                className="max-md:hidden"
                filters={props.filters}
                unit={unit}
                typeCounts={props.typeCounts}
                active={props.activeFilters}
                onChange={props.onFiltersChange}
                onClear={props.onClearFilters}
              />
            )}

            {!savedMode && <p className="text-xs text-muted-foreground">{status}</p>}
            {!savedMode && !loading && !error && props.hiddenByFilters > 0 && (
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                {props.hiddenByFilters.toLocaleString("en-IN")} hidden by filters
                <Button variant="link" size="xs" className="h-auto p-0" onClick={props.onClearFilters}>
                  Clear filters
                </Button>
              </p>
            )}
          </div>
          <Separator />
          <ScrollArea className="min-h-0 flex-1">
            {props.needsLogin ? (
              <div className={cn("p-3", props.wide && "p-4")}>
                <LoginPrompt title="Log in to see your saved properties" description="Save properties from the map and find them here." />
              </div>
            ) : error && results.length === 0 ? (
              <LoadError className={cn("p-3", props.wide && "p-4")} message="Could not load projects." onRetry={props.onRetry} retrying={props.fetching} />
            ) : loading ? (
              <div className={cn("flex flex-col gap-2 p-3", props.wide && "p-4")}>
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>
                    {savedMode && total === 0
                      ? "No saved properties yet"
                      : searching && [...props.searchTerm.replace(/[^\p{L}\p{N}]/gu, "")].length < 2
                        ? "Type a little more"
                        : searching && total === 0
                          ? `No projects match “${props.searchTerm}”`
                          : "No projects found"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {savedMode
                      ? total === 0
                        ? "Search for a project and press Save."
                        : "Try a different search."
                      : searching && [...props.searchTerm.replace(/[^\p{L}\p{N}]/gu, "")].length < 2
                        ? "Use at least two letters: a locality, project, promoter or RERA number."
                        : searching && total === 0
                          ? "Try fewer words, a locality name, a promoter name or a RERA number."
                          : total > 0
                            ? "Every match is hidden by the filters. Use Clear filters above."
                            : "Nothing here yet. Move the map or search for a place."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className={"flex flex-col max-md:pb-20"}>
                {results.map((p) => (
                  <ProjectRow
                    key={p.id}
                    p={p}
                    inventory={props.inventory[p.id]}
                    current={p.id === props.selectedId}
                    onSelect={props.onSelect}
                  />
                ))}
                {left > 0 && (
                  <li className="p-3">
                    <Button variant="outline" size="sm" className="w-full" disabled={props.loadingMore} onClick={props.onShowMore}>
                      {props.loadingMore ? "Loading…" : `Show ${Math.min(PAGE_SIZE, left)} more · ${left.toLocaleString("en-IN")} left`}
                    </Button>
                  </li>
                )}
              </ul>
            )}
            <ScrollToTop />
          </ScrollArea>
        </>
    </aside>
  );
}
