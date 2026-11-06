"use client";
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  TileLayer,
  useMap,
  ZoomControl,
  useMapEvents,
} from "react-leaflet";

import { colorFor, hasLocation, type InventoryMap, inrCompact, pricePerArea, soldPercent, AREA_UNIT_INFO } from "./constants";
import type { MapView } from "./map-state";
import type { Place } from "./place-search";
import { useAreaUnit } from "./use-area-unit";
import type { Property } from "./types";

const AHMEDABAD: [number, number] = [23.0225, 72.5714];
const DEFAULT_ZOOM = 14;
const PIN_ZOOM = 15;
const MAX_PINS = 300;

const pinIcons = new Map<string, L.DivIcon>();
function pinIcon(color: string) {
  let icon = pinIcons.get(color);
  if (!icon) {
    icon = L.divIcon({
      className: "",
      iconSize: [26, 34],
      iconAnchor: [13, 34],
      html: `<svg width="26" height="34" viewBox="0 0 26 34" xmlns="http://www.w3.org/2000/svg"><path d="M13 1C6.4 1 1 6.3 1 12.8 1 21.5 13 33 13 33s12-11.5 12-20.2C25 6.3 19.6 1 13 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="13" cy="13" r="4.5" fill="#fff"/></svg>`,
    });
    pinIcons.set(color, icon);
  }
  return icon;
}

/**
 * Once per `fitKey`, go back to where the user left this view. With nothing remembered, frame the
 * projects when they arrive. Either way, then leave the map to the user.
 */
function FitOnce({
  fitKey,
  properties,
  restored,
  savedView,
}: {
  fitKey: string;
  properties: Property[];
  /** The map already opened at the remembered position. */
  restored: boolean;
  savedView: () => MapView | undefined;
}) {
  const map = useMap();
  const framed = useRef<string | null>(restored ? fitKey : null);
  // Read once per key: a pan while results load must not count as a remembered position.
  const checked = useRef<string | null>(restored ? fitKey : null);
  useEffect(() => {
    if (framed.current === fitKey) return;
    if (checked.current !== fitKey) {
      checked.current = fitKey;
      const saved = savedView();
      if (saved) {
        framed.current = fitKey;
        map.setView([saved.lat, saved.lng], saved.zoom, { animate: false });
        return;
      }
    }
    const located = properties.filter(hasLocation);
    if (located.length === 0) return;
    framed.current = fitKey;
    map.fitBounds(L.latLngBounds(located.map((p) => [p.lat, p.lng] as [number, number])), {
      padding: [48, 48],
      maxZoom: 16,
    });
  }, [map, fitKey, properties, savedView]);
  return null;
}

/** Zoom the map lands on when a project is picked, close enough to see the streets around it. */
const FOCUS_ZOOM = 16;
/** Width of the preview card on the right; the project is centred in the free space beside it. */
const PREVIEW_WIDTH = 344;

/**
 * When the user picks a project, fly to it in one continuous move: up and out, across, then down onto it,
 * so the eye can follow the whole way. The project ends up in the middle of the part of the map the preview
 * card does not cover. Restoring a saved selection never moves the map (`focus` stays null then). Picking
 * another project mid-flight starts a new flight from where the camera is.
 */
function GlideToFocus({ focus }: { focus: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    const target = L.latLng(focus.lat, focus.lng);
    const zoom = Math.min(map.getMaxZoom(), Math.max(map.getZoom(), FOCUS_ZOOM));
    // Shift the centre so the project sits in the middle of the uncovered area, if the map is wide enough.
    const shift = map.getSize().x > 760 ? PREVIEW_WIDTH / 2 : 0;
    const center = map.unproject(map.project(target, zoom).add([shift, 0]), zoom);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      map.setView(center, zoom, { animate: false });
      return;
    }
    // Slow enough to track: a hop across the neighbourhood takes about 2s, a trip across the state up to 5s.
    const km = map.distance(map.getCenter(), target) / 1000;
    map.flyTo(center, zoom, { duration: Math.min(5, 1.9 + Math.log10(1 + km) * 1.2) });
  }, [map, focus]);
  return null;
}

/** Fly to a place from the map's place search, framing all of it: a suburb stays wider than one building. */
function FlyToPlace({ place }: { place: Place | null }) {
  const map = useMap();
  useEffect(() => {
    if (!place) return;
    const { south, west, north, east } = place.bounds;
    const bounds = L.latLngBounds([south, west], [north, east]);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      map.fitBounds(bounds, { maxZoom: FOCUS_ZOOM, animate: false });
      return;
    }
    const km = map.distance(map.getCenter(), [place.lat, place.lng]) / 1000;
    map.flyToBounds(bounds, { maxZoom: FOCUS_ZOOM, duration: Math.min(5, 1.9 + Math.log10(1 + km) * 1.2) });
  }, [map, place]);
  return null;
}

// Leaflet only reacts to window resizes, so tell it when the sidebar changes the container size.
function ResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function ViewTracker({
  onChange,
  onMoved,
}: {
  onChange: (zoom: number, bounds: L.LatLngBounds) => void;
  /** Real moves only, not the first report on mount, which is just the starting position. */
  onMoved: (v: MapView) => void;
}) {
  const map = useMapEvents({
    moveend: () => {
      onChange(map.getZoom(), map.getBounds());
      const c = map.getCenter();
      onMoved({ lat: c.lat, lng: c.lng, zoom: map.getZoom() });
    },
    zoomend: () => onChange(map.getZoom(), map.getBounds()),
  });
  useEffect(() => onChange(map.getZoom(), map.getBounds()), [map, onChange]);
  return null;
}

