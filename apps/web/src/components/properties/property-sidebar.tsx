"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@niveshghar/ui/components/input-group";
import { Label } from "@niveshghar/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@niveshghar/ui/components/radio-group";
import { ScrollArea } from "@niveshghar/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { MapPinIcon, MapPinOffIcon, SearchIcon, XIcon } from "lucide-react";
import Link from "next/link";

import {
  colorFor,
  colorForKey,
  hasLocation,
  type InventoryMap,
  inrCompact,
  pricePerArea,
  type Recency,
  type SortKey,
  soldPercent,
  AREA_UNIT_INFO,
  sortOptions,
  startingCost,
  TYPE_ORDER,
} from "./constants";
import { LoginPrompt } from "./detail-tabs";
import SaveButton from "./save-button";
import TypeDot from "./type-dot";
import { useAreaUnit } from "./use-area-unit";
import type { Property } from "./types";

const LIST_LIMIT = 100;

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
  selectedId: number | null;
  onSelect: (p: Property) => void;
  total: number;
  flaggedCount: number;
  counts: Map<string, number>;
  hiddenTypes: Set<string>;
  onToggleType: (type: string) => void;
  /** Empty for `saved`, where the box filters as you type. */
  onQuerySubmit: () => void;
  onQueryClear: () => void;
};

export default function PropertySidebar(props: Props) {
  const { loading, error, query, results, total, flaggedCount, counts, hiddenTypes } = props;
  const savedMode = props.mode === "saved";
  const unit = useAreaUnit();
  const sortChoices = sortOptions(unit);

  return (
    <aside
      className={`h-full w-96 max-w-[45%] shrink-0 flex-col border-r bg-background ${props.collapsed ? "hidden" : "flex"}`}
    >
        <>
          <div className="flex flex-col gap-3 p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                props.onQuerySubmit();
              }}
            >
              <InputGroup>
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  value={query}
                  onChange={(e) => props.onQueryChange(e.target.value)}
                  placeholder={savedMode ? "Search saved properties" : "Search project, promoter, address, RERA no."}
                  aria-label="Search projects"
                  maxLength={100}
                />
                {query && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={props.onQueryClear}>
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </form>

            {!savedMode && (
              <>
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

              </>
            )}

            <Select
              value={props.sort}
              onValueChange={(v) => props.onSortChange(v as SortKey)}
              items={sortChoices}
            >
              <SelectTrigger className="w-full" aria-label="Sort projects">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {sortChoices.map((o) => (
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
                  : savedMode
                    ? props.needsLogin
                      ? "Login required"
                      : `${results.length} of ${total} saved`
                    : `${results.length} of ${total} ${props.browsing ? "in this map view" : "matching"}${props.fetching ? " · updating…" : ""}`}
              {flaggedCount > 0 && ` · ${flaggedCount} without map location`}
            </p>
          </div>
          <Separator />
          <ScrollArea className="min-h-0 flex-1">
            {props.needsLogin ? (
              <div className="p-3">
                <LoginPrompt title="Login to see your saved properties" description="Save properties from the map and find them here." />
              </div>
            ) : loading ? (
              <div className="flex flex-col gap-2 p-3">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{savedMode && total === 0 ? "No saved properties yet" : "No projects found"}</EmptyTitle>
                  <EmptyDescription>
                    {savedMode
                      ? total === 0
                        ? "Search for a project and press Save."
                        : "Try a different search."
                      : "Try a different search or change the filters."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col">
                {results.slice(0, LIST_LIMIT).map((p) => (
                  <li key={p.id} className="relative">
                    <SaveButton projectId={p.id} className="absolute top-1.5 right-1.5 z-10" />
                    <Link
                      href={`/projects/${p.id}`}
                      aria-current={p.id === props.selectedId ? "true" : undefined}
                      // Opens the preview. A link still, so a new tab goes straight to the full page.
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                        e.preventDefault();
                        props.onSelect(p);
                      }}
                      className="flex w-full flex-col gap-1 border-b py-2.5 pr-10 pl-3 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none aria-[current]:bg-muted"
                    >
                      <span className="flex items-center gap-2">
                        <TypeDot color={colorFor(p.projectType)} />
                        <span className="truncate text-sm font-medium">{p.name}</span>
                      </span>
                      <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                        {hasLocation(p) ? (
                          <MapPinIcon className="size-3 shrink-0" />
                        ) : (
                          <MapPinOffIcon className="size-3 shrink-0" aria-hidden />
                        )}
                        <span className="truncate">{p.address ?? "No address"}</span>
                        {!hasLocation(p) && <span className="shrink-0">· not on map</span>}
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
                        {pricePerArea(p, unit) != null && (
                          <Badge variant="outline">
                            ₹{pricePerArea(p, unit)!.toLocaleString("en-IN")}/{AREA_UNIT_INFO[unit].short}
                          </Badge>
                        )}
                        <span className="truncate text-xs text-muted-foreground">{p.promoter ?? "—"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {results.length > LIST_LIMIT && (
                  <li className="p-3 text-center text-xs text-muted-foreground">
                    Showing first {LIST_LIMIT}. All matches are on the map.
                  </li>
                )}
              </ul>
            )}
          </ScrollArea>
        </>
    </aside>
  );
}
