"use client";
import { Button } from "@niveshghar/ui/components/button";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2Icon, PanelLeftIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

import { hasLocation, PAGE_SIZE, type Recency, type SortKey, sortProperties } from "./constants";
import { patchSlot, readFilters, readSlot, saveFilters, scopeFor } from "./map-state";
import PlaceSearch, { type Place } from "./place-search";
import PropertyMap from "./property-map";
import PropertyPreview from "./property-preview";
import PropertySidebar from "./property-sidebar";
import type { Property } from "./types";
import { useDebounced } from "./use-debounced";

type View = { zoom: number; bbox: { south: number; north: number; west: number; east: number } };

/** Above the server's outline threshold, so results get outlines whenever there are few enough. */
const ALWAYS_OUTLINE_ZOOM = 20;

export default function PropertyExplorer({ mode, q }: { mode: "map" | "saved"; q: string }) {
  const router = useRouter();
  const savedMode = mode === "saved";
  // The whole map with no search: the server sends only what is in view, so ask again when it moves.
  const browsing = !savedMode && !q;
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = !!session;
  const [draft, setDraft] = useState(q);
  // This component only runs in the browser (see property-map-loader), so storage is safe to read here.
  const [remembered] = useState(readFilters);
  const [collapsed, setCollapsed] = useState(remembered.collapsed);
  const [hideFullyBooked, setHideFullyBooked] = useState(remembered.hideFullyBooked);
  const [recency, setRecency] = useState<Recency>(remembered.recency);
  const [sort, setSort] = useState<SortKey>(remembered.sort);
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(() => new Set(remembered.hiddenTypes));
  const [view, setView] = useState<View | null>(null);
  const debouncedView = useDebounced(view, 300);
  const scope = scopeFor(mode, q);
  const [selectedId, setSelectedId] = useState(() => readSlot(scope).selectedId ?? null);
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  // "Show more" is per search: a new search starts again at the first page.
  const [pages, setPages] = useState({ scope: "", count: 1 });

  useEffect(() => {
    saveFilters({ collapsed, hideFullyBooked, recency, sort, hiddenTypes: [...hiddenTypes] });
  }, [collapsed, hideFullyBooked, recency, sort, hiddenTypes]);

  // Each search, the whole map and the Saved tab keep their own open project.
  useEffect(() => setSelectedId(readSlot(scope).selectedId ?? null), [scope]);

  // A place belongs to the open map. Coming back to it from a search must not fly there again.
  useEffect(() => setPlace(null), [scope]);

  // The URL owns the search, so back, forward and shared links land on the same results.
  useEffect(() => setDraft(q), [q]);

  const search = useQuery({
    ...trpc.rera.search.queryOptions({
      ...(browsing
        ? { bbox: debouncedView?.bbox, zoom: debouncedView?.zoom ?? 14 }
        : { query: q, zoom: ALWAYS_OUTLINE_ZOOM }),
      hiddenTypes: [...hiddenTypes].sort(),
      hideFullyBooked,
      recentOnly: recency === "recent",
    }),
    enabled: !savedMode && (!browsing || !!debouncedView),
    placeholderData: keepPreviousData, // keep the old markers on screen while the next results load
    staleTime: 60_000,
  });
  const savedQuery = useQuery({ ...trpc.rera.saved.queryOptions(), enabled: savedMode && signedIn });
  const data = search.data;
  const needsLogin = savedMode && !sessionPending && !signedIn;
  const savedData = signedIn ? savedQuery.data : undefined;
  const updating = savedMode ? savedQuery.isFetching : search.isFetching || (browsing && view !== debouncedView);
  const inventory = (savedMode ? savedData?.inventory : data?.inventory) ?? {};
  const failure = savedMode ? savedQuery.error : search.error;
  const error = failure ? failure.message : null;
  const loading = savedMode ? !needsLogin && !savedData && !error : !data && !error;

  // Saved projects are all in the browser, so the search box filters them as you type.
  const needle = draft.trim().toLowerCase();
  const savedMarkers = savedData?.markers ?? [];
  const markers = savedMode
    ? savedMarkers.filter((p) => !needle || [p.name, p.promoter, p.address].some((f) => f?.toLowerCase().includes(needle)))
    : (data?.markers ?? []);
  const results = sortProperties(markers, sort, inventory);
  const counts = new Map(Object.entries(data?.counts.byType ?? {}));

  const shown = PAGE_SIZE * (pages.scope === scope ? pages.count : 1);
  const select = (p: Property) => {
    setSelectedId(p.id);
    if (hasLocation(p)) setFocus({ lat: p.lat, lng: p.lng });
    patchSlot(scope, { selectedId: p.id });
  };

  const showAllFilters = () => {
    setHideFullyBooked(false);
    setRecency("all");
    setHiddenTypes(new Set());
  };

  const closePreview = () => {
    setSelectedId(null);
    patchSlot(scope, { selectedId: null });
  };

  const submit = () => {
    if (savedMode) return;
    const next = draft.trim();
    router.push(next ? `/map?q=${encodeURIComponent(next)}` : "/map");
  };

  const clear = () => {
    setDraft("");
    if (!savedMode && !browsing) router.push("/map");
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
        mode={mode}
        browsing={browsing}
        needsLogin={needsLogin}
        loading={loading}
        fetching={updating}
        error={error}
        query={draft}
        onQueryChange={setDraft}
        onQuerySubmit={submit}
        onQueryClear={clear}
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
        searchTerm={savedMode ? "" : q}
        shown={shown}
        onShowMore={() => setPages({ scope, count: (pages.scope === scope ? pages.count : 1) + 1 })}
        closeMatch={data?.closeMatch ?? false}
        hiddenByFilters={savedMode ? 0 : Math.max(0, (data?.counts.total ?? 0) - results.length)}
        onShowAllFilters={showAllFilters}
        selectedId={selectedId}
        onSelect={select}
        total={savedMode ? savedMarkers.length : (data?.counts.total ?? 0)}
        flaggedCount={results.filter((p) => !hasLocation(p)).length}
        counts={counts}
        hiddenTypes={hiddenTypes}
        onToggleType={toggleType}
        collapsed={collapsed}
      />
      <div className="relative isolate min-w-0 flex-1">
        <PropertyMap
          properties={results}
          polygons={(savedMode ? savedData?.polygons : data?.polygons) ?? {}}
          fitKey={scope}
          fitTo={browsing || (!savedMode && search.isPlaceholderData) ? [] : results}
          savedView={() => readSlot(scope).view}
          onViewChange={setView}
          onMoved={(v) => patchSlot(scope, { view: v })}
          inventory={inventory}
          selected={results.find((p) => p.id === selectedId) ?? null}
          focus={focus}
          place={place}
          onSelect={select}
        />
        {browsing && (
          <PlaceSearch
            onPick={(next) => {
              closePreview();
              setPlace(next);
            }}
            onClear={() => setPlace(null)}
          />
        )}
        {selectedId != null && <PropertyPreview key={selectedId} id={selectedId} onClose={closePreview} />}
        {updating && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute top-3 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 border bg-background px-3 py-1.5 text-xs shadow-md"
          >
            <Loader2Icon className="size-3.5 animate-spin" />
            {loading ? "Loading projects…" : "Updating projects…"}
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
