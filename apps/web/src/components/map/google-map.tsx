/// <reference types="google.maps" />
"use client";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { env } from "@niveshghar/env/web";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useEffect, useRef, useState } from "react";

import { LoadError } from "@/components/load-error";

import { clusterLabel, clusterRadius, flightPath, pixelDistance } from "./geo";
import type { CameraView, MapCamera, MapCanvasProps, MapMarker, SettledView } from "./types";
import { MY_LOCATION_COLOR } from "./types";

const MAP_TYPE_KEY = "niveshghar:map-type";
const MAP_TYPES = ["roadmap", "satellite", "hybrid", "terrain"];
/** The same teardrop the OpenStreetMap pins use. */
const PIN_PATH = "M13 1C6.4 1 1 6.3 1 12.8 1 21.5 13 33 13 33s12-11.5 12-20.2C25 6.3 19.6 1 13 1z";
const RING_COLOR = "#111827";
/** A vector map is what makes the smooth flight possible. A map ID from Google Cloud replaces the demo one. */
const MAP_ID = env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID";

let configured = false;
async function loadGoogleMaps() {
  if (!configured) {
    setOptions({ key: env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!, v: "weekly" });
    configured = true;
  }
  await Promise.all([importLibrary("core"), importLibrary("maps")]);
}

function readMapType(): string {
  try {
    const saved = localStorage.getItem(MAP_TYPE_KEY);
    return saved && MAP_TYPES.includes(saved) ? saved : "roadmap";
  } catch {
    return "roadmap";
  }
}

function saveMapType(type: string) {
  try {
    localStorage.setItem(MAP_TYPE_KEY, type);
  } catch {
    // Storage blocked or full: the map still works, it just opens on the default next time.
  }
}

function settled(map: google.maps.Map): SettledView | null {
  const c = map.getCenter();
  const b = map.getBounds();
  const zoom = map.getZoom();
  if (!c || !b || zoom == null) return null;
  return {
    center: { lat: c.lat(), lng: c.lng() },
    zoom,
    bounds: {
      south: b.getSouthWest().lat(),
      north: b.getNorthEast().lat(),
      west: b.getSouthWest().lng(),
      east: b.getNorthEast().lng(),
    },
  };
}

function styleFor(feature: google.maps.Data.Feature): google.maps.Data.StyleOptions {
  const color = feature.getProperty("color") as string;
  const circle = google.maps.SymbolPath.CIRCLE;
  switch (feature.getProperty("kind") as MapMarker["kind"] | "outline" | "line" | "area") {
    case "area":
      return {
        clickable: false,
        fillColor: color,
        fillOpacity: (feature.getProperty("fill") as number | undefined) ?? 0.18,
        strokeColor: color,
        strokeWeight: feature.getProperty("stroke") === false ? 0 : 1,
        strokeOpacity: 0.6,
        zIndex: 0,
      };
    case "line": {
      const faint = feature.getProperty("faint") as boolean;
      return { clickable: false, strokeColor: color, strokeWeight: faint ? 3 : 5, strokeOpacity: faint ? 0.45 : 0.85, zIndex: 0 };
    }
    case "poi":
      return {
        zIndex: 1,
        title: feature.getProperty("title") as string,
        icon: { path: circle, scale: 6, fillColor: color, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 },
      };
    case "tag":
      return {
        zIndex: 3,
        title: feature.getProperty("title") as string,
        // An invisible circle under the pill: Google only takes clicks on a marker's icon, not its label.
        icon: { path: circle, scale: 14, fillOpacity: 0, strokeOpacity: 0 },
        label: { text: feature.getProperty("label") as string, className: "map-price-tag", color: "#111827", fontSize: "11px", fontWeight: "600" },
      };
    case "text":
      return {
        clickable: false,
        zIndex: 0,
        icon: { path: circle, scale: 0 },
        label: {
          text: feature.getProperty("label") as string,
          className: "map-pin-label",
          color: color,
          fontSize: "11px",
          fontWeight: "500",
        },
      };
    case "station":
      return {
        zIndex: 1,
        title: feature.getProperty("title") as string,
        icon: { path: circle, scale: 4.5, fillColor: "#fff", fillOpacity: 1, strokeColor: color, strokeWeight: 2.5 },
      };
    case "outline":
      return { fillColor: color, fillOpacity: 0.35, strokeColor: color, strokeWeight: 2, zIndex: 1 };
    case "cluster": {
      const count = feature.getProperty("count") as number;
      // The same white tag as the area tags, so a group looks the same either way. The invisible circle under
      // it is what takes the click: Google ignores clicks on a marker's label.
      return {
        zIndex: 3,
        icon: { path: circle, scale: clusterRadius(count), fillOpacity: 0, strokeOpacity: 0 },
        label: { text: clusterLabel(count), className: "map-price-tag", color: "#111827", fontSize: "11px", fontWeight: "600" },
      };
    }
    case "dot":
      return {
        zIndex: 2,
        icon: { path: circle, scale: 4, fillColor: color, fillOpacity: 0.95, strokeColor: "#fff", strokeWeight: 1 },
      };
    case "pin": {
      const label = feature.getProperty("label") as string | undefined;
      return {
        zIndex: 3,
        ...(label && { label: { text: label, className: "map-pin-label", color: "#111827", fontSize: "11px", fontWeight: "600" } }),
        icon: {
          path: PIN_PATH,
          anchor: new google.maps.Point(13, 34),
          // The label sits under the pin's tip instead of over the pin.
          labelOrigin: new google.maps.Point(13, 44),
          scale: 1,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: "#fff",
          strokeWeight: 2,
        },
      };
    }
    case "ring":
      return {
        zIndex: 4,
        clickable: false,
        icon: { path: circle, scale: 11, fillOpacity: 0, strokeColor: RING_COLOR, strokeWeight: 3 },
      };
    case "place":
      return {
        zIndex: 5,
        clickable: false,
        icon: { path: circle, scale: 7, fillColor: "#fff", fillOpacity: 1, strokeColor: RING_COLOR, strokeWeight: 2 },
      };
    case "me":
      return {
        zIndex: 6,
        clickable: false,
        icon: { path: circle, scale: 8, fillColor: MY_LOCATION_COLOR, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 3 },
      };
    default:
      return {};
  }
}

