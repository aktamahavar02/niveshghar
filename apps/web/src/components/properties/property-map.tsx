"use client";
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { Fragment, useEffect, useState } from "react";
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

import { colorFor, type InventoryMap, inrCompact, pricePerSqft, soldPercent } from "./constants";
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

function FlyTo({ target }: { target: Property | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 17), { duration: 0.6 });
  }, [map, target]);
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

function ViewTracker({ onChange }: { onChange: (zoom: number, bounds: L.LatLngBounds) => void }) {
  const map = useMapEvents({
    moveend: () => onChange(map.getZoom(), map.getBounds()),
    zoomend: () => onChange(map.getZoom(), map.getBounds()),
  });
  useEffect(() => onChange(map.getZoom(), map.getBounds()), [map, onChange]);
  return null;
}

type Hover = { p: Property; x: number; y: number };

type Props = {
  properties: Property[];
  /** Outlines for projects in view, sent by the server only when zoomed in. */
  polygons: Record<string, [number, number][]>;
  inventory: InventoryMap;
  onViewChange: (v: { zoom: number; bbox: { south: number; north: number; west: number; east: number } }) => void;
  selected: Property | null;
  onSelect: (p: Property | null) => void;
};

export default function PropertyMap({ properties, polygons, inventory, onViewChange, selected, onSelect }: Props) {
  const [hover, setHover] = useState<Hover | null>(null);
  const [view, setView] = useState<{ zoom: number; bounds: L.LatLngBounds | null }>({
    zoom: DEFAULT_ZOOM,
    bounds: null,
  });

  const visible = properties;
  const pins =
    view.zoom >= PIN_ZOOM && view.bounds
      ? visible.filter((p) => view.bounds!.contains([p.lat, p.lng])).slice(0, MAX_PINS)
      : [];

  return (
    <div className="relative h-full w-full">
      <MapContainer center={AHMEDABAD} zoom={DEFAULT_ZOOM} maxZoom={19} preferCanvas zoomControl={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <ZoomControl position="bottomright" />
        <ResizeWatcher />
        <ViewTracker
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
          const isSel = selected?.id === p.id;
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
                  pathOptions={{ color, weight: isSel ? 3 : 2, fillColor: color, fillOpacity: isSel ? 0.55 : 0.35 }}
                  eventHandlers={handlers}
                />
              )}
              {view.zoom < PIN_ZOOM && (
                <CircleMarker
                  center={[p.lat, p.lng]}
                  radius={isSel ? 8 : 4}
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
        <FlyTo target={selected} />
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
            <dt className="text-muted-foreground">Per sq ft</dt>
            <dd className="font-semibold">
              {pricePerSqft(hover.p) != null ? `≈ ₹${pricePerSqft(hover.p)!.toLocaleString("en-IN")}` : "—"}
            </dd>
            <dt className="text-muted-foreground">Units sold</dt>
            <dd className="font-semibold">
              {inventory[hover.p.id]
                ? `${inventory[hover.p.id]!.booked}/${inventory[hover.p.id]!.total} (${soldPercent(inventory[hover.p.id])}%)`
                : "—"}
            </dd>
          </dl>
          <p className="mt-1.5 text-xs text-muted-foreground">Click for full details</p>
        </div>
      )}
    </div>
  );
}
