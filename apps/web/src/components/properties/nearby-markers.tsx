import { NEARBY_CATEGORIES, NEARBY_GROUPS, type NearbyData } from "@niveshghar/api/rera/nearby";
import { cn } from "@niveshghar/ui/lib/utils";

import type { MapMarker } from "@/components/map/types";

/** With a no-break space, so "500 m" never splits across lines. */
export const distance = (m: number) => (m < 1000 ? `${m}\u00a0m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)}\u00a0km`);

type GroupKey = (typeof NEARBY_GROUPS)[number]["key"];

/** One colour per group, so a buyer reads "blue is transport, red is a warning" at a glance. */
export const GROUP_COLORS: Record<GroupKey, string> = {
  commute: "#2563eb",
  education: "#ca8a04",
  health: "#db2777",
  daily: "#ea580c",
  lifestyle: "#16a34a",
  caution: "#dc2626",
};

/** What buyers in Gujarat look for around a home, plus every warning. Far-off ones (airport, cinema) stay off the map. */
const ON_MAP = new Set([
  "metro",
  "rail",
  "brts",
  "school",
  "hospital",
  "temple",
  "derasar",
  "supermarket",
  "mall",
  "park",
  "industrial",
  "waste",
  "track",
  "power",
]);

/** The nearest place of each mapped kind, as markers. Copies saved before map points were kept have none. */
export function nearbyMarkers(data: NearbyData | null | undefined, projectId: number | string): MapMarker[] {
  if (!data) return [];
  return NEARBY_CATEGORIES.flatMap((c) => {
    const p = data[c.key]?.nearest[0];
    if (!ON_MAP.has(c.key) || !p || p.lat == null || p.lng == null) return [];
    return [
      {
        id: `nearby:${projectId}:${c.key}`,
        lat: p.lat,
        lng: p.lng,
        color: GROUP_COLORS[c.group],
        kind: "poi" as const,
        title: `${c.label}: ${p.name ?? "unnamed"}, ${distance(p.m)}`,
      },
    ];
  });
}

/** The colour key for nearby markers; only the groups that have a marker are listed. */
export function NearbyKey({ markers, className }: { markers: MapMarker[]; className?: string }) {
  const colors = new Set(markers.map((m) => m.color));
  const groups = NEARBY_GROUPS.filter((g) => colors.has(GROUP_COLORS[g.key]));
  if (!groups.length) return null;
  return (
    <ul className={cn("flex flex-col gap-1 border bg-background px-2.5 py-2 text-xs shadow-md", className)}>
      {groups.map((g) => (
        <li key={g.key} className="flex items-center gap-2">
          <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: GROUP_COLORS[g.key] }} />
          {g.label}
        </li>
      ))}
    </ul>
  );
}
