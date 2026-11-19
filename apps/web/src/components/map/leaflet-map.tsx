"use client";
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";
import {
  CircleMarker,
  ImageOverlay,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";

import { clusterLabel } from "./geo";
import type { MapCamera, MapCanvasProps, MapMarker, SettledView } from "./types";
import { MY_LOCATION_COLOR } from "./types";

const MAX_ZOOM = 19;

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

/** A grouped count, drawn as the same white tag as the area tags, so a group looks the same either way. */
function clusterIcon(m: MapMarker) {
  return L.divIcon({ className: "", iconSize: [0, 0], html: `<span class="map-price-tag">${clusterLabel(m.count ?? 0)}</span>` });
}

/** A label on a pill, centred on its spot whatever its width. */
const tagIcon = (label: string) =>
  L.divIcon({ className: "", iconSize: [0, 0], html: `<span class="map-price-tag">${label}</span>` });

const settled = (map: L.Map): SettledView => {
  const c = map.getCenter();
  const b = map.getBounds();
  return {
    center: { lat: c.lat, lng: c.lng },
    zoom: map.getZoom(),
    bounds: { south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() },
  };
};

/** Hands the camera to the app, reports moves, and keeps Leaflet sized to its container. */
function Bridge({ latest }: { latest: React.RefObject<MapCanvasProps> }) {
  const map = useMap();
  useMapEvents({
    moveend: () => {
      latest.current.onViewChange?.(settled(map));
      latest.current.onMoved?.(settled(map));
    },
  });
  useEffect(() => {
    const camera: MapCamera = {
      getView: () => {
        const c = map.getCenter();
        return { center: { lat: c.lat, lng: c.lng }, zoom: map.getZoom() };
      },
      getSize: () => {
        const s = map.getSize();
        return { width: s.x, height: s.y };
      },
      getMaxZoom: () => map.getMaxZoom(),
      setView: (center, zoom) => map.setView(center, zoom, { animate: false }),
      flyTo: (center, zoom, duration) => map.flyTo(center, zoom, { duration }),
    };
    latest.current.onReady?.(camera);
    latest.current.onViewChange?.(settled(map));

    // Leaflet only reacts to window resizes, so tell it when the sidebar changes the container size.
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map, latest]);
  return null;
}

function Spot({ m, latest }: { m: MapMarker; latest: React.RefObject<MapCanvasProps> }) {
  const hover = (e: L.LeafletMouseEvent) =>
    latest.current.onMarkerHover?.(m.id, { x: e.containerPoint.x, y: e.containerPoint.y });
  const handlers = {
    click: () => latest.current.onMarkerClick?.(m.id),
    mouseover: hover,
    mousemove: hover,
    mouseout: () => latest.current.onMarkerHover?.(null, null),
  };
  const center: [number, number] = [m.lat, m.lng];
  switch (m.kind) {
    case "cluster":
      return <Marker position={center} icon={clusterIcon(m)} eventHandlers={{ click: handlers.click }} />;
    case "pin":
      return (
        <Marker position={center} icon={pinIcon(m.color)} eventHandlers={handlers}>
          {m.label && (
            <Tooltip permanent direction="bottom" offset={[0, 4]} className="map-pin-label" interactive={false}>
              {m.label}
            </Tooltip>
          )}
        </Marker>
      );
    case "dot":
      return (
        <CircleMarker
          center={center}
          radius={4}
          pathOptions={{ color: "#fff", weight: 1, fillColor: m.color, fillOpacity: 0.95 }}
          eventHandlers={handlers}
        />
      );
    case "ring":
      return (
        <CircleMarker center={center} radius={11} interactive={false} pathOptions={{ color: m.color, weight: 3, fill: false }} />
      );
    case "place":
      return (
        <CircleMarker
          center={center}
          radius={7}
          interactive={false}
          pathOptions={{ color: m.color, weight: 2, fillColor: "#fff", fillOpacity: 1 }}
        />
      );
    case "poi":
      return (
        <CircleMarker center={center} radius={6} pathOptions={{ color: "#fff", weight: 2, fillColor: m.color, fillOpacity: 1 }}>
          {m.title && <Tooltip>{m.title}</Tooltip>}
        </CircleMarker>
      );
    case "station":
      return (
        <CircleMarker center={center} radius={4.5} pathOptions={{ color: m.color, weight: 2.5, fillColor: "#fff", fillOpacity: 1 }}>
          {m.title && <Tooltip>{m.title}</Tooltip>}
        </CircleMarker>
      );
    case "tag":
      return <Marker position={center} icon={tagIcon(m.label ?? "")} title={m.title} eventHandlers={{ click: handlers.click }} />;
    case "text":
      return (
        <CircleMarker center={center} radius={0} interactive={false} pathOptions={{ stroke: false, fill: false }}>
          <Tooltip permanent direction="center" className="map-pin-label map-area-label" interactive={false}>
            <span style={{ color: m.color }}>{m.label}</span>
          </Tooltip>
        </CircleMarker>
      );
    case "me":
      return (
        <CircleMarker
          center={center}
          radius={8}
          interactive={false}
          pathOptions={{ color: "#fff", weight: 3, fillColor: MY_LOCATION_COLOR, fillOpacity: 1 }}
        />
      );
  }
}

export default function LeafletMap(props: MapCanvasProps) {
  const { start, markers, outlines = [], lines = [], areas = [], overlay, scrollZoom = true } = props;
  // Handlers change every render, but the map's own listeners are set once.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  return (
    <MapContainer
      center={[start.center.lat, start.center.lng]}
      zoom={start.zoom}
      maxZoom={MAX_ZOOM}
      preferCanvas
      zoomControl={false}
      scrollWheelZoom={scrollZoom}
      // On a touch screen, a one-finger drag over a map inside a page must scroll the page.
      dragging={scrollZoom || !window.matchMedia("(pointer: coarse)").matches}
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={MAX_ZOOM}
      />
      <ZoomControl position="bottomright" />
      <Bridge latest={latest} />
      {areas.map((a) => (
        <Polygon
          key={a.id}
          // Wrapped once more so Leaflet draws separate patches, not one outer ring with the rest as holes.
          positions={a.rings.map((r) => [r])}
          interactive={false}
          pathOptions={{
            color: a.color,
            weight: 1,
            opacity: 0.6,
            stroke: a.stroke !== false,
            fillColor: a.color,
            fillOpacity: a.fill ?? 0.18,
          }}
        />
      ))}
      {overlay && (
        <ImageOverlay
          // A new picture is a new overlay: Leaflet does not swap the image of one in place.
          key={overlay.url}
          url={overlay.url}
          bounds={[
            [overlay.bounds.south, overlay.bounds.west],
            [overlay.bounds.north, overlay.bounds.east],
          ]}
          opacity={overlay.opacity}
          interactive={false}
        />
      )}
      {lines.map((l) => (
        <Polyline
          key={l.id}
          positions={l.paths}
          interactive={false}
          pathOptions={{ color: l.color, weight: l.faint ? 3 : 5, opacity: l.faint ? 0.45 : 0.85 }}
        />
      ))}
      {outlines.map((o) => (
        <Polygon
          key={o.id}
          positions={o.path}
          pathOptions={{ color: o.color, weight: 2, fillColor: o.color, fillOpacity: 0.35 }}
          eventHandlers={{
            click: () => latest.current.onMarkerClick?.(o.id),
            mouseover: (e) => latest.current.onMarkerHover?.(o.id, { x: e.containerPoint.x, y: e.containerPoint.y }),
            mousemove: (e) => latest.current.onMarkerHover?.(o.id, { x: e.containerPoint.x, y: e.containerPoint.y }),
            mouseout: () => latest.current.onMarkerHover?.(null, null),
          }}
        />
      ))}
      {markers.map((m) => (
        <Spot key={`${m.kind}-${m.id}`} m={m} latest={latest} />
      ))}
    </MapContainer>
  );
}
