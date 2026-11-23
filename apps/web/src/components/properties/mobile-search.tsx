"use client";
import { Button } from "@niveshghar/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@niveshghar/ui/components/input-group";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, ClockIcon, Loader2Icon, LocateFixedIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { z } from "zod";

import { LoadError } from "@/components/load-error";
import { trpc } from "@/utils/trpc";

import { AREA_SHORTCUTS, colorFor, inrCompact } from "./constants";
import { EMPTY_FILTERS, toCriteria } from "./filters";
import type { Place } from "./place-search";
import TypeDot from "./type-dot";
import type { Property } from "./types";
import { useDebounced } from "./use-debounced";
import { useMyLocation } from "./use-my-location";

const MIN_LENGTH = 2;
const MAX_LENGTH = 100;
const MAX_PLACE_LENGTH = 80;
const DEBOUNCE_MS = 250;
const MAX_PROJECTS = 6;
const MAX_RECENT = 5;
const STALE_MS = 60_000;
const RECENT_KEY = "niveshghar:recent-searches";

const recentEntry = z.union([
  z.object({ type: z.literal("query"), text: z.string() }),
  z.object({
    type: z.literal("place"),
    place: z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      context: z.string().nullable(),
      lat: z.number(),
      lng: z.number(),
      bounds: z.object({ south: z.number(), north: z.number(), west: z.number(), east: z.number() }),
    }),
  }),
]);
type RecentEntry = z.infer<typeof recentEntry>;

const labelOf = (entry: RecentEntry) => (entry.type === "query" ? entry.text : entry.place.name);

