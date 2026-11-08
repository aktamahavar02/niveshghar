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

/** Whether a Google map can be shown here at all: a key exists and Google is not switched off. */
export const GOOGLE_AVAILABLE = useGoogle;

/**
 * `provider="leaflet"` forces OpenStreetMap, for maps not worth a billed Google map load (Google charges per
 * map created, whatever happens on it after).
 */
export default function MapCanvas({ provider, ...props }: MapCanvasProps & { provider?: "leaflet" }) {
  return useGoogle && provider !== "leaflet" ? <GoogleMapView {...props} /> : <LeafletMapView {...props} />;
}
