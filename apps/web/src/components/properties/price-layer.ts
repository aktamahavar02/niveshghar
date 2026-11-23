"use client";
import type { AreaUnit } from "@niveshghar/api/preferences";
import { AREA_UNIT_INFO } from "@niveshghar/api/rera/format";
import type { PriceCell, PriceGrid, ProjectCriteria } from "@niveshghar/api/rera/types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Bounds, MapArea, MapMarker, MapOverlay } from "@/components/map/types";
import { trpc } from "@/utils/trpc";

import { PIN_ZOOM } from "./constants";

/**
 * Two ways to draw the same medians. `grid`: each cell of the server's grid filled with its own colour, so what
 * is shown is exactly what was measured. `smooth`: inverse distance weighting between the cells, a continuous
 * surface that reads more like a heat map but fills gaps between measured cells with guesses.
 */
export type PriceMode = "grid" | "smooth";
export const PRICE_MODES: { value: PriceMode; label: string }[] = [
  { value: "grid", label: "Grid" },
  { value: "smooth", label: "Smooth" },
];

/** Cheap to dear: green, amber, red. */
const STOPS = [
  [22, 163, 74],
  [234, 179, 8],
  [220, 38, 38],
] as const;
export const PRICE_GRADIENT = `linear-gradient(to right, rgb(${STOPS[0].join()}), rgb(${STOPS[1].join()}), rgb(${STOPS[2].join()}))`;

/**
 * Where a rate sits on the view's scale, 0 to 1: the 10th percentile is 0, the median 0.5, the 90th 1. Pinned to
 * percentiles rather than min and max, so one outlier does not wash every other cell into the same colour.
 */
function position(v: number, s: NonNullable<PriceGrid["scale"]>) {
  const t = v <= s.mid ? 0.5 * ((v - s.low) / Math.max(1, s.mid - s.low)) : 0.5 + 0.5 * ((v - s.mid) / Math.max(1, s.high - s.mid));
  return Math.min(1, Math.max(0, t));
}

function rgb(t: number): [number, number, number] {
  const [a, b, u] = t <= 0.5 ? [STOPS[0], STOPS[1], t * 2] : [STOPS[1], STOPS[2], (t - 0.5) * 2];
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * u)) as [number, number, number];
}

const hex = (c: [number, number, number]) => `#${c.map((n) => n.toString(16).padStart(2, "0")).join("")}`;

/** ₹ per m² in the visitor's unit, rounded like `pricePerArea`. */
export const perUnit = (perSqm: number, unit: AreaUnit) => Math.round(perSqm / AREA_UNIT_INFO[unit].perSqm);

/** "₹4.8k", short enough to sit inside a grid cell. */
export function compactRupees(n: number) {
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(n >= 1_000_000 ? 0 : 1)}L`;
  if (n >= 1_000) return `₹${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return `₹${n}`;
}

/** The grid's extent: every cell's square, edge to edge. */
function extent(cells: PriceCell[], size: number): Bounds {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const c of cells) {
    south = Math.min(south, c.south);
    north = Math.max(north, c.south + size);
    west = Math.min(west, c.west);
    east = Math.max(east, c.west + size);
  }
  return { south, north, west, east };
}

/** The longest side of the smooth picture, in pixels. The browser stretches it smoothly over the map. */
const SMOOTH_PIXELS = 220;
/** Each cell's reach, in cell sizes. Past it the surface fades out instead of inventing prices for empty land. */
const SMOOTH_REACH = 2.2;

/**
 * Inverse distance weighting: each pixel's rate is the average of nearby cells' medians, each weighted by its
 * project count over the squared distance, so close, well-measured cells count most. Pixels far from every cell
 * fade to clear. Drawn on a canvas and handed to the map as a picture.
 */
function smoothSurface(grid: PriceGrid): MapOverlay | null {
  const { size, scale } = grid;
  // Only cells with enough priced projects carry a value; the rest are counted but not averaged.
  const cells = grid.cells.filter((c): c is PriceCell & { medianPerSqm: number } => c.medianPerSqm != null);
  if (!scale || cells.length === 0 || typeof document === "undefined") return null;
  const box = extent(cells, size);
  const cosLat = Math.cos((((box.south + box.north) / 2) * Math.PI) / 180);
  const spanX = (box.east - box.west) * cosLat;
  const spanY = box.north - box.south;
  const width = Math.max(1, Math.round(spanX >= spanY ? SMOOTH_PIXELS : (SMOOTH_PIXELS * spanX) / spanY));
  const height = Math.max(1, Math.round(spanY >= spanX ? SMOOTH_PIXELS : (SMOOTH_PIXELS * spanY) / spanX));
  const reach = size * SMOOTH_REACH;
  const near = size * 0.75;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const lat = box.north - ((y + 0.5) / height) * (box.north - box.south);
    for (let x = 0; x < width; x++) {
      const lng = box.west + ((x + 0.5) / width) * (box.east - box.west);
      let sum = 0;
      let weights = 0;
      let nearest = Infinity;
      for (const c of cells) {
        const dx = (c.lng - lng) * cosLat;
        const dy = c.lat - lat;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > reach) continue;
        nearest = Math.min(nearest, d);
        const w = c.count / Math.max(d * d, (size * size) / 100);
        sum += w * c.medianPerSqm;
        weights += w;
      }
      if (weights === 0) continue;
      const [r, g, b] = rgb(position(sum / weights, scale));
      const fade = nearest <= near ? 1 : Math.max(0, 1 - (nearest - near) / (reach - near));
      const i = (y * width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = Math.round(255 * fade);
    }
  }
  ctx.putImageData(image, 0, 0);
  return { url: canvas.toDataURL("image/png"), bounds: box, opacity: 0.4 };
}

