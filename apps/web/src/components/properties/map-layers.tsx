"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Checkbox } from "@niveshghar/ui/components/checkbox";
import { Label } from "@niveshghar/ui/components/label";
import type { ProjectCriteria } from "@niveshghar/api/rera/types";
import { AREA_UNIT_INFO } from "@niveshghar/api/rera/format";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, LayersIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { LoadError } from "@/components/load-error";
import { replaceParams } from "@/lib/url-params";
import { useMapProvider } from "@/components/map/provider";
import type { Bounds, MapArea, MapLine, MapMarker } from "@/components/map/types";

import { PRICE_GRADIENT, PRICE_MODES, type PriceMode, usePriceLayer } from "./price-layer";
import { useAreaUnit } from "./use-area-unit";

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
type LayerKey = "outlines" | "price" | "metro" | "metroBuilding" | "brts";
type Swatch = "line" | "faint-line" | "area" | "scale";

const METRO_COLOR = "#2563eb";
const BRTS_COLOR = "#0f766e";

/** Every layer a visitor can switch, in the order the menu lists them. */
const LAYERS: { key: LayerKey; label: string; group: (typeof GROUPS)[number]["key"]; color: string; swatch: Swatch }[] = [
  // OpenStreetMap only; see `outlines` in useMapLayers.
  { key: "outlines", label: "Project outlines", group: "projects", color: "#2563eb", swatch: "area" },
  // Its label names the visitor's area unit; see MapLayersPanel.
  { key: "price", label: "Price per area", group: "prices", color: "#eab308", swatch: "scale" },
  { key: "metro", label: "Metro", group: "transport", color: METRO_COLOR, swatch: "line" },
  { key: "metroBuilding", label: "Metro being built", group: "transport", color: METRO_COLOR, swatch: "faint-line" },
  { key: "brts", label: "BRTS", group: "transport", color: BRTS_COLOR, swatch: "line" },
];
const GROUPS = [
  { key: "projects", label: "Projects" },
  { key: "prices", label: "Prices" },
  { key: "transport", label: "Getting around" },
] as const;

const STORAGE_KEY = "niveshghar:map-layers";
const PRICE_MODE_KEY = "niveshghar:price-mode";
/** Outlines are on unless switched off, so they are kept apart from the other layers, which start off. */
const OUTLINES_KEY = "niveshghar:map-outlines";

function readPriceMode(): PriceMode {
  try {
    return localStorage.getItem(PRICE_MODE_KEY) === "smooth" ? "smooth" : "grid";
  } catch {
    return "grid";
  }
}
const STATION_COLOR = "#374151";
/** Stations are noise when the whole state is in view. */
const STATION_ZOOM = 12;

