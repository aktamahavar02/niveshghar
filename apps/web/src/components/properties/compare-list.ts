"use client";
import { useSyncExternalStore } from "react";
import { z } from "zod";

import { MAX_COMPARED } from "./constants";

/**
 * The projects picked for comparison, remembered in this browser so the Compare tab opens them. The Compare
 * page's URL wins whenever it names projects, so a shared link replaces the list.
 */
const KEY = "niveshghar:compare";
const EMPTY: number[] = [];
const schema = z.array(z.number().int().positive()).max(MAX_COMPARED);

const listeners = new Set<() => void>();
let cache: { raw: string | null; ids: number[] } | null = null;
/** Used when the browser refuses storage (some private windows, a full quota), so the list still works this visit. */
let memory: string | null = null;

function load(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function read(): number[] {
  const raw = load();
  if (cache?.raw === raw) return cache.ids;
  let ids = EMPTY;
  try {
    const parsed = schema.safeParse(raw ? JSON.parse(raw) : []);
    if (parsed.success) ids = parsed.data;
  } catch {
    // A damaged entry reads as an empty list.
  }
  cache = { raw, ids };
  return ids;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab changing the list.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function setCompareList(ids: number[]) {
  const next = [...new Set(ids)].slice(0, MAX_COMPARED);
  if (JSON.stringify(next) === JSON.stringify(read())) return;
  memory = JSON.stringify(next);
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // Kept in `memory` instead.
  }
  for (const l of listeners) l();
}

/** The remembered list. Empty on the server and during hydration, then the stored one. */
export function useCompareList(): number[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