/**
 * Camera moves. A vector map renders any zoom level, so it follows the smooth path frame by frame. A raster map
 * has whole zoom levels only, and satellite can fall back to raster, so there it zooms out one level at a time
 * until the target is in view, glides across, then zooms in: still a move the eye can follow, never a jump.
 */
function createCamera(map: google.maps.Map, container: HTMLElement) {
  let flight = 0;
  let flying = false;

  const stop = () => {
    flight++;
    flying = false;
  };
  const getView = (): CameraView => {
    const c = map.getCenter();
    return { center: { lat: c?.lat() ?? 0, lng: c?.lng() ?? 0 }, zoom: map.getZoom() ?? 0 };
  };
  const getSize = () => ({ width: container.clientWidth, height: container.clientHeight });

  const smooth = (target: CameraView, durationSeconds: number, id: number) => {
    const at = flightPath(getView(), target, getSize());
    const startedAt = performance.now();
    const frame = (now: number) => {
      if (id !== flight) return;
      const t = (now - startedAt) / (durationSeconds * 1000);
      const { center, zoom } = at(t);
      map.moveCamera({ center, zoom });
      if (t < 1) requestAnimationFrame(frame);
      else flying = false;
    };
    requestAnimationFrame(frame);
  };

  const stepped = (target: CameraView, durationSeconds: number, id: number) => {
    const from = getView();
    const size = getSize();
    const reach = Math.min(size.width, size.height) * 0.8;
    let top = Math.round(Math.min(from.zoom, target.zoom));
    while (top > 0 && pixelDistance(from.center, target.center, top) > reach) top--;

    const steps: (() => void)[] = [];
    for (let z = Math.round(from.zoom) - 1; z >= top; z--) steps.push(() => map.setZoom(z));
    steps.push(() => map.panTo(target.center));
    for (let z = top + 1; z <= target.zoom; z++) steps.push(() => map.setZoom(z));

    const gap = (durationSeconds * 1000) / steps.length;
    const next = (i: number) => {
      if (id !== flight) return;
      if (i === steps.length) {
        map.setCenter(target.center);
        map.setZoom(target.zoom);
        flying = false;
        return;
      }
      steps[i]!();
      setTimeout(() => next(i + 1), gap);
    };
    next(0);
  };

  const camera: MapCamera = {
    getView,
    getSize,
    getMaxZoom: () => map.get("maxZoom") ?? 20,
    setView: (center, zoom) => {
      stop();
      map.setCenter(center);
      map.setZoom(zoom);
    },
    flyTo: (center, zoom, durationSeconds) => {
      stop();
      flying = true;
      const vector = map.getRenderingType() === google.maps.RenderingType.VECTOR;
      (vector ? smooth : stepped)({ center, zoom }, durationSeconds, flight);
    },
  };
  return { camera, stop, isFlying: () => flying };
}

