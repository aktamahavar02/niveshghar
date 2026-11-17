"use client";
import { Button } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { TrainFrontIcon } from "lucide-react";
import { useState } from "react";

import type { MapLine, MapMarker } from "@/components/map/types";

/** Written by `pnpm fetch:transit` from OpenStreetMap. */
type TransitFile = {
  attribution: string;
  fetchedOn: string;
  lines: {
    id: string;
    name: string;
    kind: "metro" | "brts";
    status: "open" | "construction";
    color: string;
    paths: [number, number][][];
  }[];
  stations: { id: string; name: string; lat: number; lng: number; status: "open" | "construction" }[];
};

const STORAGE_KEY = "niveshghar:transit";
const STATION_COLOR = "#374151";
/** Stations are noise when the whole state is in view. */
const STATION_ZOOM = 12;

function readOn() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Metro lines, metro stations and BRTS corridors, off until the visitor turns them on. The file is fetched only
 * the first time, and the choice is remembered on this device.
 */
export function useTransit(zoom: number) {
  const [on, setOn] = useState(readOn);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["transit"],
    queryFn: async () => {
      const res = await fetch("/geo/transit.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as TransitFile;
    },
    enabled: on,
    staleTime: Infinity,
  });

  const toggle = () => {
    const next = !on;
    setOn(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Private windows can refuse storage; the layer still works for this visit.
    }
  };

  const shown = on && data ? data : null;
  // BRTS first, so metro lines draw on top where they share a road.
  const lines: MapLine[] = shown
    ? [...shown.lines]
        .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "brts" ? -1 : 1))
        .map((l) => ({ id: l.id, paths: l.paths, color: l.color, faint: l.status === "construction" }))
    : [];
  const stations: MapMarker[] =
    shown && zoom >= STATION_ZOOM
      ? shown.stations.map((s) => ({
          id: `station:${s.id}`,
          lat: s.lat,
          lng: s.lng,
          color: STATION_COLOR,
          kind: "station",
          title: s.status === "construction" ? `${s.name} (being built)` : s.name,
        }))
      : [];

  return { on, toggle, lines, stations, file: shown, loading: on && isFetching, failed: on && isError };
}

export function TransitToggle({
  transit,
  className,
}: {
  transit: ReturnType<typeof useTransit>;
  className?: string;
}) {
  const { on, toggle, file, loading, failed } = transit;
  const hasBrts = !!file?.lines.some((l) => l.kind === "brts");
  const building = !!file?.lines.some((l) => l.status === "construction");
  const metroColor = file?.lines.find((l) => l.kind === "metro" && l.status === "open")?.color;
  return (
    <div className={cn("flex flex-col items-end gap-1.5", className)}>
      <Button
        variant="outline"
        size="sm"
        aria-pressed={on}
        onClick={toggle}
        className={cn("bg-background shadow-md", on && "bg-muted")}
      >
        <TrainFrontIcon data-icon="inline-start" />
        {loading ? "Loading…" : "Metro & BRTS"}
      </Button>
      {on && failed && (
        <p role="alert" className="border bg-background px-2.5 py-1.5 text-xs shadow-md">
          Could not load the metro lines.
        </p>
      )}
      {file && (
        <div className="flex flex-col gap-1 border bg-background px-2.5 py-2 text-xs shadow-md">
          <Key color={metroColor ?? "#6d28d9"} label="Metro" />
          {building && <Key color={metroColor ?? "#6d28d9"} faint label="Metro being built" />}
          {hasBrts && <Key color="#0f766e" label="BRTS" />}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="mt-0.5 text-[10px] text-muted-foreground hover:underline"
          >
            © OpenStreetMap contributors
          </a>
        </div>
      )}
    </div>
  );
}

function Key({ color, label, faint }: { color: string; label: string; faint?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className={cn("inline-block w-4 rounded-full", faint ? "h-0.5 opacity-50" : "h-1")}
        style={{ background: color }}
      />
      {label}
    </span>
  );
}
