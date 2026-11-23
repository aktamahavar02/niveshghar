"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@niveshghar/ui/components/dialog";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import {
  ListIcon,
  Loader2Icon,
  LocateFixedIcon,
  MapIcon,
  PanelLeftIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { authClient } from "@/lib/auth-client";
import { replaceParams } from "@/lib/url-params";
import { trpc } from "@/utils/trpc";

import {
  hasLocation,
  PAGE_SIZE,
  type SortKey,
  sortProperties,
} from "./constants";
import {
  activeFilterCount,
  clearFilters,
  type FilterState,
  toCriteria,
} from "./filters";
import {
  patchSlot,
  readPendingPlace,
  readPreferences,
  readSlot,
  savePreferences,
  scopeFor,
  setPendingPlace,
} from "./map-state";
import { filterParams, readUrlFilters } from "./url-filters";
import MobileSearch from "./mobile-search";
import PlaceSearch, { type Place } from "./place-search";
import { boundsOf } from "@/components/map/geo";

import PropertyMap, { type MapPick } from "./property-map";
import PropertyFilters from "./property-filters";
import PropertyPreview from "./property-preview";
import PropertySidebar from "./property-sidebar";
import { useAreaUnit } from "./use-area-unit";
import { useDebounced } from "./use-debounced";
import { useMyLocation } from "./use-my-location";

type View = {
  zoom: number;
  bbox: { south: number; north: number; west: number; east: number };
};

/** Until the map reports its first view. */
const START_ZOOM = 14;

const SAVED_MAP_KEY = "niveshghar:saved-map";
function readSavedMap() {
  try {
    return localStorage.getItem(SAVED_MAP_KEY) === "1";
  } catch {
    return false;
  }
}

export default function PropertyExplorer({
  mode,
  q,
}: {
  mode: "map" | "saved";
  q: string;
}) {
  const router = useRouter();
  const savedMode = mode === "saved";
  // The whole map with no search: the server sends only what is in view, so ask again when it moves.
  const browsing = !savedMode && !q;
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = !!session;
  const [draft, setDraft] = useState(q);
  // This component only runs in the browser (see property-map-loader), so storage is safe to read here.
  // A link naming filters or a sort wins over the ones remembered in this browser.
  const [remembered] = useState(() => {
    const prefs = readPreferences();
    return { ...prefs, ...readUrlFilters(prefs) };
  });
  const [collapsed, setCollapsed] = useState(remembered.collapsed);
  // Phones show the list or the map, not both. Saved projects start on the list, the map on the map.
  const [mobileList, setMobileList] = useState(savedMode);
  const [previewFocus, setPreviewFocus] = useState(false);
  // Saved projects open as a plain list; the map beside it is opt-in and remembered on this device.
  const [savedMap, setSavedMap] = useState(readSavedMap);
  const listOnly = savedMode && !savedMap;
  const toggleSavedMap = () => {
    const next = !savedMap;
    setSavedMap(next);
    setMobileList(true);
    try {
      localStorage.setItem(SAVED_MAP_KEY, next ? "1" : "0");
    } catch {
      // Private windows can refuse storage; the choice then lasts until the page is reloaded.
    }
  };
  // Decides how many markers the server sends. It only needs reading once: a phone stays a phone.
  const [compact] = useState(
    () => window.matchMedia("(max-width: 767px)").matches,
  );
  const [sort, setSort] = useState<SortKey>(remembered.sort);
  const [panelOpen, setPanelOpen] = useState(remembered.panelOpen);
  const [filters, setFilters] = useState<FilterState>(remembered.filters);
  /** Phones only: the filters open as a sheet from the bottom bar, over the map or the list. */
  const [filterSheet, setFilterSheet] = useState(false);
  const unit = useAreaUnit();
  const [view, setView] = useState<View | null>(null);
  const debouncedView = useDebounced(view, 300);
  const scope = scopeFor(mode, q);
  const [selectedId, setSelectedId] = useState(() => {
    const linked = Number(new URLSearchParams(window.location.search).get("project"));
    return Number.isInteger(linked) && linked > 0 ? linked : (readSlot(scope).selectedId ?? null);
  });
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null);
  // The last project picked: it may be in neither the page of the list nor the map's groups.
  const [picked, setPicked] = useState<MapPick | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  // "Show more" is per search: a new search starts again at the first page.
  const [pages, setPages] = useState({ scope: "", count: 1 });

  useEffect(() => {
    savePreferences({ collapsed, sort, panelOpen, filters });
  }, [collapsed, sort, panelOpen, filters]);

  // Filters, sort and the open project in the URL, so a refresh, Back or a shared link shows the same.
  useEffect(() => {
    replaceParams({ ...filterParams(filters, sort), project: selectedId != null ? String(selectedId) : null });
    // `q`: a new search replaces the URL, which then needs these again.
  }, [filters, sort, selectedId, q]);

  // Each search, the whole map and the Saved tab keep their own open project. Not on the first render, where a
  // project named in the URL may already be open.
  const slotScope = useRef(scope);
  useEffect(() => {
    if (slotScope.current === scope) return;
    slotScope.current = scope;
    setSelectedId(readSlot(scope).selectedId ?? null);
  }, [scope]);

  // A place belongs to the open map. Coming back to it from a search must not fly there again,
  // unless one was picked on the way here.
  useEffect(() => setPlace(readPendingPlace()), [scope]);

  // The URL owns the search, so back, forward and shared links land on the same results.
  useEffect(() => setDraft(q), [q]);

  const scoped = {
    ...(browsing ? { bbox: debouncedView?.bbox } : { query: q }),
    criteria: toCriteria(filters, unit),
  };
  const search = useQuery({
    // A search is not tied to the viewport, but its groups still depend on the zoom.
    ...trpc.rera.search.queryOptions({
      ...scoped,
      zoom: debouncedView?.zoom ?? START_ZOOM,
      compact,
    }),
    enabled: !savedMode && (!browsing || !!debouncedView),
    placeholderData: keepPreviousData, // keep the old markers on screen while the next results load
    staleTime: 60_000,
  });
  const list = useInfiniteQuery({
    ...trpc.rera.list.infiniteQueryOptions(
      { ...scoped, sort },
      {
        getNextPageParam: (last) => last.nextOffset,
        placeholderData: keepPreviousData,
        staleTime: 60_000,
      },
    ),
    enabled: !savedMode && (!browsing || !!debouncedView),
  });
  const savedQuery = useQuery({
    ...trpc.rera.saved.queryOptions(),
    enabled: savedMode && signedIn,
  });
  const data = search.data;
  const needsLogin = savedMode && !sessionPending && !signedIn;
  const savedData = signedIn ? savedQuery.data : undefined;
  const updating = savedMode
    ? savedQuery.isFetching
    : search.isFetching ||
      (list.isFetching && !list.isFetchingNextPage) ||
      (browsing && view !== debouncedView);
  const listPages = list.data?.pages ?? [];
  const inventory = savedMode
    ? (savedData?.inventory ?? {})
    : Object.assign(
        {},
        data?.inventory,
        ...listPages.map((page) => page.inventory),
      );
  const failure = savedMode ? savedQuery.error : (search.error ?? list.error);
  const error = failure ? failure.message : null;
  const loading = savedMode
    ? !needsLogin && !savedData && !error
    : (!data || !list.data) && !error;

  // Saved projects are all in the browser, so the search box filters them as you type.
  const needle = draft.trim().toLowerCase();
  const savedMarkers = savedData?.markers ?? [];
  const savedResults = sortProperties(
    savedMarkers.filter(
      (p) =>
        !needle ||
        [p.name, p.promoter, p.address].some((f) =>
          f?.toLowerCase().includes(needle),
        ),
    ),
    sort,
    inventory,
  );
  const listItems = listPages.flatMap((page) => page.items);
  // The server sorts and pages the map's list. Saved projects are few and all in the browser already.
  const savedShown = PAGE_SIZE * (pages.scope === scope ? pages.count : 1);
  const results = savedMode ? savedResults.slice(0, savedShown) : listItems;
  const matching = savedMode
    ? savedResults.length
    : (data?.counts.matching ?? 0);
  const markers = savedMode ? savedResults : (data?.markers ?? []);
  const typeCounts = new Map(Object.entries(data?.counts.byType ?? {}));

  const select = (p: MapPick) => {
    setSelectedId(p.id);
    setPicked(p);
    // On a phone the list goes away with the row that had focus, so the preview takes it.
    setPreviewFocus(mobileList && window.matchMedia("(max-width: 767px)").matches);
    setMobileList(false);
    if (p.lat != null && p.lng != null) setFocus({ lat: p.lat, lng: p.lng });
    patchSlot(scope, { selectedId: p.id });
  };
  const selected =
    picked?.id === selectedId
      ? picked
      : ([...markers, ...listItems].find((p) => p.id === selectedId) ?? null);
  const located = savedMode ? savedResults.filter(hasLocation) : [];
  const fitArea = savedMode
    ? located.length
      ? boundsOf(located)
      : null
    : (data?.bounds ?? null);

  const closePreview = () => {
    setSelectedId(null);
    patchSlot(scope, { selectedId: null });
  };

  /** Only the open map follows a place, so a search has to give way to it first. */
  const goToPlace = (next: Place) => {
    closePreview();
    setMobileList(false);
    if (browsing) {
      setPlace(next);
      return;
    }
    setPendingPlace(next);
    router.push("/map");
  };
  const { locating, locate } = useMyLocation(goToPlace);

  const submit = () => {
    if (savedMode) return;
    const next = draft.trim();
    router.push(next ? `/map?q=${encodeURIComponent(next)}` : "/map");
  };

  const clear = () => {
    setDraft("");
    if (!savedMode && !browsing) router.push("/map");
  };

  return (
    <div className="flex h-full w-full max-md:relative max-md:isolate max-md:flex-col">
      <PropertySidebar
        mode={mode}
        browsing={browsing}
        needsLogin={needsLogin}
        loading={loading}
        fetching={updating}
        error={error}
        onRetry={() => {
          if (savedMode) void savedQuery.refetch();
          else {
            if (search.isError) void search.refetch();
            if (list.isError) void list.refetch();
          }
        }}
        query={draft}
        onQueryChange={setDraft}
        onQuerySubmit={submit}
        onQueryClear={clear}
        sort={sort}
        filters={filters}
        onFiltersChange={setFilters}
        onClearFilters={() => clearFilters(filters, setFilters)}
        activeFilters={activeFilterCount(filters, unit)}
        panelOpen={panelOpen}
        onPanelOpenChange={setPanelOpen}
        typeCounts={typeCounts}
        inventory={inventory}
        onSortChange={setSort}
        results={results}
        matching={matching}
        searchTerm={savedMode ? "" : q}
        loadingMore={list.isFetchingNextPage}
        onShowMore={() => {
          if (savedMode)
            setPages({
              scope,
              count: (pages.scope === scope ? pages.count : 1) + 1,
            });
          else void list.fetchNextPage();
        }}
        closeMatch={data?.closeMatch ?? false}
        hiddenByFilters={
          savedMode ? 0 : Math.max(0, (data?.counts.total ?? 0) - matching)
        }
        selectedId={selectedId}
        onSelect={listOnly ? undefined : select}
        wide={listOnly}
        action={
          savedMode && signedIn ? (
            <Button
              variant="outline"
              className="h-10 shrink-0"
              aria-pressed={savedMap}
              onClick={toggleSavedMap}
            >
              <MapIcon data-icon="inline-start" />
              {savedMap ? "Hide map" : "Show map"}
            </Button>
          ) : undefined
        }
        total={savedMode ? savedMarkers.length : (data?.counts.total ?? 0)}
        flaggedCount={
          savedMode
            ? savedResults.length - located.length
            : (data?.counts.unlocated ?? 0)
        }
        collapsed={collapsed}
        mobileList={mobileList}
      />
      {!listOnly && (
      <div className="@container relative isolate min-w-0 flex-1">
        <PropertyMap
          properties={markers}
          clusters={savedMode ? [] : (data?.clusters ?? [])}
          polygons={(savedMode ? savedData?.polygons : data?.polygons) ?? {}}
          fitKey={scope}
          fitTo={
            browsing || (!savedMode && search.isPlaceholderData)
              ? null
              : fitArea
          }
          savedView={() => readSlot(scope).view}
          onViewChange={setView}
          criteria={toCriteria(filters, unit)}
          browsing={browsing}
          onMoved={(v) => patchSlot(scope, { view: v })}
          inventory={inventory}
          selected={selected}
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
        {selectedId != null && (
          <PropertyPreview
            key={selectedId}
            id={selectedId}
            onClose={closePreview}
            takeFocus={previewFocus}
          />
        )}
        {updating && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-10 left-1/2 z-[1000] whitespace-nowrap max-md:top-3 max-md:bottom-auto max-md:left-3 max-md:translate-x-0 flex -translate-x-1/2 items-center gap-2 border bg-background px-3 py-1.5 text-xs shadow-md"
          >
            <Loader2Icon className="size-3.5 animate-spin" />
            {loading ? "Loading projects…" : "Updating projects…"}
          </div>
        )}
        {/* Tab attached to the sidebar's right edge; same surface colors as the sidebar. */}
        <Button
          variant="outline"
          size="icon"
          // 12px down and 32px tall: level with the sidebar's search box and the map's place search.
          className="absolute top-3 left-0 z-[1000] rounded-l-none max-md:hidden border-l-0 border-border bg-background shadow-md hover:bg-muted dark:border-border dark:bg-background dark:hover:bg-muted"
          aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
        >
          <PanelLeftIcon />
        </Button>
      </div>
      )}
      {/* Below the map rather than over it, so the map's logo and terms stay visible as Google requires. */}
      {!savedMode && (
        <div className="flex h-14 shrink-0 items-center gap-1.5 border-t bg-background px-2 md:hidden">
          <MobileSearch
            className="min-w-0 flex-1"
            value={place?.name ?? q}
            initial={q}
            onClear={() => {
              if (place) setPlace(null);
              else clear();
            }}
            onPlace={goToPlace}
            onProject={select}
            onSubmit={(next) =>
              router.push(`/map?q=${encodeURIComponent(next)}`)
            }
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Show projects near my location"
            disabled={locating}
            onClick={locate}
          >
            {locating ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <LocateFixedIcon />
            )}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="relative"
            aria-label="Filters"
            aria-haspopup="dialog"
            aria-expanded={filterSheet}
            onClick={() => setFilterSheet(true)}
          >
            <SlidersHorizontalIcon />
            {activeFilterCount(filters, unit) > 0 && (
              <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1">
                {activeFilterCount(filters, unit)}
              </Badge>
            )}
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={mobileList ? "Show map" : "Show list"}
            onClick={() => setMobileList(!mobileList)}
          >
            {mobileList ? <MapIcon /> : <ListIcon />}
          </Button>
        </div>
      )}
      {/*
        Phones: the filters slide up from the bottom bar that opened them, in reach of the thumb, with the whole
        screen to scroll in. They apply as they change; the button at the foot only closes the sheet.
      */}
      {!savedMode && (
        <Dialog open={filterSheet} onOpenChange={setFilterSheet}>
          <DialogContent className="top-auto bottom-0 left-0 max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 gap-0 border-x-0 border-b-0 p-0 pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-out data-starting-style:translate-y-full data-starting-style:scale-100 data-starting-style:opacity-100 data-ending-style:translate-y-full data-ending-style:scale-100 data-ending-style:opacity-100 sm:max-w-none md:hidden">
            <div className="flex flex-col gap-0.5 border-b px-4 pt-4 pb-3 pr-14">
              <DialogTitle className="text-base">Filters</DialogTitle>
              <DialogDescription>
                {activeFilterCount(filters, unit) > 0
                  ? `${activeFilterCount(filters, unit)} on · results update as you change them`
                  : "Results update as you change them"}
              </DialogDescription>
            </div>
            <PropertyFilters
              className="max-h-none min-h-0 flex-1 overscroll-contain border-0 p-4"
              filters={filters}
              unit={unit}
              typeCounts={typeCounts}
              active={activeFilterCount(filters, unit)}
              onChange={setFilters}
              onClear={() => clearFilters(filters, setFilters)}
            />
            <div className="border-t p-3">
              <Button size="lg" className="h-12 w-full text-sm" onClick={() => setFilterSheet(false)}>
                {updating
                  ? "Updating…"
                  : `Show ${matching.toLocaleString("en-IN")} ${matching === 1 ? "project" : "projects"}`}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {/* The sheet covers this spot while a project is open, and has its own close button. */}
      {savedMode && !listOnly && (mobileList || selectedId == null) && (
        <Button
          size="lg"
          className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 shadow-lg active:not-aria-[haspopup]:-translate-x-1/2 md:hidden"
          onClick={() => setMobileList(!mobileList)}
        >
          {mobileList ? (
            <MapIcon data-icon="inline-start" />
          ) : (
            <ListIcon data-icon="inline-start" />
          )}
          {mobileList ? "Show map" : "Show list"}
        </Button>
      )}
    </div>
  );
}
