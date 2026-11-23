import { DEVELOPER_SORTS, type DeveloperSort } from "@niveshghar/api/developer/types";

import { firstParam } from "@/lib/url-params";

import { MAX_COMPARED_DEVELOPERS } from "./constants";

export type DevelopersListState = { q: string; sort: DeveloperSort; picked: number[] };

/** The list's state from the page's query string; anything malformed falls back to the default. */
export function developersListState(params: { q?: string | string[]; sort?: string | string[]; pick?: string | string[] }): DevelopersListState {
  const sort = firstParam(params.sort);
  const picked = (firstParam(params.pick) ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  return {
    q: (firstParam(params.q) ?? "").slice(0, 100),
    sort: (DEVELOPER_SORTS as readonly string[]).includes(sort ?? "") ? (sort as DeveloperSort) : "projects",
    picked: [...new Set(picked)].slice(0, MAX_COMPARED_DEVELOPERS),
  };
}
