"use client";
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { CircleMarker, MapContainer, Polygon, TileLayer } from "react-leaflet";

import { colorFor } from "./constants";
import type { Property } from "./types";

/** The small map on a project's page. Scroll zoom is off so it does not capture page scrolling. */
export default function LocationMap({ p, polygon }: { p: Property & { lat: number; lng: number }; polygon: [number, number][] }) {
  const color = colorFor(p.projectType);
  const outlined = polygon.length >= 3;
  return (
    <MapContainer
      {...(outlined
        ? { bounds: L.latLngBounds(polygon), boundsOptions: { padding: [32, 32] as [number, number], maxZoom: 18 } }
        : { center: [p.lat, p.lng] as [number, number], zoom: 17 })}
      maxZoom={19}
      preferCanvas
      scrollWheelZoom={false}
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {outlined ? (
        <Polygon positions={polygon} pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.35 }} />
      ) : (
        <CircleMarker center={[p.lat, p.lng]} radius={7} pathOptions={{ color: "#fff", weight: 1, fillColor: color, fillOpacity: 0.95 }} />
      )}
    </MapContainer>
  );
}
