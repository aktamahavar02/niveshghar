"use client";
import { useEffect, useState } from "react";

import { type SortKey, sortProperties, typeKey } from "./constants";
import PropertyMap from "./property-map";
import PropertySidebar from "./property-sidebar";
import type { Property, PropertyDataset } from "./types";

export default function PropertyExplorer() {
  const [data, setData] = useState<PropertyDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Property | null>(null);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/data/ahmedabad-projects.json")
      .then((r) => (r.ok ? (r.json() as Promise<PropertyDataset>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  const all = data?.projects ?? [];
  const mappable = all.filter((p) => !p.badCoordinates);

  const counts = new Map<string, number>();
  for (const p of mappable) counts.set(typeKey(p), (counts.get(typeKey(p)) ?? 0) + 1);

  const q = query.trim().toLowerCase();
  const filtered = mappable.filter(
    (p) =>
      !hiddenTypes.has(typeKey(p)) &&
      (!q || [p.name, p.promoter, p.address, p.regNo].some((f) => f?.toLowerCase().includes(q))),
  );

  const results = sortProperties(filtered, sort);

  const toggleType = (t: string) =>
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (!next.delete(t)) next.add(t);
      return next;
    });

  return (
    <div className="flex h-full w-full">
      <PropertySidebar
        loading={!data && !error}
        error={error}
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        results={results}
        total={mappable.length}
        flaggedCount={all.length - mappable.length}
        counts={counts}
        hiddenTypes={hiddenTypes}
        onToggleType={toggleType}
        selected={selected}
        onSelect={setSelected}
      />
      <div className="relative min-w-0 flex-1">
        <PropertyMap properties={results} selected={selected} onSelect={setSelected} />
      </div>
    </div>
  );
}
