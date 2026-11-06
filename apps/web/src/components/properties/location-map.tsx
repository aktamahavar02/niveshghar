"use client";
import { boundsOf, fitView } from "@/components/map/geo";
import MapCanvas from "@/components/map/map-canvas";

import { colorFor } from "./constants";
import type { Property } from "./types";

const OUTLINE_PADDING = 32;
const OUTLINE_MAX_ZOOM = 18;

/** The small map on a project's page. Scroll zoom is off so it does not capture page scrolling. */
export default function LocationMap({ p, polygon }: { p: Property & { lat: number; lng: number }; polygon: [number, number][] }) {
  const color = colorFor(p.projectType);
  const id = String(p.id);
  const outlined = polygon.length >= 3;
  return (
    <MapCanvas
      start={{ center: { lat: p.lat, lng: p.lng }, zoom: 17 }}
      scrollZoom={false}
      markers={outlined ? [] : [{ id, lat: p.lat, lng: p.lng, color, kind: "dot" }]}
      outlines={outlined ? [{ id, path: polygon, color }] : []}
      onReady={(camera) => {
        if (!outlined) return;
        const bounds = boundsOf(polygon.map(([lat, lng]) => ({ lat, lng })));
        const { center, zoom } = fitView(bounds, camera.getSize(), OUTLINE_PADDING, OUTLINE_MAX_ZOOM);
        camera.setView(center, zoom);
      }}
    />
  );
}
