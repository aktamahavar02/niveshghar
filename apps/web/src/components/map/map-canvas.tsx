"use client";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import dynamic from "next/dynamic";

import { useMapProvider } from "./provider";
import type { MapCanvasProps } from "./types";

export { GOOGLE_AVAILABLE } from "./provider";

const loading = () => <Skeleton className="h-full w-full" />;

// Only the chosen provider's code is downloaded. Both touch `window`, so neither renders on the server.
const GoogleMapView = dynamic(() => import("./google-map"), { ssr: false, loading });
const LeafletMapView = dynamic(() => import("./leaflet-map"), { ssr: false, loading });

/**
 * `provider="leaflet"` forces OpenStreetMap, for maps not worth a billed Google map load (Google charges per
 * map created, whatever happens on it after).
 */
export default function MapCanvas({ provider, ...props }: MapCanvasProps & { provider?: "leaflet" }) {
  // Google when there is a key and the visitor has not picked OpenStreetMap on their profile.
  const google = useMapProvider() === "google";
  return google && provider !== "leaflet" ? <GoogleMapView {...props} /> : <LeafletMapView {...props} />;
}
