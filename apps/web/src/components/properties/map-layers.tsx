"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Label } from "@niveshghar/ui/components/label";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, LayersIcon } from "lucide-react";
import { useState } from "react";

import { useMapProvider } from "@/components/map/provider";
import { contains } from "@/components/map/geo";
import type { Bounds, MapArea, MapLine, MapMarker } from "@/components/map/types";

/** Written by `pnpm fetch:transit` from OpenStreetMap. */
type TransitFile = {
  lines: {
    id: string;
    kind: "metro" | "brts";
    status: "open" | "construction";
    color: string;
    paths: [number, number][][];
  }[];
  stations: { id: string; name: string; lat: number; lng: number; status: "open" | "construction" }[];
};
/** Written by `pnpm fetch:watch` from OpenStreetMap. */
type WatchFile = {
  areas: { id: string; kind: "industrial" | "waste"; rings: [number, number][][] }[];
  lines: { id: string; kind: "power"; paths: [number, number][][] }[];
};
type Box = [number, number, number, number]; // south, west, north, east
/** Written by `pnpm fetch:talukas` from geoBoundaries: names, and where each level's border cells are. */
type TalukaIndex = {
  talukas: { id: string; name: string; district: string | null; lat: number; lng: number }[];
  /** Coarse to fine. A level applies from its `minZoom`; each cell file holds the borders inside `box`. */
  levels: { minZoom: number; cells: { file: string; box: Box }[] }[];
};
type TalukaCell = { borders: [number, number][][] };

type LayerKey = "metro" | "metroBuilding" | "brts" | "industrial" | "waste" | "power" | "talukas";
type Swatch = "line" | "faint-line" | "area";

const METRO_COLOR = "#2563eb";
const BRTS_COLOR = "#0f766e";

/** Every layer a visitor can switch, in the order the menu lists them. */
const LAYERS: { key: LayerKey; label: string; group: "transport" | "watch" | "borders"; color: string; swatch: Swatch }[] = [
  { key: "metro", label: "Metro", group: "transport", color: METRO_COLOR, swatch: "line" },
  { key: "metroBuilding", label: "Metro being built", group: "transport", color: METRO_COLOR, swatch: "faint-line" },
  { key: "brts", label: "BRTS", group: "transport", color: BRTS_COLOR, swatch: "line" },
  { key: "industrial", label: "Industrial area", group: "watch", color: "#7c3aed", swatch: "area" },
  { key: "waste", label: "Landfill or waste site", group: "watch", color: "#a16207", swatch: "area" },
  { key: "power", label: "High-tension power line", group: "watch", color: "#dc2626", swatch: "line" },
  // Fuchsia: unlike grey, it does not blend into the base map's own roads and boundaries.
  { key: "talukas", label: "Talukas", group: "borders", color: "#c026d3", swatch: "line" },
];
const COLOR = Object.fromEntries(LAYERS.map((l) => [l.key, l.color])) as Record<LayerKey, string>;
const GROUPS = [
  { key: "transport", label: "Getting around" },
  { key: "watch", label: "Things to watch" },
  { key: "borders", label: "Borders" },
] as const;

const STORAGE_KEY = "niveshghar:map-layers";
const STATION_COLOR = "#374151";
/** Stations are noise when the whole state is in view. */
const STATION_ZOOM = 12;
/** Taluka names from district level in; across the whole state they would cover the map. */
const TALUKA_LABEL_ZOOM = 9;

/** The view grown by a quarter of its size each way, so borders just off screen are already there when panning. */
function padded(b: Bounds): Bounds {
  const h = (b.north - b.south) / 4;
  const w = (b.east - b.west) / 4;
  return { south: b.south - h, north: b.north + h, west: b.west - w, east: b.east + w };
}
const overlaps = (b: Bounds, [s, w, n, e]: Box) =>
  s <= b.north && n >= b.south && w <= b.east && e >= b.west;

