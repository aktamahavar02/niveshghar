"use client";
import { env } from "@niveshghar/env/web";
import { useSyncExternalStore } from "react";

export type MapProvider = "google" | "osm";

/** Whether a Google map can be shown here at all: a key exists and Google is not switched off. */
export const GOOGLE_AVAILABLE = !!env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && env.NEXT_PUBLIC_MAP_PROVIDER !== "leaflet";

const KEY = "niveshghar:map-provider";
/** OpenStreetMap unless the visitor picks Google: it is free, while Google bills every map it draws. */
const DEFAULT: MapProvider = "osm";
const listeners = new Set<() => void>();

function read(): MapProvider {
  if (!GOOGLE_AVAILABLE) return "osm";
  try {
    return localStorage.getItem(KEY) === "google" ? "google" : "osm";
  } catch {
    return DEFAULT;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changing the setting applies here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * The map the visitor picked on their profile: OpenStreetMap (the default) or Google, when a key exists. Kept
 * on this device, not the account, so it needs no database change and works before login.
 */
export function useMapProvider(): MapProvider {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

export function setMapProvider(provider: MapProvider) {
  try {
    localStorage.setItem(KEY, provider);
  } catch {
    // Private windows can refuse storage; the choice then lasts until the page is reloaded.
  }
  for (const l of listeners) l();
}
