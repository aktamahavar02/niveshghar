"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@niveshghar/ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@niveshghar/ui/components/select";
import { ScrollArea } from "@niveshghar/ui/components/scroll-area";
import { Separator } from "@niveshghar/ui/components/separator";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { ArrowLeftIcon, ExternalLinkIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react";

import {
  colorFor,
  colorForKey,
  inr,
  inrCompact,
  pricePerSqft,
  type SortKey,
  SORT_OPTIONS,
  startingCost,
  TYPE_ORDER,
} from "./constants";
import type { Property } from "./types";

const LIST_LIMIT = 100;

function TypeDot({ color }: { color: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} />;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function range(a: number | null, b: number | null, fmt: (n: number | null) => string) {
  return a === b ? fmt(a) : `${fmt(a)} – ${fmt(b)}`;
}

function PropertyDetails({ p, onBack }: { p: Property; onBack: () => void }) {
  const color = colorFor(p.projectType);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="p-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back to results
        </Button>
      </div>
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{p.name}</CardTitle>
              <CardDescription>{p.promoter ?? "Promoter not listed"}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              <Badge variant="outline">
                <TypeDot color={color} />
                {p.projectType ?? "Unknown type"}
              </Badge>
              {p.promoterType && <Badge variant="secondary">{p.promoterType}</Badge>}
              <Badge variant="secondary">GujRERA</Badge>
            </CardContent>
          </Card>

          <Card className="bg-primary/5 ring-primary/30">
            <CardHeader>
              <CardDescription>Unit cost</CardDescription>
              <CardTitle className="text-2xl font-semibold text-primary">
                {p.costRange[0] === p.costRange[1]
                  ? inrCompact(p.costRange[0])
                  : `${inrCompact(p.costRange[0])} – ${inrCompact(p.costRange[1])}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {pricePerSqft(p) != null ? (
                <div className="flex items-center gap-2">
                  <Badge>₹{pricePerSqft(p)!.toLocaleString("en-IN")} / sq ft</Badge>
                  <span className="text-xs text-muted-foreground">estimate</span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Price per sq ft unavailable</span>
              )}
              <Separator />
              <dl className="grid grid-cols-2 gap-4">
                <Row label="Exact cost">{range(p.costRange[0], p.costRange[1], inr)}</Row>
                <Row label="Unit area (m²)">
                  {range(p.areaRange[0], p.areaRange[1], (n) => (n == null ? "—" : String(n)))}
                </Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="flex flex-col gap-4">
                <Row label="Address">
                  {p.address ?? "—"}
                  {p.pinCode ? ` – ${p.pinCode}` : ""}
                </Row>
                <Row label="Coordinates">
                  <span className="font-mono text-xs">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </span>
                </Row>
              </dl>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                <ExternalLinkIcon data-icon="inline-start" />
                Open in OpenStreetMap
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registration</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-4">
                <Row label="RERA number">
                  <span className="break-all font-mono text-xs">{p.regNo}</span>
                </Row>
                <Row label="Registration period">{p.period ?? "—"}</Row>
                {p.description && <Row label="Description">{p.description}</Row>}
              </dl>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">Source: Gujarat RERA public portal</p>
        </div>
      </ScrollArea>
    </div>
  );
}

type Props = {
  loading: boolean;
  error: string | null;
  query: string;
  onQueryChange: (q: string) => void;
  sort: SortKey;
  onSortChange: (s: SortKey) => void;
  results: Property[];
  total: number;
  flaggedCount: number;
  counts: Map<string, number>;
  hiddenTypes: Set<string>;
  onToggleType: (type: string) => void;
  selected: Property | null;
  onSelect: (p: Property | null) => void;
};

export default function PropertySidebar(props: Props) {
  const { loading, error, query, results, total, flaggedCount, counts, hiddenTypes, selected } = props;

  return (
    <aside className="flex h-full w-96 max-w-[45%] shrink-0 flex-col border-r bg-background">
      {selected ? (
        <PropertyDetails p={selected} onBack={() => props.onSelect(null)} />
      ) : (
        <>
          <div className="flex flex-col gap-3 p-3">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                onChange={(e) => props.onQueryChange(e.target.value)}
                placeholder="Search project, promoter, address, RERA no."
                aria-label="Search projects"
              />
              {query && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => props.onQueryChange("")}>
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <div className="flex flex-wrap gap-1.5">
              {TYPE_ORDER.filter((t) => counts.has(t)).map((t) => {
                const off = hiddenTypes.has(t);
                return (
                  <Button
                    key={t}
                    variant={off ? "ghost" : "outline"}
                    size="xs"
                    aria-pressed={!off}
                    onClick={() => props.onToggleType(t)}
                    className={off ? "text-muted-foreground line-through" : undefined}
                  >
                    <TypeDot color={colorForKey(t)} />
                    {t}
                    <span className="text-muted-foreground">{counts.get(t)}</span>
                  </Button>
                );
              })}
            </div>

            <Select
              value={props.sort}
              onValueChange={(v) => props.onSortChange(v as SortKey)}
              items={SORT_OPTIONS}
            >
              <SelectTrigger className="w-full" aria-label="Sort projects">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <p className="text-xs text-muted-foreground">
              {error
                ? `Failed to load data: ${error}`
                : loading
                  ? "Loading projects…"
                  : `${results.length} of ${total} projects`}
              {flaggedCount > 0 && ` · ${flaggedCount} not plotted (invalid coordinates)`}
            </p>
          </div>
          <Separator />
          <ScrollArea className="min-h-0 flex-1">
            {loading ? (
              <div className="flex flex-col gap-2 p-3">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : results.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No projects found</EmptyTitle>
                  <EmptyDescription>Try a different search or turn a property type back on.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col">
                {results.slice(0, LIST_LIMIT).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => props.onSelect(p)}
                      className="flex w-full flex-col gap-1 border-b px-3 py-2.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    >
                      <span className="flex items-center gap-2">
                        <TypeDot color={colorFor(p.projectType)} />
                        <span className="truncate text-sm font-medium">{p.name}</span>
                      </span>
                      <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPinIcon className="size-3 shrink-0" />
                        <span className="truncate">{p.address ?? "No address"}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="font-semibold text-primary">
                          {startingCost(p) == null
                            ? "Price n/a"
                            : p.costRange[0] === p.costRange[1]
                              ? inrCompact(p.costRange[0])
                              : `${inrCompact(startingCost(p))} – ${inrCompact(Math.max(...p.costRange.map((c) => c ?? 0)))}`}
                        </Badge>
                        {pricePerSqft(p) != null && (
                          <Badge variant="outline">₹{pricePerSqft(p)!.toLocaleString("en-IN")}/sq ft</Badge>
                        )}
                        <span className="truncate text-xs text-muted-foreground">{p.promoter ?? "—"}</span>
                      </span>
                    </button>
                  </li>
                ))}
                {results.length > LIST_LIMIT && (
                  <li className="p-3 text-center text-xs text-muted-foreground">
                    Showing first {LIST_LIMIT}. Search to narrow down.
                  </li>
                )}
              </ul>
            )}
          </ScrollArea>
        </>
      )}
    </aside>
  );
}