function readLayers(): Set<LayerKey> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    const known = new Set(LAYERS.map((l) => l.key));
    return new Set(Array.isArray(saved) ? saved.filter((k): k is LayerKey => known.has(k)) : []);
  } catch {
    return new Set();
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Taluka borders and names. Only the cells in or near the view are fetched, at the detail the zoom needs: one small
 * file for the whole state when zoomed out, finer cells as the map zooms in. The coarse file stays drawn under a
 * finer level until all of that level's cells in view have arrived, so the borders never blink out.
 */
function useTalukas(enabled: boolean, zoom: number, bounds: Bounds | null) {
  const index = useQuery({
    queryKey: ["map-layer", "talukas"],
    queryFn: () => getJson<TalukaIndex>("/geo/talukas/index.json"),
    enabled,
    staleTime: Infinity,
  });
  const levels = enabled ? (index.data?.levels ?? []) : [];
  const near = bounds ? padded(bounds) : null;
  // Until the map reports its view, only the coarse file loads: otherwise the first render would fetch every cell.
  const inView = (c: { box: Box }) => !!near && overlaps(near, c.box);
  const level = levels.findLast((l) => zoom >= l.minZoom);
  const coarse = levels[0];
  const wanted = [...new Set([...(coarse?.cells ?? []), ...(level?.cells.filter(inView) ?? [])])];
  const cells = useQueries({
    queries: wanted.map((c) => ({
      queryKey: ["map-layer", "talukas", c.file],
      queryFn: () => getJson<TalukaCell>(`/geo/talukas/${c.file}`),
      staleTime: Infinity,
    })),
  });
  const loaded = new Map(wanted.flatMap((c, i) => (cells[i]?.data ? [[c.file, cells[i].data] as const] : [])));
  const fineReady = !!level && level !== coarse && level.cells.filter(inView).every((c) => loaded.has(c.file));
  const shown = fineReady ? level.cells.filter(inView) : (coarse?.cells ?? []);

  const lines: MapLine[] = shown.flatMap((c) =>
    (loaded.get(c.file)?.borders ?? []).map((path, i) => ({
      id: `taluka-${c.file}-${i}`,
      paths: [path],
      color: COLOR.talukas,
      faint: true,
    })),
  );
  const labels: MapMarker[] =
    enabled && index.data && zoom >= TALUKA_LABEL_ZOOM
      ? index.data.talukas
          .filter((t) => !!near && contains(near, t))
          .map((t) => ({ id: `taluka:${t.id}`, lat: t.lat, lng: t.lng, color: COLOR.talukas, kind: "text" as const, label: t.name }))
      : [];
  return {
    lines,
    labels,
    loading: enabled && (index.isFetching || cells.some((c) => c.isFetching)),
    failed: enabled && (index.isError || cells.some((c) => c.isError)),
  };
}

/**
 * The map's optional layers, each switched on or off by itself and remembered on this device. Each file is
 * fetched the first time one of its layers is turned on. On a Google map, Google's own transit layer draws the
 * open metro lines and stations; OpenStreetMap data adds what Google leaves out, and on OpenStreetMap draws it all.
 */
export function useMapLayers(zoom: number, bounds: Bounds | null) {
  const [on, setOn] = useState(readLayers);
  const google = useMapProvider() === "google";
  const needTransit = on.has("brts") || on.has("metroBuilding") || (on.has("metro") && !google);
  const needWatch = on.has("industrial") || on.has("waste") || on.has("power");
  const needTalukas = on.has("talukas");
  const transit = useQuery({
    queryKey: ["map-layer", "transit"],
    queryFn: () => getJson<TransitFile>("/geo/transit.json"),
    enabled: needTransit,
    staleTime: Infinity,
  });
  const watch = useQuery({
    queryKey: ["map-layer", "watch"],
    queryFn: () => getJson<WatchFile>("/geo/watch.json"),
    enabled: needWatch,
    staleTime: Infinity,
  });
  const talukas = useTalukas(needTalukas, zoom, bounds);

  const toggle = (key: LayerKey, next: boolean) => {
    const updated = new Set(on);
    if (next) updated.add(key);
    else updated.delete(key);
    setOn(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...updated]));
    } catch {
      // Private windows can refuse storage; the choice still holds for this visit.
    }
  };

  const t = needTransit ? transit.data : undefined;
  const w = needWatch ? watch.data : undefined;
  const lineOn = (l: TransitFile["lines"][number]) =>
    l.kind === "brts" ? on.has("brts") : l.status === "construction" ? on.has("metroBuilding") : on.has("metro") && !google;

  const areas: MapArea[] = (w?.areas ?? [])
    .filter((a) => on.has(a.kind))
    .map((a) => ({ id: a.id, rings: a.rings, color: COLOR[a.kind] }));
  const lines: MapLine[] = [
    ...talukas.lines,
    ...(w?.lines ?? []).filter(() => on.has("power")).map((l) => ({ id: `watch-${l.id}`, paths: l.paths, color: COLOR.power, faint: true })),
    // BRTS first, so metro lines draw on top where they share a road.
    ...(t?.lines ?? [])
      .filter(lineOn)
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "brts" ? -1 : 1))
      .map((l) => ({ id: l.id, paths: l.paths, color: l.color, faint: l.status === "construction" })),
  ];
  const stations: MapMarker[] =
    t && zoom >= STATION_ZOOM
      ? t.stations
          .filter((s) => (s.status === "construction" ? on.has("metroBuilding") : on.has("metro") && !google))
          .map((s) => ({
            id: `station:${s.id}`,
            lat: s.lat,
            lng: s.lng,
            color: STATION_COLOR,
            kind: "station" as const,
            title: s.status === "construction" ? `${s.name} (being built)` : s.name,
          }))
      : [];
  return {
    on,
    toggle,
    areas,
    lines,
    stations,
    /** Area names, such as talukas, drawn as text. */
    labels: talukas.labels,
    /** Google's own transit layer, on a Google map with Metro switched on. */
    googleTransit: google && on.has("metro"),
    loading: (needTransit && transit.isFetching) || (needWatch && watch.isFetching) || talukas.loading,
    failed: (needTransit && transit.isError) || (needWatch && watch.isError) || talukas.failed,
  };
}

