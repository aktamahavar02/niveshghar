"use client";
import { Button } from "@niveshghar/ui/components/button";
import { SatelliteIcon } from "lucide-react";
import { useState } from "react";

import { boundsOf, fitView } from "@/components/map/geo";
import MapCanvas, { GOOGLE_AVAILABLE } from "@/components/map/map-canvas";

import { colorFor } from "./constants";
import type { Property } from "./types";

const OUTLINE_PADDING = 32;
const OUTLINE_MAX_ZOOM = 18;

/**
 * The small map on a project's page. Scroll zoom is off so it does not capture page scrolling. It starts on
 * OpenStreetMap, which is free: Google bills every map it creates, and most visitors only glance at this one.
 * Google's satellite view loads only when asked for.
 */
export default function LocationMap({ p, polygon }: { p: Property & { lat: number; lng: number }; polygon: [number, number][] }) {
  const [satellite, setSatellite] = useState(false);
  const color = colorFor(p.projectType);
  const id = String(p.id);
  const outlined = polygon.length >= 3;
  return (
    <div className="relative size-full">
      {GOOGLE_AVAILABLE && !satellite && (
        <Button
          variant="secondary"
          size="sm"
          className="absolute top-2 right-2 z-[1000] shadow-md max-md:h-10"
          onClick={() => setSatellite(true)}
        >
          <SatelliteIcon data-icon="inline-start" />
          Satellite view
        </Button>
      )}
      <MapCanvas
        key={satellite ? "google" : "osm"}
        provider={satellite ? undefined : "leaflet"}
        mapType={satellite ? "hybrid" : undefined}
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
    </div>
  );
}
