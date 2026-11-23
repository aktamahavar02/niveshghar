"use client";
import type { ProjectCriteria } from "@niveshghar/api/rera/types";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { contains, distanceKm, fitView, screenPoint, shiftedCenter } from "@/components/map/geo";
import MapCanvas from "@/components/map/map-canvas";
import { useMapProvider } from "@/components/map/provider";
import type { Bounds, LatLng, MapCamera, MapMarker, SettledView } from "@/components/map/types";
import { trpc } from "@/utils/trpc";

import { colorFor, hasLocation, type InventoryMap, inrCompact, PIN_ZOOM, pricePerArea, soldPercent, AREA_UNIT_INFO } from "./constants";
import type { MapView } from "./map-state";
import type { Place } from "./place-search";
import { NearbyKey, nearbyMarkers } from "./nearby-markers";
import { MapLayersPanel, useMapLayers } from "./map-layers";
import { MY_LOCATION_ID } from "./use-my-location";
import { useAreaUnit } from "./use-area-unit";
import type { MapCluster, Property } from "./types";

const AHMEDABAD: LatLng = { lat: 23.0225, lng: 72.5714 };
const DEFAULT_ZOOM = 14;
const MAX_PINS = 300;
/** Project names show under pins from this zoom. */
const LABEL_ZOOM = 16;
/** Long names would cover the neighbours' pins. */
const shortName = (name: string) => {
  const clean = name.replace(/\s+/g, " ").trim();
  return clean.length > 26 ? `${clean.slice(0, 25).trimEnd()}…` : clean;
};
const RING_COLOR = "#111827";
const CLUSTER_COLOR = "#1f2937";
const CLUSTER_PREFIX = "cluster:";

const flightSeconds = (km: number) => Math.min(5, 1.9 + Math.log10(1 + km) * 1.2);
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Once per `fitKey`, go back to where the user left this view. With nothing remembered, frame the
 * projects when they arrive. Either way, then leave the map to the user.
 */
function FitOnce({
  camera,
  fitKey,
  area,
  restored,
  savedView,
}: {
  camera: MapCamera | null;
  fitKey: string;
  area: Bounds | null;
  /** The map already opened at the remembered position. */
  restored: boolean;
  savedView: () => MapView | undefined;
}) {
  const framed = useRef<string | null>(restored ? fitKey : null);
  // Read once per key: a pan while results load must not count as a remembered position.
  const checked = useRef<string | null>(restored ? fitKey : null);
  useEffect(() => {
    if (!camera || framed.current === fitKey) return;
    if (checked.current !== fitKey) {
      checked.current = fitKey;
      const saved = savedView();
      if (saved) {
        framed.current = fitKey;
        camera.setView({ lat: saved.lat, lng: saved.lng }, saved.zoom);
        return;
      }
    }
    if (!area) return;
    framed.current = fitKey;
    const { center, zoom } = fitView(area, camera.getSize(), 48, 16);
    camera.setView(center, zoom);
  }, [camera, fitKey, area, savedView]);
  return null;
}

/** Zoom the map lands on when a project is picked, close enough to see the streets around it. */
const FOCUS_ZOOM = 16;
/** Width of the preview card on the right; the project is centred in the free space beside it. */
const PREVIEW_WIDTH = 344;
/** How far inside the uncovered area a picked project must be for the map to stay put, clear of the controls. */
const CLEAR_MARGIN = 56;
/** The hover card is w-72 (288px); its height is about 170px with a two-line promoter. */
const HOVER_SIZE = { width: 288, height: 170 };
const HOVER_GAP = 16;

function hoverPosition(at: { x: number; y: number }, map: { width: number; height: number } | undefined) {
  const flipX = map && at.x + HOVER_GAP + HOVER_SIZE.width > map.width;
  const flipY = map && at.y + HOVER_GAP + HOVER_SIZE.height > map.height;
  return {
    left: flipX ? at.x - HOVER_GAP - HOVER_SIZE.width : at.x + HOVER_GAP,
    top: flipY ? Math.max(0, at.y - HOVER_GAP - HOVER_SIZE.height) : at.y + HOVER_GAP,
  };
}