function readRecent(): RecentEntry[] {
  try {
    const parsed = z.array(recentEntry).safeParse(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function remember(entry: RecentEntry) {
  const others = readRecent().filter((e) => labelOf(e).toLowerCase() !== labelOf(entry).toLowerCase());
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([entry, ...others].slice(0, MAX_RECENT)));
  } catch {
    // Storage blocked or full: search still works, it just will not be remembered.
  }
}

function Row({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted"
      >
        {children}
      </button>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="px-4 pt-4 pb-1 text-xs font-medium text-muted-foreground">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

type Actions = {
  onPlace: (place: Place) => void;
  onProject: (project: Property) => void;
  onSubmit: (text: string) => void;
};

function SearchSheet({ initial, onClose, onPlace, onProject, onSubmit }: Actions & { initial: string; onClose: () => void }) {
  const [text, setText] = useState(initial);
  const [recent] = useState(readRecent);
  const query = text.trim();
  const term = useDebounced(query, DEBOUNCE_MS);
  const typing = query.length >= MIN_LENGTH;
  const enabled = term.length >= MIN_LENGTH;

  const places = useQuery({
    ...trpc.rera.places.queryOptions({ query: term.slice(0, MAX_PLACE_LENGTH) }),
    enabled,
    retry: false,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
  const projects = useQuery({
    ...trpc.rera.list.queryOptions({ query: term, criteria: toCriteria(EMPTY_FILTERS, "sqm"), sort: "relevance" }),
    enabled,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });

  const placeList = places.data?.places ?? [];
  const projectList = (projects.data?.items ?? []).slice(0, MAX_PROJECTS);
  // Both lists count: "no match" must wait for places too, and results kept from the last term are not an answer.
  const loading =
    typing &&
    (term !== query ||
      projects.isPending ||
      projects.isPlaceholderData ||
      (places.isPending && places.fetchStatus !== "idle") ||
      places.isPlaceholderData);

  const pickPlace = (place: Place) => {
    remember({ type: "place", place });
    onClose();
    onPlace(place);
  };
  const submit = (value: string) => {
    if (value.length < MIN_LENGTH) return;
    remember({ type: "query", text: value });
    onClose();
    onSubmit(value);
  };
  const { locating, locate } = useMyLocation((place) => {
    onClose();
    onPlace(place);
  });

  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // Keep Tab inside the sheet: the page behind it is covered, so focus there would be invisible.
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      ref={sheetRef}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      className="fixed inset-0 z-[1200] flex flex-col bg-background md:hidden"
    >
      <form
        role="search"
        className="flex shrink-0 items-center gap-1 border-b p-2 pt-[calc(0.5rem+env(safe-area-inset-top))]"
        onSubmit={(e) => {
          e.preventDefault();
          submit(query);
        }}
      >
        <Button type="button" variant="ghost" size="icon" aria-label="Close search" onClick={onClose}>
          <ArrowLeftIcon />
        </Button>
        <InputGroup className="min-w-0 flex-1">
          <InputGroupInput
            autoFocus
            value={text}
            maxLength={MAX_LENGTH}
            onChange={(e) => setText(e.target.value)}
            placeholder="Area, project, promoter or RERA no.…"
            spellCheck={false}
            aria-label="Search areas and projects"
            autoComplete="off"
            enterKeyHint="search"
          />
          {text && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => setText("")}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {!typing ? (
          <>
            <ul className="pt-1">
              <Row onClick={locate}>
                {locating ? (
                  <Loader2Icon className="size-4 shrink-0 animate-spin" aria-hidden />
                ) : (
                  <LocateFixedIcon className="size-4 shrink-0 text-primary" aria-hidden />
                )}
                <span className="text-sm font-medium">Near me</span>
              </Row>
            </ul>
            {recent.length > 0 && (
              <Section title="Recent">
                {recent.map((entry) => (
                  <Row
                    key={labelOf(entry)}
                    onClick={() => (entry.type === "place" ? pickPlace(entry.place) : submit(entry.text))}
                  >
                    <ClockIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate text-sm">{labelOf(entry)}</span>
                  </Row>
                ))}
              </Section>
            )}
            <section>
              <h2 className="px-4 pt-4 pb-2 text-xs font-medium text-muted-foreground">Popular areas</h2>
              <div className="flex flex-wrap gap-1.5 px-4">
                {AREA_SHORTCUTS.map((area) => (
                  <Button key={area} variant="outline" size="sm" onClick={() => setText(area)}>
                    {area}
                  </Button>
                ))}
              </div>
            </section>
          </>
        ) : (
          <>
            <ul className="pt-1">
              <Row onClick={() => submit(query)}>
                <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate text-sm">
                  Search for <span className="font-medium">&ldquo;{query}&rdquo;</span>
                </span>
              </Row>
            </ul>
            {placeList.length > 0 && (
              <Section title="Places">
                {placeList.map((place) => (
                  <Row key={place.id} onClick={() => pickPlace(place)}>
                    <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm">{place.name}</span>
                      <span className="truncate text-xs text-muted-foreground capitalize">
                        {[place.kind, place.context].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Row>
                ))}
              </Section>
            )}
            {projectList.length > 0 && (
              <Section title="Projects">
                {projectList.map((project) => (
                  <Row
                    key={project.id}
                    onClick={() => {
                      remember({ type: "query", text: project.name });
                      onClose();
                      onProject(project);
                    }}
                  >
                    <TypeDot color={colorFor(project.projectType)} />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm">{project.name}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {[project.costRange[0] != null ? inrCompact(project.costRange[0]) : null, project.address]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Row>
                ))}
              </Section>
            )}
            {loading && projectList.length === 0 && (
              <div className="flex flex-col gap-2 p-4" aria-hidden>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}
            {projects.isError || (places.isError && projectList.length === 0) ? (
              // A failed lookup is not "no match": say so, and let the visitor try again.
              <LoadError
                className="p-4"
                message={projects.isError ? "Could not search projects." : "Could not search areas."}
                retrying={projects.isFetching || places.isFetching}
                onRetry={() => {
                  if (projects.isError) void projects.refetch();
                  if (places.isError) void places.refetch();
                }}
              />
            ) : (
              !loading &&
              placeList.length === 0 &&
              projectList.length === 0 && (
                <p role="status" className="p-4 text-sm text-muted-foreground">
                  No areas or projects match. Try fewer words or a locality name.
                </p>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The phone's search: a bar within thumb reach that opens a full-screen page, so the keyboard hides no results. */
export default function MobileSearch({
  value,
  initial,
  onClear,
  className,
  ...actions
}: Actions & {
  /** What the bar shows now: the place or search in use. */
  value: string;
  /** What the search page starts with. */
  initial: string;
  onClear?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    // Back to the bar, unless picking a result moved to another page.
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
    });
  };
  return (
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-10 w-full items-center gap-2 border border-input bg-background pl-2.5 text-left text-sm outline-none focus-visible:border-ring dark:bg-input/30",
          value && onClear ? "pr-10" : "pr-2.5",
        )}
      >
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className={cn("truncate", !value && "text-muted-foreground")}>{value || "Search area or project"}</span>
      </button>
      {value && onClear && (
        <Button
          variant="ghost"
          size="icon-xs"
          className="absolute top-0 right-0 size-10 max-md:size-10"
          aria-label="Clear search"
          onClick={onClear}
        >
          <XIcon />
        </Button>
      )}
      {open && createPortal(<SearchSheet initial={initial} onClose={close} {...actions} />, document.body)}
    </div>
  );
}