type Wanted = { signature: string; build: () => google.maps.Data.FeatureOptions };

/**
 * One entry for each thing on the map. The signature says whether it changed since the last render, and a
 * feature is built only when it did: this runs on every render, including each hover.
 */
function wantedFeatures(
  markers: MapMarker[],
  outlines: NonNullable<MapCanvasProps["outlines"]>,
  lines: NonNullable<MapCanvasProps["lines"]>,
  areas: NonNullable<MapCanvasProps["areas"]>,
) {
  const features = new Map<string, Wanted>();
  for (const a of areas) {
    const id = `area:${a.id}`;
    features.set(id, {
      signature: `${a.color},${a.rings.length},${a.fill ?? ""},${a.stroke ?? ""}`,
      build: () => ({
        id,
        // Each ring is its own polygon: these are separate patches, not one shape with holes.
        geometry: new google.maps.Data.MultiPolygon(a.rings.map((r) => [r.map(([lat, lng]) => ({ lat, lng }))])),
        properties: { kind: "area", color: a.color, fill: a.fill, stroke: a.stroke },
      }),
    });
  }
  for (const l of lines) {
    const id = `line:${l.id}`;
    features.set(id, {
      signature: `${l.color},${l.faint ?? ""},${l.paths.length}`,
      build: () => ({
        id,
        geometry: new google.maps.Data.MultiLineString(l.paths.map((p) => p.map(([lat, lng]) => ({ lat, lng })))),
        properties: { kind: "line", color: l.color, faint: !!l.faint },
      }),
    });
  }
  for (const m of markers) {
    const id = `${m.kind}:${m.id}`;
    features.set(id, {
      signature: `${m.lat},${m.lng},${m.color},${m.count ?? ""},${m.label ?? ""}`,
      build: () => ({
        id,
        geometry: new google.maps.Data.Point({ lat: m.lat, lng: m.lng }),
        properties: { kind: m.kind, color: m.color, target: m.id, count: m.count, title: m.title, label: m.label },
      }),
    });
  }
  for (const o of outlines) {
    const id = `outline:${o.id}`;
    features.set(id, {
      signature: `${o.color},${o.path.length},${o.path[0]?.join()}`,
      build: () => ({
        id,
        geometry: new google.maps.Data.Polygon([o.path.map(([lat, lng]) => ({ lat, lng }))]),
        properties: { kind: "outline", color: o.color, target: o.id },
      }),
    });
  }
  return features;
}