function SwatchMark({ color, swatch }: { color: string; swatch: Swatch }) {
  return (
    <span aria-hidden className="flex w-4 shrink-0 items-center justify-center">
      <span
        className={cn(
          "inline-block w-4",
          swatch === "line" && "h-1 rounded-full",
          swatch === "faint-line" && "h-0.5 rounded-full opacity-50",
          swatch === "area" && "h-3 border opacity-70",
        )}
        style={{ background: color, borderColor: color }}
      />
    </span>
  );
}

const OPEN_KEY = "niveshghar:map-layers-open";

/** Open by default on a desktop; on a phone the panel would cover most of the map, so it starts closed there. */
function readOpen() {
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved) return saved === "1";
  } catch {
    // Fall through to the screen-size default.
  }
  return !window.matchMedia("(max-width: 767px)").matches;
}

/**
 * A panel docked in the map's corner listing every layer with a checkbox and its colour, so it is also the map's
 * key. Open by default; the header folds it down to one row, and the count shows how many layers are on.
 */
export function MapLayersPanel({ layers, className }: { layers: ReturnType<typeof useMapLayers>; className?: string }) {
  const { on, toggle, loading, failed } = layers;
  const [open, setOpen] = useState(readOpen);
  const flip = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? "1" : "0");
    } catch {
      // Private windows can refuse storage; it then resets on the next visit.
    }
  };

  return (
    <section aria-label="Map layers" className={cn("w-60 border bg-background text-xs shadow-md", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="map-layers-list"
        onClick={flip}
        className="flex min-h-9 w-full items-center gap-2 px-2.5 text-left font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LayersIcon aria-hidden className="size-4" />
        <span className="flex-1">{loading ? "Loading layers…" : "Layers"}</span>
        {on.size > 0 && (
          <Badge variant="secondary" className="h-4 min-w-4 px-1 tabular-nums">
            {on.size}
          </Badge>
        )}
        <ChevronDownIcon aria-hidden className={cn("size-4 transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && (
        <div id="map-layers-list" className="flex flex-col border-t">
          {GROUPS.map((g) => (
            <div key={g.key} role="group" aria-labelledby={`map-layers-${g.key}`} className="flex flex-col px-2.5 pt-2.5 pb-1.5">
              <p id={`map-layers-${g.key}`} className="pb-1 text-muted-foreground">
                {g.label}
              </p>
              {LAYERS.filter((l) => l.group === g.key).map((l) => (
                <Label key={l.key} className="flex min-h-8 cursor-pointer items-center gap-2 text-xs font-normal">
                  <Checkbox checked={on.has(l.key)} onCheckedChange={(checked) => toggle(l.key, checked)} />
                  <SwatchMark color={l.color} swatch={l.swatch} />
                  {l.label}
                </Label>
              ))}
            </div>
          ))}
          {failed ? (
            <p role="alert" className="border-t px-2.5 py-1.5 text-destructive">
              Some layers could not load. Try again later.
            </p>
          ) : (
            <p className="border-t px-2.5 py-1.5 text-[10px] text-muted-foreground">
              Layer data ©{" "}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:underline">
                OpenStreetMap contributors
              </a>
              {on.has("talukas") && (
                <>
                  {" "}
                  · Talukas:{" "}
                  <a href="https://www.geoboundaries.org" target="_blank" rel="noreferrer" className="hover:underline">
                    geoBoundaries
                  </a>{" "}
                  (2018)
                </>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
