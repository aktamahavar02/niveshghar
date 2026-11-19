/**
 * What the app needs from a map, with no map library's types in it. Everything outside this folder uses only
 * these, so a provider is swapped by adding one file here.
 */
export type LatLng = { lat: number; lng: number };
export type Bounds = { south: number; north: number; west: number; east: number };
export type MapSize = { width: number; height: number };
export type CameraView = { center: LatLng; zoom: number };
export type SettledView = CameraView & { bounds: Bounds };

export type MapCamera = {
  getView(): CameraView;
  getSize(): MapSize;
  getMaxZoom(): number;
  /** Jump, with no animation. */
  setView(center: LatLng, zoom: number): void;
  /** One continuous move the eye can follow: up and out, across, then down. */
  flyTo(center: LatLng, zoom: number, durationSeconds: number): void;
};

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  /**
   * `ring`, `place`, `me`, `station` and `poi` only mark a spot, so they are never reported as clicked or
   * hovered. A `poi` is a nearby place (school, temple, power line …), filled with its colour. A `text` is only
   * its `label`, such as an area's name, with no mark and no pointer events. A `tag` is its `label` on a small
   * white pill, such as an area's price and count, centred on the spot; clicks are reported like a cluster's.
   */
  kind: "dot" | "pin" | "ring" | "place" | "me" | "cluster" | "station" | "poi" | "text" | "tag";
  /** The number on a `cluster`. */
  count?: number;
  /** Shown as a plain tooltip on a `station` or `poi`. */
  title?: string;
  /** Always-visible text under a `pin`, such as the project name, or the whole of a `text`. */
  label?: string;
};

/** The same blue dot every map app uses for "you are here". */
export const MY_LOCATION_COLOR = "#1a73e8";

export type MapOutline = { id: string; path: [number, number][]; color: string };

/** A lightly filled area drawn under everything else, such as an industrial estate. Never clicked or hovered. */
export type MapArea = {
  id: string;
  rings: [number, number][][];
  color: string;
  /** Fill opacity, 0.18 by default: light enough to read the map through. */
  fill?: number;
  /** Off for areas that tile together, such as the price grid, where outlines would draw a mesh. */
  stroke?: boolean;
};

/** A picture stretched over a box of the map, under the markers, such as the smooth price surface. Never clicked. */
export type MapOverlay = { url: string; bounds: Bounds; opacity: number };

/** A line drawn under the markers, such as a metro route. Never clicked or hovered. */
export type MapLine = {
  id: string;
  /** One or more runs of [lat, lng]. */
  paths: [number, number][][];
  color: string;
  /** Fainter and thinner, for a line still being built. */
  faint?: boolean;
};

export type MapCanvasProps = {
  start: CameraView;
  markers: MapMarker[];
  outlines?: MapOutline[];
  lines?: MapLine[];
  areas?: MapArea[];
  overlay?: MapOverlay | null;
  /** Google only: Google's own metro and rail lines and stations. */
  transit?: boolean;
  /** Off where the map sits in a scrolling page, so it does not capture page scrolling. */
  scrollZoom?: boolean;
  /** Google only: open in this map type instead of the one last picked. */
  mapType?: "satellite" | "hybrid";
  onReady?: (camera: MapCamera) => void;
  /** Every time the map settles, including the first time. */
  onViewChange?: (view: SettledView) => void;
  /** Real moves only, not the first report, which is just the starting position. */
  onMoved?: (view: SettledView) => void;
  onMarkerClick?: (id: string) => void;
  /** `point` is in pixels from the map's top-left corner. Null `id` when the pointer leaves. */
  onMarkerHover?: (id: string | null, point: { x: number; y: number } | null) => void;
};