export default function GoogleMap(props: MapCanvasProps) {
  const { markers, outlines = [], lines = [], areas = [], overlay, transit = false } = props;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = useRef(new Map<string, string>());
  // Handlers change every render, but the map's own listeners are set once.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    const el = box.current;
    if (!el) return;

    loadGoogleMaps()
      .then(() => {
        if (cancelled) return;
        const { start, scrollZoom = true } = latest.current;
        // Phones pinch to zoom, and the wide type bar and street view peg do not fit or work by touch. Followed
        // live, so a rotated tablet or resized window gets the right controls without a reload.
        const phone = window.matchMedia("(max-width: 767px)");
        const controls = (narrow: boolean): google.maps.MapOptions => ({
          mapTypeControl: true,
          mapTypeControlOptions: {
            style: narrow ? google.maps.MapTypeControlStyle.DROPDOWN_MENU : google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
            // This menu always opens downward, so at the bottom of the map it would be cut off.
            position: narrow ? google.maps.ControlPosition.RIGHT_TOP : google.maps.ControlPosition.BOTTOM_LEFT,
            mapTypeIds: MAP_TYPES,
          },
          zoomControl: !narrow,
          zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
          streetViewControl: !narrow,
          streetViewControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
        });
        const instance = new google.maps.Map(el, {
          ...controls(phone.matches),
          center: start.center,
          zoom: start.zoom,
          maxZoom: 20,
          mapId: MAP_ID,
          renderingType: google.maps.RenderingType.VECTOR,
          mapTypeId: latest.current.mapType ?? readMapType(),
          fullscreenControl: false,
          rotateControl: false,
          cameraControl: false,
          gestureHandling: scrollZoom ? "greedy" : "cooperative",
        });

        const { camera, stop, isFlying } = createCamera(instance, el);
        instance.data.setStyle(styleFor);

        const targetOf = (e: google.maps.Data.MouseEvent) => e.feature.getProperty("target") as string;
        // Stations and nearby places are clickable only so Google shows their name on hover; they are not projects.
        const isStation = (e: google.maps.Data.MouseEvent) => {
          const kind = e.feature.getProperty("kind");
          return kind === "station" || kind === "poi" || kind === "text";
        };
        let first = true;
        const listeners = [
          instance.addListener("idle", () => {
            // Mid-flight pauses are not where the user ended up, so they must not load projects.
            if (isFlying()) return;
            const view = settled(instance);
            if (!view) return;
            latest.current.onViewChange?.(view);
            if (!first) latest.current.onMoved?.(view);
            first = false;
          }),
          instance.addListener("maptypeid_changed", () => saveMapType(instance.getMapTypeId() ?? "roadmap")),
          instance.data.addListener("click", (e: google.maps.Data.MouseEvent) => {
            if (!isStation(e)) latest.current.onMarkerClick?.(targetOf(e));
          }),
          // The Data layer has no mousemove, so the hover card stays where the pointer came in.
          instance.data.addListener("mouseover", (e: google.maps.Data.MouseEvent) => {
            const dom = e.domEvent;
            if (!("clientX" in dom) || isStation(e)) return;
            const rect = el.getBoundingClientRect();
            latest.current.onMarkerHover?.(targetOf(e), { x: dom.clientX - rect.left, y: dom.clientY - rect.top });
          }),
          instance.data.addListener("mouseout", () => latest.current.onMarkerHover?.(null, null)),
        ];

        // Grabbing the map during a flight hands control back to the user.
        el.addEventListener("pointerdown", stop, { capture: true });
        el.addEventListener("wheel", stop, { capture: true, passive: true });
        const onPhoneChange = (e: MediaQueryListEvent) => instance.setOptions(controls(e.matches));
        phone.addEventListener("change", onPhoneChange);

        cleanup = () => {
          phone.removeEventListener("change", onPhoneChange);
          stop();
          for (const l of listeners) l.remove();
          el.removeEventListener("pointerdown", stop, { capture: true });
          el.removeEventListener("wheel", stop, { capture: true });
        };

        shown.current = new Map();
        setMap(instance);
        latest.current.onReady?.(camera);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (!map) return;
    const next = wantedFeatures(markers, outlines, lines, areas);
    for (const id of shown.current.keys()) {
      if (next.has(id)) continue;
      const feature = map.data.getFeatureById(id);
      if (feature) map.data.remove(feature);
      shown.current.delete(id);
    }
    for (const [id, { signature, build }] of next) {
      if (shown.current.get(id) === signature) continue;
      map.data.add(build()); // replaces any feature with the same id
      shown.current.set(id, signature);
    }
  }, [map, markers, outlines, lines, areas]);

  // A picture over the map, such as the smooth price surface: replaced whenever the picture or its box changes.
  const overlayKey = overlay ? `${overlay.url}|${overlay.opacity}` : "";
  useEffect(() => {
    if (!map || !overlay) return;
    const { south, north, west, east } = overlay.bounds;
    const ground = new google.maps.GroundOverlay(
      overlay.url,
      { south, north, west, east },
      { clickable: false, opacity: overlay.opacity },
    );
    ground.setMap(map);
    return () => ground.setMap(null);
    // The key stands for the overlay's contents, so a new object with the same picture does not redraw it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, overlayKey]);

  // Google's own transit layer: made once, then put on or taken off the map.
  const transitLayer = useRef<google.maps.TransitLayer | null>(null);
  useEffect(() => {
    if (!map) return;
    if (transit) {
      transitLayer.current ??= new google.maps.TransitLayer();
      transitLayer.current.setMap(map);
    } else transitLayer.current?.setMap(null);
  }, [map, transit]);

  return (
    <div className="relative h-full w-full">
      <div ref={box} className="h-full w-full" />
      {!map && !failed && <Skeleton className="absolute inset-0" />}
      {failed && (
        // Google's loader keeps a failed load for the life of the page, so trying again means reloading it.
        <LoadError
          className="absolute inset-0 flex-col justify-center bg-muted p-4 text-center"
          message="Google Maps could not load. Check your connection."
          retryLabel="Reload page"
          onRetry={() => window.location.reload()}
        />
      )}
    </div>
  );
}
