"use client";
import { Button } from "@niveshghar/ui/components/button";
import { Loader2Icon, PanelLeftIcon } from "lucide-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { trpc } from "@/utils/trpc";

import { type Recency, type SortKey, sortProperties } from "./constants";
import PropertyMap from "./property-map";
import PropertySidebar from "./property-sidebar";
import type { Property } from "./types";

type View = { zoom: number; bbox: { south: number; north: number; west: number; east: number } };

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function PropertyExplorer() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Property | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [hideFullyBooked, setHideFullyBooked] = useState(true);
  const [recency, setRecency] = useState<Recency>("all");
  const [sort, setSort] = useState<SortKey>("relevance");
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(new Set());
  const [view, setView] = useState<View | null>(null);

  // The server only sends what is in the map view (or matches the search), so ask again when it changes.
  const debouncedView = useDebounced(view, 300);
  const debouncedQuery = useDebounced(query.trim(), 250);
  const search = useQuery({
    ...trpc.rera.search.queryOptions({
      bbox: debouncedView?.bbox,
      query: debouncedQuery || undefined,
      zoom: debouncedView?.zoom ?? 14,
      hiddenTypes: [...hiddenTypes].sort(),
      hideFullyBooked,
      recentOnly: recency === "recent",
    }),
    enabled: !!debouncedView,
    placeholderData: keepPreviousData, // keep the old markers on screen while the next view loads
    staleTime: 60_000,
  });
  const data = search.data;
  // Also true during the short debounce after the map moves, so feedback is instant.
  const updating = !!view && (search.isFetching || view !== debouncedView || query.trim() !== debouncedQuery);
  const inventory = data?.inventory ?? {};
  const error = search.error ? search.error.message : null;

  const results = sortProperties(data?.markers ?? [], sort, inventory);
  const counts = new Map(Object.entries(data?.counts.byType ?? {}));

  // Selecting a project (e.g. clicking the map) re-opens the sidebar so its details are visible.
  const select = (p: Property | null) => {
    setSelected(p);
    if (p) setCollapsed(false);
  };

  const toggleType = (t: string) =>
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (!next.delete(t)) next.add(t);
      return next;
    });

  return (
    <div className="flex h-full w-full">
      <PropertySidebar
        loading={!data && !error}
        fetching={updating}
        error={error}
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        recency={recency}
        onRecencyChange={setRecency}
        recentCount={data?.counts.recent ?? 0}
        hideFullyBooked={hideFullyBooked}
        onHideFullyBookedChange={setHideFullyBooked}
        fullyBookedCount={data?.counts.fullyBooked ?? 0}
        inventory={inventory}
        onSortChange={setSort}
        results={results}
        total={data?.counts.total ?? 0}
        flaggedCount={data?.flagged ?? 0}
        counts={counts}
        hiddenTypes={hiddenTypes}
        onToggleType={toggleType}
        selected={selected}
        onSelect={select}
        collapsed={collapsed}
      />
      <div className="relative min-w-0 flex-1">
        <PropertyMap
          properties={results}
          polygons={data?.polygons ?? {}}
          inventory={inventory}
          onViewChange={setView}
          selected={selected}
          onSelect={select}
        />
        {updating && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute top-3 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 border bg-background px-3 py-1.5 text-xs shadow-md"
          >
            <Loader2Icon className="size-3.5 animate-spin" />
            {data ? "Updating projects…" : "Loading projects…"}
          </div>
        )}
        {/* Tab attached to the sidebar's right edge; same surface colors as the sidebar. */}
        <Button
          variant="outline"
          size="icon-lg"
          className="absolute top-0 left-0 z-[1000] rounded-l-none border-l-0 border-border bg-background shadow-md hover:bg-muted dark:border-border dark:bg-background dark:hover:bg-muted"
          aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
        >
          <PanelLeftIcon />
        </Button>
      </div>
    </div>
  );
}
