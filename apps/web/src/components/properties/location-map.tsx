"use client";
import { Button } from "@niveshghar/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { MapIcon, MapPinnedIcon, SatelliteIcon } from "lucide-react";
import { useState } from "react";

import { boundsOf, fitView } from "@/components/map/geo";
import MapCanvas, { GOOGLE_AVAILABLE } from "@/components/map/map-canvas";
import type { MapCamera } from "@/components/map/types";
import { trpc } from "@/utils/trpc";

import { colorFor } from "./constants";
import { NearbyKey, nearbyMarkers } from "./nearby-markers";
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
  const [camera, setCamera] = useState<MapCamera | null>(null);
  const [showNearby, setShowNearby] = useState(false);
  // The same saved copy the Nearby card reads (and refreshes), so both always agree.
  const nearby = useQuery({ ...trpc.rera.nearby.queryOptions({ id: p.id }), staleTime: 5 * 60_000, retry: 1 });
  const color = colorFor(p.projectType);
  const id = String(p.id);
  const outlined = polygon.length >= 3;
  const places = nearbyMarkers(nearby.data?.data, p.id);
  const shownPlaces = showNearby ? places : [];

  /** The project itself, or the project and every nearby marker. */
  const frame = (cam: MapCamera, withNearby: boolean) => {
    const points = [
      ...(outlined ? polygon.map(([lat, lng]) => ({ lat, lng })) : [{ lat: p.lat, lng: p.lng }]),
      ...(withNearby ? places : []),
    ];
    if (points.length < 2) {
      cam.setView({ lat: p.lat, lng: p.lng }, 17);
      return;
    }
    const { center, zoom } = fitView(boundsOf(points), cam.getSize(), OUTLINE_PADDING, OUTLINE_MAX_ZOOM);
    cam.setView(center, zoom);
  };

  return (
    <div className="relative size-full">
      <div className="absolute top-2 right-2 z-[1000] flex flex-col items-end gap-1.5">
        <div className="flex gap-1.5">
          {places.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              aria-pressed={showNearby}
              className="shadow-md max-md:h-10"
              onClick={() => {
                const next = !showNearby;
                setShowNearby(next);
                if (camera) frame(camera, next);
              }}
            >
              <MapPinnedIcon data-icon="inline-start" />
              {showNearby ? "Hide nearby" : "What’s near"}
            </Button>
          )}
          {GOOGLE_AVAILABLE && (
            <Button
              variant="secondary"
              size="sm"
              className="shadow-md max-md:h-10"
              aria-pressed={satellite}
              onClick={() => setSatellite(!satellite)}
            >
              {satellite ? <MapIcon data-icon="inline-start" /> : <SatelliteIcon data-icon="inline-start" />}
              {satellite ? "Street map" : "Satellite view"}
            </Button>
          )}
        </div>
        {showNearby && <NearbyKey markers={places} />}
      </div>
      <MapCanvas
        key={satellite ? "google" : "osm"}
        provider={satellite ? undefined : "leaflet"}
        mapType={satellite ? "hybrid" : undefined}
        start={{ center: { lat: p.lat, lng: p.lng }, zoom: 17 }}
        scrollZoom={false}
        markers={[
          ...shownPlaces,
          ...(outlined ? [] : [{ id, lat: p.lat, lng: p.lng, color, kind: "dot" as const }]),
          // Zoomed out to the nearby places, the project itself needs a ring to stand out.
          ...(showNearby ? [{ id: `${id}-ring`, lat: p.lat, lng: p.lng, color: "#111827", kind: "ring" as const }] : []),
        ]}
        outlines={outlined ? [{ id, path: polygon, color }] : []}
        onReady={(cam) => {
          setCamera(cam);
          // A switch to or from satellite makes a new map, which keeps the nearby view if it was on.
          if (outlined || showNearby) frame(cam, showNearby);
        }}
      />
    </div>
  );
}