/**
 * When the user picks a project, fly to it in one continuous move: up and out, across, then down onto it,
 * so the eye can follow the whole way. The project ends up in the middle of the part of the map the preview
 * card does not cover. A project already in plain view, close enough to see its streets, stays where it is:
 * sliding a pin away from the pointer that just clicked it looks like the map jumped. Restoring a saved
 * selection never moves the map (`focus` stays null then). Picking another project mid-flight starts a new
 * flight from where the camera is.
 */
function GlideToFocus({ camera, focus }: { camera: MapCamera | null; focus: LatLng | null }) {
  useEffect(() => {
    if (!camera || !focus) return;
    const view = camera.getView();
    const size = camera.getSize();
    const phone = window.matchMedia("(max-width: 767px)").matches;
    if (view.zoom >= FOCUS_ZOOM) {
      const at = screenPoint(focus, view, size);
      // The uncovered area: left of the card on wide screens, above the bottom sheet (up to 75% tall) on phones.
      const right = phone ? size.width : size.width - PREVIEW_WIDTH;
      const bottom = phone ? size.height * 0.25 : size.height;
      if (at.x >= CLEAR_MARGIN && at.x <= right - CLEAR_MARGIN && at.y >= CLEAR_MARGIN && at.y <= bottom - CLEAR_MARGIN) return;
    }
    const zoom = Math.min(camera.getMaxZoom(), Math.max(view.zoom, FOCUS_ZOOM));
    // Shift the centre so the project sits in the middle of the uncovered area.
    const center = phone
      ? shiftedCenter(focus, zoom, 0, size.height * 0.35)
      : shiftedCenter(focus, zoom, PREVIEW_WIDTH / 2);

    if (prefersReducedMotion()) {
      camera.setView(center, zoom);
      return;
    }
    // Slow enough to track: a hop across the neighbourhood takes about 2s, a trip across the state up to 5s.
    camera.flyTo(center, zoom, flightSeconds(distanceKm(view.center, focus)));
  }, [camera, focus]);
  return null;
}

/** Fly to a place from the map's place search, framing all of it: a suburb stays wider than one building. */
function FlyToPlace({ camera, place }: { camera: MapCamera | null; place: Place | null }) {
  useEffect(() => {
    if (!camera || !place) return;
    const { center, zoom } = fitView(place.bounds, camera.getSize(), 0, FOCUS_ZOOM);
    if (prefersReducedMotion()) {
      camera.setView(center, zoom);
      return;
    }
    camera.flyTo(center, zoom, flightSeconds(distanceKm(camera.getView().center, place)));
  }, [camera, place]);
  return null;
}

type Hover = { p: Property; x: number; y: number };

type Props = {
  properties: Property[];
  /** Grouped counts, shown when there are too many projects to draw one by one. */
  clusters: MapCluster[];
  /** Outlines, sent by the server only when there are few enough. */
  polygons: Record<string, [number, number][]>;
  /** Frame this area when it arrives. Null while the results for a new `fitKey` are still loading. */
  fitKey: string;
  fitTo: Bounds | null;
  /** The position remembered for the current `fitKey`. */
  savedView: () => MapView | undefined;
  inventory: InventoryMap;
  selected: MapPick | null;
  focus: LatLng | null;
  /** Picked in the map's place search. */
  place: Place | null;
  onViewChange: (v: { zoom: number; bbox: Bounds }) => void;
  /** The sidebar filters, so the price layer describes the same projects. */
  criteria: ProjectCriteria;
  /** The whole map with no search: the price layer's area tags can then stand in for the grouped counts. */
  browsing: boolean;
  onMoved: (v: MapView) => void;
  onSelect: (p: MapPick) => void;
};

/** The part of a project the map needs to mark and fly to it. */
export type MapPick = { id: number; lat: number | null; lng: number | null };