function readLayers(): Set<LayerKey> {
  const on = new Set<LayerKey>();
  try {
    // A link naming layers wins over the ones remembered in this browser.
    const linked = new URLSearchParams(window.location.search).get("layers");
    const saved = (linked != null ? linked.split(",") : JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")) as unknown;
    const known = new Set<unknown>(LAYERS.map((l) => l.key));
    if (Array.isArray(saved)) for (const k of saved) if (k !== "outlines" && known.has(k)) on.add(k as LayerKey);
    if (localStorage.getItem(OUTLINES_KEY) !== "off") on.add("outlines");
  } catch {
    on.add("outlines");
  }
  return on;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * The map's optional layers, each switched on or off by itself and remembered on this device. Each file is
 * fetched the first time one of its layers is turned on. On a Google map, Google's own transit layer draws the
 * open metro lines and stations; OpenStreetMap data adds what Google leaves out, and on OpenStreetMap draws it all.
 * Industrial land, landfills and power lines are not layers: the OpenStreetMap base map already draws them.
 */
export function useMapLayers(zoom: number, bounds: Bounds | null, criteria: ProjectCriteria, browsing: boolean) {
  const [on, setOn] = useState(readLayers);
  // The layers in the URL too; again after a search, which replaces the URL.
  const q = useSearchParams().get("q");
  useEffect(() => {
    replaceParams({ layers: [...on].filter((k) => k !== "outlines").join(",") });
  }, [on, q]);
  const [priceMode, setPriceModeState] = useState(readPriceMode);
  const unit = useAreaUnit();
  const price = usePriceLayer({ prices: on.has("price"), groups: browsing, mode: priceMode, zoom, bounds, criteria, unit });
  const setPriceMode = (next: PriceMode) => {
    setPriceModeState(next);
    try {
      localStorage.setItem(PRICE_MODE_KEY, next);
    } catch {
      // Private windows can refuse storage; the choice still holds for this visit.
    }
  };
  const google = useMapProvider() === "google";
  const needTransit = on.has("brts") || on.has("metroBuilding") || (on.has("metro") && !google);
  const transit = useQuery({
    queryKey: ["map-layer", "transit"],
    queryFn: () => getJson<TransitFile>("/geo/transit.json"),
    enabled: needTransit,
    staleTime: Infinity,
  });

  const toggle = (key: LayerKey, next: boolean) => {
    const updated = new Set(on);
    if (next) updated.add(key);
    else updated.delete(key);
    setOn(updated);
    try {
      if (key === "outlines") localStorage.setItem(OUTLINES_KEY, next ? "on" : "off");
      else localStorage.setItem(STORAGE_KEY, JSON.stringify([...updated].filter((k) => k !== "outlines")));
    } catch {
      // Private windows can refuse storage; the choice still holds for this visit.
    }
  };

  const t = needTransit ? transit.data : undefined;
  const lineOn = (l: TransitFile["lines"][number]) =>
    l.kind === "brts" ? on.has("brts") : l.status === "construction" ? on.has("metroBuilding") : on.has("metro") && !google;

  const areas: MapArea[] = price.areas;
  const lines: MapLine[] = [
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
    google,
    /** Project site outlines. Switchable on OpenStreetMap only; a Google map always draws them. */
    outlines: google || on.has("outlines"),
    areas,
    lines,
    stations,
    /** The smooth price surface, as a picture over the map. */
    overlay: price.overlay,
    price: {
      mode: priceMode,
      setMode: setPriceMode,
      scale: price.scale,
      zoomedIn: price.zoomedIn,
      unit,
      tags: price.tags,
      /** The price tags stand in for the map's grouped counts. */
      grouping: price.grouping,
      cellBounds: price.cellBounds,
    },
    /** Google's own transit layer, on a Google map with Metro switched on. */
    googleTransit: google && on.has("metro"),
    loading: (needTransit && transit.isFetching) || price.loading,
    failed: (needTransit && transit.isError) || price.failed,
    retry: () => {
      if (needTransit && transit.isError) void transit.refetch();
      if (price.failed) price.retry();
    },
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
          swatch === "scale" && "h-3",
        )}
        style={swatch === "scale" ? { background: PRICE_GRADIENT } : { background: color, borderColor: color }}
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
  const { on, toggle, loading, failed, retry, price, google } = layers;
  const shown = LAYERS.filter((l) => !(google && l.key === "outlines"));
  // The badge counts what the visitor can see switched on here.
  const count = shown.filter((l) => on.has(l.key)).length;
  const short = AREA_UNIT_INFO[price.unit].short;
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
    // Docked at the bottom on a desktop, so the list opens upward and the header stays where it was clicked.
    // On a phone it is docked at the top and opens downward.
    <section
      aria-label="Map layers"
      className={cn("flex w-60 flex-col-reverse border bg-background text-xs shadow-md max-md:flex-col", className)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="map-layers-list"
        onClick={flip}
        className="flex min-h-9 w-full items-center gap-2 px-2.5 text-left font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LayersIcon aria-hidden className="size-4" />
        <span className="flex-1">{loading ? "Loading layers…" : "Layers"}</span>
        {count > 0 && (
          <Badge variant="secondary" className="h-4 min-w-4 px-1 tabular-nums">
            {count}
          </Badge>
        )}
        <ChevronDownIcon aria-hidden className={cn("size-4 transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && (
        <div id="map-layers-list" className="flex max-h-[60vh] flex-col overflow-y-auto border-b max-md:border-t max-md:border-b-0">
          {GROUPS.filter((g) => shown.some((l) => l.group === g.key)).map((g) => (
            <div key={g.key} role="group" aria-labelledby={`map-layers-${g.key}`} className="flex flex-col px-2.5 pt-2.5 pb-1.5">
              <p id={`map-layers-${g.key}`} className="pb-1 text-muted-foreground">
                {g.label}
              </p>
              {shown.filter((l) => l.group === g.key).map((l) => (
                <Label key={l.key} className="flex min-h-8 cursor-pointer items-center gap-2 text-xs font-normal">
                  <Checkbox checked={on.has(l.key)} onCheckedChange={(checked) => toggle(l.key, checked)} />
                  <SwatchMark color={l.color} swatch={l.swatch} />
                  {l.key === "price" ? `Price per ${short}` : l.label}
                </Label>
              ))}
              {g.key === "prices" && on.has("price") && <PriceKey price={price} short={short} />}
            </div>
          ))}
          {failed && (
            <LoadError className="border-t px-2.5 py-1.5 text-xs" message="Some layers could not load." onRetry={retry} retrying={loading} />
          )}
          {/* Kept while a layer has failed: the layers that did load still need their credit. */}
          <p className="border-t px-2.5 py-1.5 text-[10px] text-muted-foreground">
            Layer data ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:underline">
              OpenStreetMap contributors
            </a>
          </p>
        </div>
      )}
    </section>
  );
}

/** Under the price toggle: grid or smooth, and the colour key in the visitor's unit. */
function PriceKey({ price, short }: { price: ReturnType<typeof useMapLayers>["price"]; short: string }) {
  return (
    <div className="flex flex-col gap-2 pt-1 pb-1.5 pl-6">
      {/* A radio group: one tab stop, arrow keys move between the choices. */}
      <div
        role="radiogroup"
        aria-label="Show prices as"
        className="flex border"
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          const at = PRICE_MODES.findIndex((m) => m.value === price.mode);
          const next = (at + step + PRICE_MODES.length) % PRICE_MODES.length;
          price.setMode(PRICE_MODES[next]!.value);
          (e.currentTarget.children[next] as HTMLElement | undefined)?.focus();
        }}
      >
        {PRICE_MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={price.mode === m.value}
            tabIndex={price.mode === m.value ? 0 : -1}
            onClick={() => price.setMode(m.value)}
            className={cn(
              "h-7 flex-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              price.mode === m.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      {price.zoomedIn ? (
        <p className="text-[10px] text-muted-foreground">Zoom out to see area prices. Up close, each project shows its own.</p>
      ) : price.scale ? (
        <div className="flex flex-col gap-1">
          <span aria-hidden className="h-2 w-full" style={{ background: PRICE_GRADIENT }} />
          <div className="flex justify-between tabular-nums">
            <span>₹{price.scale.low.toLocaleString("en-IN")}</span>
            <span>₹{price.scale.mid.toLocaleString("en-IN")}</span>
            <span>₹{price.scale.high.toLocaleString("en-IN")}</span>
          </div>
          <p className="text-[10px] leading-snug text-muted-foreground">
            {`Each tag: median ₹ per ${short} · number of projects. ₹– where fewer than 3 have a price; projects with no or zero price are counted but not averaged. ${price.scale.count.toLocaleString("en-IN")} priced projects in view, with the map's filters. Estimated from filed prices, not sale prices.`}
          </p>
        </div>
      ) : (
        <p className="text-[10px] text-muted-foreground">Too few priced projects in view to compare.</p>
      )}
    </div>
  );
}
