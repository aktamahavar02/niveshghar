"use client";
import type { PlaceSuggestion } from "@niveshghar/api/rera/types";
import { useState } from "react";
import { toast } from "sonner";

export const MY_LOCATION_ID = "my-location";
/** How far around the user the map frames, in degrees: about 450 m each way, close enough to show single projects. */
const MY_LOCATION_SPAN = 0.004;
const LOCATE_TIMEOUT_MS = 10_000;
const LOCATE_MAX_AGE_MS = 60_000;
/** Every project is in Gujarat, so flying anywhere else would only show an empty map. */
const GUJARAT = { south: 20, north: 24.8, west: 68, east: 74.7 };

/** Call `locate` only from a tap, so the browser's permission prompt always follows something the user did. */
export function useMyLocation(onFound: (place: PlaceSuggestion) => void) {
  const [locating, setLocating] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) {
      toast.error("This browser cannot share your location");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lng } }) => {
        setLocating(false);
        if (lat < GUJARAT.south || lat > GUJARAT.north || lng < GUJARAT.west || lng > GUJARAT.east) {
          toast.info("You are outside Gujarat. NiveshGhar only has projects in Gujarat for now.");
          return;
        }
        onFound({
          id: MY_LOCATION_ID,
          name: "Your location",
          kind: "location",
          context: null,
          lat,
          lng,
          bounds: {
            south: lat - MY_LOCATION_SPAN,
            north: lat + MY_LOCATION_SPAN,
            west: lng - MY_LOCATION_SPAN,
            east: lng + MY_LOCATION_SPAN,
          },
        });
      },
      (error) => {
        setLocating(false);
        toast.error(
          error.code === error.PERMISSION_DENIED
            ? "Location is blocked. Allow it in your browser settings to see projects near you."
            : "Could not get your location. Try again.",
        );
      },
      { enableHighAccuracy: true, timeout: LOCATE_TIMEOUT_MS, maximumAge: LOCATE_MAX_AGE_MS },
    );
  };

  return { locating, locate };
}
