"use client";
import type { PlaceSuggestion } from "@niveshghar/api/rera/types";
import { Button } from "@niveshghar/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@niveshghar/ui/components/input-group";
import { cn } from "@niveshghar/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2Icon, LocateFixedIcon, MapPinIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { queryClient, trpc } from "@/utils/trpc";

import { useDebounced } from "./use-debounced";
import { useMyLocation } from "./use-my-location";

export type Place = PlaceSuggestion;

const DEBOUNCE_MS = 200;
const MIN_LENGTH = 2;
const MAX_LENGTH = 80;
/** Place names barely change, so a repeated search need not ask the server again. */
const STALE_MS = 60 * 60_000;
const LIST_ID = "place-suggestions";

/** Moves the map to a place. It does not filter projects: the map loads whatever is in view once it lands. */
export default function PlaceSearch({ onPick, onClear }: { onPick: (place: Place) => void; onClear: () => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = text.trim();
  const term = useDebounced(query, DEBOUNCE_MS);

  const suggestions = useQuery({
    ...trpc.rera.places.queryOptions({ query: term }),
    enabled: open && term.length >= MIN_LENGTH,
    staleTime: STALE_MS,
    retry: false,
    placeholderData: keepPreviousData, // the list stays put while the next letter's matches load
  });
  const places = query.length >= MIN_LENGTH ? (suggestions.data?.places ?? []) : [];
  // The list on screen belongs to exactly what is in the box.
  const current = term === query && !suggestions.isPlaceholderData && !suggestions.isFetching;
  const showList = open && places.length > 0;
  const activeIndex = Math.min(active, places.length - 1);

  const pick = (place: Place) => {
    setText(place.name);
    setOpen(false);
    onPick(place);
  };

  const clear = () => {
    setText("");
    setOpen(false);
    onClear();
  };

  const { locating, locate } = useMyLocation(pick);

  // Enter straight after typing must not wait for the pause, or pick from an older list.
  const submit = async () => {
    if (query.length < MIN_LENGTH) return;
    if (showList && current) {
      pick(places[activeIndex]!);
      return;
    }
    try {
      const result = await queryClient.fetchQuery({
        ...trpc.rera.places.queryOptions({ query }),
        staleTime: STALE_MS,
      });
      if (result.places[0]) pick(result.places[0]);
      else setOpen(true);
    } catch {
      setOpen(true);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
    if (!showList || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    setActive((activeIndex + step + places.length) % places.length);
  };

  return (
    <div className="absolute top-3 left-12 z-[1000] flex w-[calc(18rem+2.25rem)] max-w-[calc(100%-3.75rem)] items-start gap-1 max-md:hidden">
      <div className="min-w-0 flex-1 shadow-md">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <InputGroup className="bg-background dark:bg-background">
            <InputGroupAddon>
              {suggestions.isFetching ? <Loader2Icon className="animate-spin" /> : <MapPinIcon />}
            </InputGroupAddon>
            <InputGroupInput
              value={text}
              maxLength={MAX_LENGTH}
              onChange={(e) => {
                setText(e.target.value);
                setOpen(true);
                setActive(0);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setOpen(false)}
              onKeyDown={onKeyDown}
              placeholder="Go to a place, e.g. Bopal…"
              spellCheck={false}
              aria-label="Go to a place in Gujarat"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showList}
              aria-controls={LIST_ID}
              aria-activedescendant={showList ? `${LIST_ID}-${activeIndex}` : undefined}
              autoComplete="off"
            />
            {text && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Clear place" onClick={clear}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </form>

        {open && query.length >= MIN_LENGTH && (
          // Clicking the list must not blur the box, or it would close before the click lands.
          <div className="border border-t-0 bg-background text-sm max-md:max-h-[50vh] max-md:overflow-y-auto" onMouseDown={(e) => e.preventDefault()}>
            {showList && suggestions.data?.closeMatch && (
              <p className="px-2 pt-2 text-xs text-muted-foreground">Closest spellings</p>
            )}
            <ul id={LIST_ID} role="listbox" aria-label="Places" className={cn("flex flex-col", !showList && "hidden")}>
              {places.map((place, i) => (
                <li
                  key={place.id}
                  id={`${LIST_ID}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  onClick={() => pick(place)}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex cursor-pointer flex-col gap-0.5 p-2 text-left max-md:py-3", i === activeIndex && "bg-muted")}
                >
                  <span className="text-xs font-medium">{place.name}</span>
                  <span className="text-[11px] text-muted-foreground capitalize">
                    {[place.kind, place.context].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
            {suggestions.isError ? (
              <p role="status" className="p-2 text-xs text-destructive">
                Could not search places. Try again in a moment.
              </p>
            ) : (
              current &&
              places.length === 0 && (
                <p role="status" className="p-2 text-xs text-muted-foreground">
                  No place found in Gujarat.
                </p>
              )
            )}
          </div>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        className="bg-background shadow-md hover:bg-muted dark:bg-background dark:hover:bg-muted"
        aria-label="Show projects near my location"
        title="Show projects near my location"
        disabled={locating}
        onClick={locate}
      >
        {locating ? <Loader2Icon className="animate-spin" /> : <LocateFixedIcon />}
      </Button>
    </div>
  );
}
