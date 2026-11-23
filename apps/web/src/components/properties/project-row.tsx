"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { MapPinIcon, MapPinOffIcon } from "lucide-react";
import Link from "next/link";

import {
  AREA_UNIT_INFO,
  colorFor,
  hasLocation,
  inrCompact,
  pricePerArea,
  soldPercent,
  startingCost,
} from "./constants";
import SaveButton from "./save-button";
import TypeDot from "./type-dot";
import type { Inventory, Property } from "./types";
import { useAreaUnit } from "./use-area-unit";

/** One project in a list. Without `onSelect`, a click opens the project's page. */
export default function ProjectRow({
  p,
  inventory,
  current = false,
  onSelect,
}: {
  p: Property;
  inventory: Inventory | undefined;
  current?: boolean;
  onSelect?: (p: Property) => void;
}) {
  const unit = useAreaUnit();
  return (
    // "Show more" can grow a list to thousands of rows: rows off screen skip layout and paint until scrolled to,
    // yet stay in find-in-page and the tab order. `auto` keeps each row's real height once it has been drawn.
    <li className="relative [content-visibility:auto] [contain-intrinsic-size:auto_96px]">
      <SaveButton projectId={p.id} className="absolute top-1.5 right-1.5 z-10 max-md:size-10" />
      <Link
        href={`/projects/${p.id}`}
        aria-current={current ? "true" : undefined}
        // With `onSelect` it opens the preview. A link still, so a new tab goes straight to the full page.
        onClick={(e) => {
          if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          onSelect(p);
        }}
        className="flex w-full flex-col gap-1 border-b py-2.5 pr-10 pl-3 max-md:pr-12 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none aria-[current]:bg-muted"
      >
        <span className="flex items-center gap-2">
          <TypeDot color={colorFor(p.projectType)} />
          <span className="truncate text-sm font-medium">{p.name}</span>
        </span>
        <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          {hasLocation(p) ? (
            <MapPinIcon className="size-3 shrink-0" />
          ) : (
            <MapPinOffIcon className="size-3 shrink-0" aria-hidden />
          )}
          <span className="truncate">{p.address ?? "No address"}</span>
          {!hasLocation(p) && <span className="shrink-0">· not on map</span>}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="font-semibold text-primary">
            {startingCost(p) == null
              ? "Price n/a"
              : p.costRange[0] === p.costRange[1]
                ? inrCompact(p.costRange[0])
                : `${inrCompact(startingCost(p))} – ${inrCompact(Math.max(...p.costRange.map((c) => c ?? 0)))}`}
          </Badge>
          {soldPercent(inventory) != null && (
            <Badge variant="outline">{soldPercent(inventory)}% sold</Badge>
          )}
          {pricePerArea(p, unit) != null && (
            <Badge variant="outline">
              ₹{pricePerArea(p, unit)!.toLocaleString("en-IN")}/{AREA_UNIT_INFO[unit].short}
            </Badge>
          )}
          {/* Past the RERA deadline unfinished, or far behind on construction. */}
          {!!p.problems && (
            <Badge variant="destructive">{p.problems === 1 ? "1 problem" : `${p.problems} problems`}</Badge>
          )}
          <span className="truncate text-xs text-muted-foreground max-md:basis-full">{p.promoter ?? "—"}</span>
        </span>
      </Link>
    </li>
  );
}