export default function PropertyMap({
  properties,
  clusters,
  polygons,
  fitKey,
  fitTo,
  savedView,
  inventory,
  selected,
  focus,
  place,
  onViewChange,
  criteria,
  browsing,
  onMoved,
  onSelect,
}: Props) {
  const [start] = useState(savedView);
  const unit = useAreaUnit();
  const [camera, setCamera] = useState<MapCamera | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const [view, setView] = useState<{ zoom: number; bounds: Bounds | null }>({
    zoom: start?.zoom ?? DEFAULT_ZOOM,
    bounds: null,
  });

  const layers = useMapLayers(view.zoom, view.bounds, criteria, browsing);
  const google = useMapProvider() === "google";
  // Around the selected project: its nearest school, temple, metro, and anything worth knowing.
  const nearby = useQuery({
    ...trpc.rera.nearby.queryOptions({ id: selected?.id ?? 0 }),
    enabled: !!selected,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const places = selected ? nearbyMarkers(nearby.data?.data, selected.id) : [];
  const visible = properties.filter(hasLocation);
  const byId = new Map<string, Property>(visible.map((p) => [String(p.id), p]));
  const clusterByKey = new Map(clusters.map((c) => [c.key, c]));
  const singles = new Map(clusters.flatMap((c) => (c.projectId != null ? [[String(c.projectId), c] as const] : [])));
  const pins =
    view.zoom >= PIN_ZOOM && view.bounds
      ? visible.filter((p) => contains(view.bounds!, p)).slice(0, MAX_PINS)
      : [];

  const toMarker = (p: Property & LatLng, kind: "dot" | "pin"): MapMarker => ({
    id: String(p.id),
    lat: p.lat,
    lng: p.lng,
    color: colorFor(p.projectType),
    kind,
    // Names only once pins show: zoomed out, they would pile on top of each other.
    label: kind === "pin" && view.zoom >= LABEL_ZOOM ? shortName(p.name) : undefined,
  });
  /**
   * While browsing, each area's tag (project count, plus its price with the Price layer on) replaces the dots and
   * grouped counts, so turning prices on or off keeps the same groups in the same places. A search keeps its own
   * results; if the grid has not loaded or has too many cells, the server's grouped counts show instead.
   */
  const priceGroups = browsing && layers.price.grouping;
  // Stations go first so projects draw over them.
  const markers: MapMarker[] = [
    ...layers.stations,
    ...places,
    ...(priceGroups
      ? layers.price.tags
      : view.zoom < PIN_ZOOM
        ? visible.map((p) => toMarker(p, "dot"))
        : pins.map((p) => toMarker(p, "pin"))),
  ];
  for (const c of priceGroups ? [] : clusters) {
    markers.push(
      c.projectId != null
        ? { id: String(c.projectId), lat: c.lat, lng: c.lng, color: colorFor(c.projectType), kind: "dot" }
        : { id: `${CLUSTER_PREFIX}${c.key}`, lat: c.lat, lng: c.lng, color: CLUSTER_COLOR, kind: "cluster", count: c.count },
    );
  }
  if (place) markers.push({ id: place.id, lat: place.lat, lng: place.lng, color: RING_COLOR, kind: place.id === MY_LOCATION_ID ? "me" : "place" });
  if (selected?.lat != null && selected.lng != null) {
    markers.push({ id: String(selected.id), lat: selected.lat, lng: selected.lng, color: RING_COLOR, kind: "ring" });
  }

  const outlines = !layers.outlines ? [] : visible.flatMap((p) => {
    const path = polygons[p.id];
    return path ? [{ id: String(p.id), path, color: colorFor(p.projectType) }] : [];
  });

  /** Into the group, framing just the projects it holds. */
  const openCluster = (c: Pick<MapCluster, "bounds">) => {
    if (!camera) return;
    const current = camera.getView();
    const fit = fitView(c.bounds, camera.getSize(), 48, FOCUS_ZOOM);
    const zoom = Math.max(fit.zoom, current.zoom + 1);
    if (prefersReducedMotion()) camera.setView(fit.center, zoom);
    else camera.flyTo(fit.center, zoom, flightSeconds(distanceKm(current.center, fit.center)));
  };

  const report = ({ zoom, bounds }: SettledView) => {
    setView({ zoom, bounds });
    // The pointer is no longer where it was over the map, so the card it opened would point at nothing.
    setHover(null);
    const r = (n: number) => Math.round(n * 1000) / 1000;
    onViewChange({
      zoom,
      bbox: { south: r(bounds.south), north: r(bounds.north), west: r(bounds.west), east: r(bounds.east) },
    });
  };

  return (
    <div className="relative h-full w-full">
      <MapCanvas
        start={{ center: start ? { lat: start.lat, lng: start.lng } : AHMEDABAD, zoom: start?.zoom ?? DEFAULT_ZOOM }}
        markers={markers}
        outlines={outlines}
        lines={layers.lines}
        areas={layers.areas}
        overlay={layers.overlay}
        transit={layers.googleTransit}
        onReady={setCamera}
        onViewChange={report}
        onMoved={({ center, zoom }) => onMoved({ lat: center.lat, lng: center.lng, zoom })}
        onMarkerClick={(id) => {
          const cell = layers.price.cellBounds.get(id);
          if (cell) {
            openCluster({ bounds: cell });
            return;
          }
          const cluster = id.startsWith(CLUSTER_PREFIX) ? clusterByKey.get(id.slice(CLUSTER_PREFIX.length)) : undefined;
          if (cluster) {
            openCluster(cluster);
            return;
          }
          const single = singles.get(id);
          const p = byId.get(id);
          if (p) onSelect(p);
          else if (single) onSelect({ id: Number(id), lat: single.lat, lng: single.lng });
        }}
        onMarkerHover={(id, point) => {
          const p = id ? byId.get(id) : undefined;
          setHover(p && point ? { p, x: point.x, y: point.y } : null);
        }}
      />
      <FitOnce camera={camera} fitKey={fitKey} area={fitTo} restored={!!start} savedView={savedView} />
      <GlideToFocus camera={camera} focus={focus} />
      {/*
        Bottom left on a desktop, where the project preview (top right) cannot cover it. On a phone the preview
        is a bottom sheet, so it stays top right, under Google's map type menu.
      */}
      <div
        className={cn(
          // The same edge gap and left line as the place search at the top (top-3 left-12).
          "absolute bottom-3 left-12 z-[1000] flex flex-col items-start gap-1.5 max-md:top-14 max-md:right-2.5 max-md:bottom-auto max-md:left-auto max-md:items-end",
          // Google puts its map type bar in that corner, so sit above it there.
          google && "md:bottom-16",
        )}
      >
        <MapLayersPanel layers={layers} />
        {/* Hidden on phones, where the project preview covers this corner. */}
        <NearbyKey markers={places} className="max-md:hidden" />
      </div>
      <FlyToPlace camera={camera} place={place} />

      {/*
        Only while its project is still drawn: zooming can swap a dot for an area tag under the pointer, and a
        marker taken off the map never reports the pointer leaving it.
      */}
      {hover && markers.some((m) => m.id === String(hover.p.id) && (m.kind === "dot" || m.kind === "pin")) && (
        <div
          className="pointer-events-none absolute z-[1100] w-72 border max-md:hidden bg-popover p-3 text-popover-foreground shadow-lg"
          // Flips to the other side of the pointer near the right or bottom edge, so it stays on the map.
          style={hoverPosition(hover, camera?.getSize())}
        >
          <div className="mb-1 flex items-center gap-2">
            <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: colorFor(hover.p.projectType) }} />
            <h2 className="truncate text-sm font-medium">{hover.p.name}</h2>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
            <dt className="text-muted-foreground">Type</dt>
            <dd>{hover.p.projectType ?? "—"}</dd>
            <dt className="text-muted-foreground">Promoter</dt>
            <dd>{hover.p.promoter ?? "—"}</dd>
            <dt className="text-muted-foreground">Cost</dt>
            <dd className="font-semibold text-primary">
              {inrCompact(hover.p.costRange[0])} – {inrCompact(hover.p.costRange[1])}
            </dd>
            <dt className="text-muted-foreground">Per {AREA_UNIT_INFO[unit].short}</dt>
            <dd className="font-semibold">
              {pricePerArea(hover.p, unit) != null ? `≈ ₹${pricePerArea(hover.p, unit)!.toLocaleString("en-IN")}` : "—"}
            </dd>
            <dt className="text-muted-foreground">Units sold</dt>
            <dd className="font-semibold">
              {inventory[hover.p.id]
                ? `${inventory[hover.p.id]!.booked.toLocaleString("en-IN")}/${inventory[hover.p.id]!.total.toLocaleString("en-IN")} (${soldPercent(inventory[hover.p.id])}%)`
                : "—"}
            </dd>
          </dl>
          <p className="mt-1.5 text-xs text-muted-foreground">Click for a preview</p>
        </div>
      )}
    </div>
  );
}
