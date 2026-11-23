import type { Bounds, CameraView, LatLng, MapSize } from "./types";

const TILE = 256;
const worldSize = (zoom: number) => TILE * 2 ** zoom;

/** Web Mercator, which every provider here uses. x and y run from 0 to 1 across the world. */
function project({ lat, lng }: LatLng) {
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: (lng + 180) / 360, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

function unproject(x: number, y: number): LatLng {
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
    lng: x * 360 - 180,
  };
}

export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Pixels between two points at a zoom level. */
export function pixelDistance(a: LatLng, b: LatLng, zoom: number): number {
  const p = project(a);
  const q = project(b);
  return Math.hypot(p.x - q.x, p.y - q.y) * worldSize(zoom);
}

/** Where `p` is drawn, in pixels from the map's top-left corner, with the map at `view` and this size. */
export function screenPoint(p: LatLng, view: CameraView, size: MapSize): { x: number; y: number } {
  const a = project(view.center);
  const b = project(p);
  const scale = worldSize(view.zoom);
  return { x: size.width / 2 + (b.x - a.x) * scale, y: size.height / 2 + (b.y - a.y) * scale };
}

/** The centre that puts `target` this many pixels left of the middle of the map. */
export function shiftedCenter(target: LatLng, zoom: number, shiftX: number, shiftY = 0): LatLng {
  const p = project(target);
  return unproject(p.x + shiftX / worldSize(zoom), p.y + shiftY / worldSize(zoom));
}

export function boundsOf(points: LatLng[]): Bounds {
  return {
    south: Math.min(...points.map((p) => p.lat)),
    north: Math.max(...points.map((p) => p.lat)),
    west: Math.min(...points.map((p) => p.lng)),
    east: Math.max(...points.map((p) => p.lng)),
  };
}

export const contains = (b: Bounds, p: LatLng) =>
  p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east;

/** The whole-number zoom and centre that frame `bounds`. A single point lands at `maxZoom`. */
export function fitView(bounds: Bounds, size: MapSize, padding: number, maxZoom: number): CameraView {
  const sw = project({ lat: bounds.south, lng: bounds.west });
  const ne = project({ lat: bounds.north, lng: bounds.east });
  const dx = Math.abs(ne.x - sw.x) * TILE;
  const dy = Math.abs(sw.y - ne.y) * TILE;
  const room = (px: number) => Math.max(1, px - 2 * padding);
  const fit = Math.log2(Math.min(room(size.width) / (dx || 1e-9), room(size.height) / (dy || 1e-9)));
  return {
    center: unproject((sw.x + ne.x) / 2, (sw.y + ne.y) / 2),
    zoom: Math.max(0, Math.min(maxZoom, Math.floor(fit))),
  };
}

/**
 * The path of a smooth zoom-and-pan (van Wijk and Nuij, the same one Leaflet's flyTo uses). Gives the camera at
 * any moment `t` from 0 to 1, for a map that has no flight of its own.
 */
export function flightPath(from: CameraView, to: CameraView, size: MapSize): (t: number) => CameraView {
  const RHO = 1.42;
  const RHO2 = RHO * RHO;
  const w0 = Math.max(size.width, size.height);
  const w1 = w0 * 2 ** (from.zoom - to.zoom);
  const a = project(from.center);
  const b = project(to.center);
  const u1 = Math.hypot(b.x - a.x, b.y - a.y) * worldSize(from.zoom) || 1;

  const r = (i: 0 | 1) => {
    const t1 = w1 * w1 - w0 * w0 + (i ? -1 : 1) * RHO2 * RHO2 * u1 * u1;
    const b1 = 2 * (i ? w1 : w0) * RHO2 * u1;
    const c = t1 / b1;
    const sq = Math.sqrt(c * c + 1) - c;
    return sq < 1e-9 ? -18 : Math.log(sq);
  };
  const r0 = r(0);
  const total = (r(1) - r0) / RHO;
  const width = (s: number) => (w0 * Math.cosh(r0)) / Math.cosh(r0 + RHO * s);
  const along = (s: number) => (w0 * (Math.cosh(r0) * Math.tanh(r0 + RHO * s) - Math.sinh(r0))) / RHO2;

  return (t) => {
    if (t >= 1) return to;
    const s = (1 - (1 - t) ** 1.5) * total;
    const share = along(s) / u1;
    return {
      center: unproject(a.x + (b.x - a.x) * share, a.y + (b.y - a.y) * share),
      zoom: from.zoom + Math.log2(w0 / width(s)),
    };
  };
}

/** Bubble radius in pixels: bigger for more projects, within limits that stay readable. */
export const clusterRadius = (count: number) => Math.min(20, 11 + Math.log10(count) * 3.5);

/** "1.2k" rather than "1234", so a label fits its bubble. */
export const clusterLabel = (count: number) => (count >= 1000 ? `${Math.round(count / 100) / 10}k` : String(count));