type Hover = { p: Property; x: number; y: number };

type Props = {
  properties: Property[];
  /** Outlines, sent by the server only when there are few enough. */
  polygons: Record<string, [number, number][]>;
  /** Frame these when they arrive. Empty while the results for a new `fitKey` are still loading. */
  fitKey: string;
  fitTo: Property[];
  /** The position remembered for the current `fitKey`. */
  savedView: () => MapView | undefined;
  inventory: InventoryMap;
  selected: Property | null;
  focus: { lat: number; lng: number } | null;
  /** Picked in the map's place search. */
  place: Place | null;
  onViewChange: (v: { zoom: number; bbox: { south: number; north: number; west: number; east: number } }) => void;
  onMoved: (v: MapView) => void;
  onSelect: (p: Property) => void;
};

export default function PropertyMap({
  properties,
  polygons,
  fitKey,
  fitTo,
  savedView,
  inventory,
  selected,
  focus,
  place,
  onViewChange,
  onMoved,
  onSelect,
}: Props) {
  const [start] = useState(savedView);
  const unit = useAreaUnit();
  const [hover, setHover] = useState<Hover | null>(null);
  const [view, setView] = useState<{ zoom: number; bounds: L.LatLngBounds | null }>({
    zoom: start?.zoom ?? DEFAULT_ZOOM,
    bounds: null,
  });

  const visible = properties.filter(hasLocation);
  const pins =
    view.zoom >= PIN_ZOOM && view.bounds
      ? visible.filter((p) => view.bounds!.contains([p.lat, p.lng])).slice(0, MAX_PINS)
      : [];

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={start ? [start.lat, start.lng] : AHMEDABAD}
        zoom={start?.zoom ?? DEFAULT_ZOOM}
        maxZoom={19}
        preferCanvas
        zoomControl={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <ZoomControl position="bottomright" />
        <ResizeWatcher />
        <FitOnce fitKey={fitKey} properties={fitTo} restored={!!start} savedView={savedView} />
        <GlideToFocus focus={focus} />
        <FlyToPlace place={place} />
        <ViewTracker
          onMoved={onMoved}
          onChange={(zoom, bounds) => {
            setView({ zoom, bounds });
            const r = (n: number) => Math.round(n * 1000) / 1000;
            onViewChange({
              zoom,
              bbox: { south: r(bounds.getSouth()), north: r(bounds.getNorth()), west: r(bounds.getWest()), east: r(bounds.getEast()) },
            });
          }}
        />

        {visible.map((p) => {
          const color = colorFor(p.projectType);
          const handlers = {
            click: () => onSelect(p),
            mouseover: (e: L.LeafletMouseEvent) => setHover({ p, x: e.containerPoint.x, y: e.containerPoint.y }),
            mousemove: (e: L.LeafletMouseEvent) => setHover({ p, x: e.containerPoint.x, y: e.containerPoint.y }),
            mouseout: () => setHover(null),
          };
          return (
            <Fragment key={p.id}>
              {polygons[p.id] && (
                <Polygon
                  positions={polygons[p.id]!}
                  pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.35 }}
                  eventHandlers={handlers}
                />
              )}
              {view.zoom < PIN_ZOOM && (
                <CircleMarker
                  center={[p.lat, p.lng]}
                  radius={4}
                  pathOptions={{ color: "#fff", weight: 1, fillColor: color, fillOpacity: 0.95 }}
                  eventHandlers={handlers}
                />
              )}
            </Fragment>
          );
        })}

        {pins.map((p) => (
          <Marker
            key={`pin-${p.id}`}
            position={[p.lat, p.lng]}
            icon={pinIcon(colorFor(p.projectType))}
            eventHandlers={{
              click: () => onSelect(p),
              mouseover: (e) => setHover({ p, x: e.containerPoint.x, y: e.containerPoint.y }),
              mouseout: () => setHover(null),
            }}
          />
        ))}

        {place && (
          <CircleMarker
            center={[place.lat, place.lng]}
            radius={7}
            interactive={false}
            pathOptions={{ color: "#111827", weight: 2, fillColor: "#fff", fillOpacity: 1 }}
          />
        )}

        {selected && hasLocation(selected) && (
          <CircleMarker
            center={[selected.lat, selected.lng]}
            radius={11}
            interactive={false}
            pathOptions={{ color: "#111827", weight: 3, fill: false }}
          />
        )}
      </MapContainer>

      {hover && (
        <div
          className="pointer-events-none absolute z-[1100] w-72 border bg-popover p-3 text-popover-foreground shadow-lg"
          style={{ left: hover.x + 16, top: hover.y + 16 }}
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
                ? `${inventory[hover.p.id]!.booked}/${inventory[hover.p.id]!.total} (${soldPercent(inventory[hover.p.id])}%)`
                : "—"}
            </dd>
          </dl>
          <p className="mt-1.5 text-xs text-muted-foreground">Click for a preview</p>
        </div>
      )}
    </div>
  );
}