/** More tags than this in view would be a wall of numbers: the map keeps its usual grouped counts then. */
const MAX_TAGS = 200;
export const PRICE_TAG_PREFIX = "price-tag:";

/**
 * The map's area grid for the current view. While browsing, its tags are how the map groups projects, prices on
 * or off, so switching prices only adds colour and a figure to the same tags in the same places. With prices on,
 * cells are also coloured (a grid or a smooth surface). The same filters as the map apply.
 */
export function usePriceLayer({
  prices,
  groups,
  mode,
  zoom,
  bounds,
  criteria,
  unit,
}: {
  /** The Price layer is switched on: colours, the key, and a price in each tag. */
  prices: boolean;
  /** The tags group the map's projects (browsing with no search), so the grid is needed with prices off too. */
  groups: boolean;
  mode: PriceMode;
  zoom: number;
  bounds: Bounds | null;
  criteria: ProjectCriteria;
  unit: AreaUnit;
}) {
  // Zoomed in to single project pins, each project shows its own price; area averages would only cover them.
  const zoomedIn = zoom >= PIN_ZOOM;
  const active = (prices || groups) && !zoomedIn;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const bbox = bounds && { south: r(bounds.south), north: r(bounds.north), west: r(bounds.west), east: r(bounds.east) };
  const q = useQuery({
    ...trpc.rera.priceGrid.queryOptions({ bbox: bbox ?? { south: 0, north: 0, west: 0, east: 0 }, zoom: Math.round(zoom), criteria }),
    enabled: active && !!bbox,
    // The old colours stay while the next view loads, instead of the layer blinking off on every pan.
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
  const grid = active ? q.data : undefined;
  // Colours, the smooth surface and the key only with prices on; the tags show either way.
  const scale = (prices && grid?.scale) || null;

  const areas: MapArea[] =
    grid && scale && mode === "grid"
      ? grid.cells.flatMap((c) =>
          c.medianPerSqm == null
            ? []
            : [
                {
                  id: `price:${c.south},${c.west}`,
                  rings: [
                    [
                      [c.south, c.west],
                      [c.south + grid.size, c.west],
                      [c.south + grid.size, c.west + grid.size],
                      [c.south, c.west + grid.size],
                    ] as [number, number][],
                  ],
                  color: hex(rgb(position(c.medianPerSqm, scale))),
                  // Light, so street and area names stay readable through it.
                  fill: 0.3,
                  stroke: false,
                },
              ],
        )
      : [];

  /**
   * One tag per cell, standing in for the map's grouped counts: the median price and how many projects, at the
   * middle of those projects. A cell with too few priced projects shows its count alone. Tapping one zooms in.
   */
  const inView = (c: PriceCell) =>
    !!bounds && c.lat >= bounds.south && c.lat <= bounds.north && c.lng >= bounds.west && c.lng <= bounds.east;
  const shown = grid ? grid.cells.filter(inView) : [];
  const cellBounds = new Map<string, Bounds>();
  const tags: MapMarker[] = grid
    ? shown.map((c) => {
        const id = `${PRICE_TAG_PREFIX}${c.south},${c.west}`;
        cellBounds.set(id, { south: c.south, west: c.west, north: c.south + grid.size, east: c.west + grid.size });
        const count = c.count.toLocaleString("en-IN");
        const projects = `${count} ${c.count === 1 ? "project" : "projects"}`;
        if (!prices) {
          return { id, lat: c.lat, lng: c.lng, color: "#111827", kind: "tag" as const, label: count, title: projects };
        }
        return {
          id,
          lat: c.lat,
          lng: c.lng,
          color: "#111827",
          kind: "tag" as const,
          // "₹–" where too few projects have a price to average, so the count never reads as a price.
          label: `${c.medianPerSqm != null ? compactRupees(perUnit(c.medianPerSqm, unit)) : "₹–"} · ${count}`,
          title:
            `${projects} · ${c.priced.toLocaleString("en-IN")} with a price` +
            (c.medianPerSqm != null
              ? ` · median ₹${perUnit(c.medianPerSqm, unit).toLocaleString("en-IN")}`
              : ` · too few prices to average`),
        };
      })
    : [];
  // The tags replace the grouped counts only once they have loaded and are few enough to read.
  const grouping = !!grid && tags.length <= MAX_TAGS;
  const overlay = grid && prices && mode === "smooth" ? smoothSurface(grid) : null;

  return {
    areas,
    /** The cells' tags, when they stand in for the map's grouped counts. */
    tags: grouping ? tags : [],
    grouping,
    /** The square of the cell a tag belongs to, to zoom into it. */
    cellBounds,
    overlay,
    /** The colour scale in the visitor's unit, for the key; null when the view has too few priced projects. */
    scale: scale && {
      low: perUnit(scale.low, unit),
      mid: perUnit(scale.mid, unit),
      high: perUnit(scale.high, unit),
      count: scale.count,
    },
    /** On, but hidden because the map is zoomed in to project pins. */
    zoomedIn: prices && zoomedIn,
    // Reported in the layers panel only for the Price layer; without it, a failed grid falls back to the
    // server's grouped counts.
    loading: prices && active && q.isFetching,
    failed: prices && active && q.isError,
    retry: () => void q.refetch(),
  };
}
