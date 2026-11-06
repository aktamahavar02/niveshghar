"use client";
import { env } from "@niveshghar/env/web";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import dynamic from "next/dynamic";

import type { MapCanvasProps } from "./types";

const loading = () => <Skeleton className="h-full w-full" />;

// Only the chosen provider's code is downloaded. Both touch `window`, so neither renders on the server.
const GoogleMapView = dynamic(() => import("./google-map"), { ssr: false, loading });
const LeafletMapView = dynamic(() => import("./leaflet-map"), { ssr: false, loading });

/** Google once there is a key, OpenStreetMap otherwise, or whichever NEXT_PUBLIC_MAP_PROVIDER names. */
const useGoogle = !!env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && env.NEXT_PUBLIC_MAP_PROVIDER !== "leaflet";

export default function MapCanvas(props: MapCanvasProps) {
  return useGoogle ? <GoogleMapView {...props} /> : <LeafletMapView {...props} />;
}
