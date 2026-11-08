import { db } from "@niveshghar/db";
import * as t from "@niveshghar/db/schema/places";
import { project } from "@niveshghar/db/schema/rera";
import { and, eq, isNotNull, sql, type SQL } from "drizzle-orm";

import { searchTokens } from "./store";
import type { PlaceSearchResult, PlaceSuggestion } from "./types";

const LIMIT = 6;
/** Lower than project search: place names are short, so one typo costs a bigger share of the word. */
const MIN_SIMILARITY = 0.4;
const MIN_FUZZY_LENGTH = 4;

const columns = {
  id: t.place.id,
  name: t.place.name,
  kind: t.place.kind,
  context: t.place.context,
  lat: t.place.lat,
  lng: t.place.lng,
  south: t.place.south,
  north: t.place.north,
  west: t.place.west,
  east: t.place.east,
};

type Row = { id: string; name: string; kind: string; context: string | null; lat: number; lng: number; south: number; north: number; west: number; east: number };

const toSuggestion = ({ south, north, west, east, ...r }: Row): PlaceSuggestion => ({
  ...r,
  bounds: { south, north, west, east },
});

/** Every spelling with two neighbouring letters swapped, the typo trigrams catch worst ("suart" for "surat"). */
function swaps(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length - 1; i++) {
    if (word[i] !== word[i + 1]) out.push(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  }
  return out;
}

/**
 * Suggestions for what has been typed so far. Literal matches and close spellings share one ranking, so a
 * misspelt city ("ahemdabad") beats a village that merely contains those letters ("Mahemdabad").
 * `closeMatch` says the best suggestion is a close spelling, not what was typed.
 */
export async function searchPlaces(query: string): Promise<PlaceSearchResult> {
  const tokens = searchTokens(query);
  const joined = tokens.join("");
  if ([...joined].length < 2) return { places: [], closeMatch: false };

  const phrase = tokens.join(" ");
  const name = sql`regexp_replace(lower(${t.place.name}), '[^[:alnum:]]+', ' ', 'g')`;
  const haystack = sql`${t.place.searchText}`;
  const every = (text: SQL) =>
    sql.join(
      tokens.map((w) => sql`${text} like ${`%${w}%`}`),
      sql` and `,
    );
  const literal = sql`((${every(haystack)}) or replace(${haystack}, ' ', '') like ${`%${joined}%`})`;

  // A word or two typed so far is still being typed, not misspelt.
  const fuzzy = [...joined].length >= MIN_FUZZY_LENGTH;
  const close = sql.join(
    tokens.map((w) => sql`word_similarity(${w}, ${haystack}) >= ${MIN_SIMILARITY}`),
    sql` and `,
  );
  const swapped = fuzzy ? tokens.flatMap(swaps) : [];
  const anySwap = (text: SQL, pattern: (w: string) => string) =>
    swapped.length ? sql.join(swapped.map((w) => sql`${text} like ${pattern(w)}`), sql` or `) : sql`false`;
  const swappedHit = anySwap(haystack, (w) => `%${w}%`);
  const swappedName = anySwap(sql`' ' || ${name}`, (w) => `% ${w}%`);

  const rows = await db
    .select({ ...columns, literal: sql<boolean>`${literal}` })
    .from(t.place)
    .where(fuzzy ? sql`(${literal} or (${close}) or (${swappedHit}))` : literal)
    .orderBy(
      sql`(
        (case when ${name} = ${phrase} then 1000 else 0 end)
        + (case when ${name} like ${`${phrase}%`} then 500 else 0 end)
        + (case when ${swappedName} then 400 else 0 end)
        + (case when ' ' || ${name} like ${`% ${phrase}%`} then 300 else 0 end)
        + (case when ${every(name)} then 100 else 0 end)
        + 200 * similarity(${name}, ${phrase})
        + ${t.place.weight}
      ) desc`,
      t.place.id,
    )
    .limit(LIMIT);

  return {
    places: rows.map(({ literal: _literal, ...r }) => toSuggestion(r)),
    closeMatch: rows.length > 0 && !rows[0]!.literal,
  };
}

/** Map points of every project, for ranking places by how many projects they hold. */
export async function projectPoints(): Promise<{ lat: number; lng: number }[]> {
  const rows = await db
    .select({ lat: project.lat, lng: project.lng })
    .from(project)
    .where(and(isNotNull(project.lat), isNotNull(project.lng), eq(project.badCoordinates, false)));
  return rows as { lat: number; lng: number }[];
}

/** Map points and addresses of every project, for placing localities OpenStreetMap does not list. */
export async function projectAddresses(): Promise<{ lat: number; lng: number; address: string }[]> {
  const rows = await db
    .select({ lat: project.lat, lng: project.lng, address: project.address })
    .from(project)
    .where(
      and(isNotNull(project.lat), isNotNull(project.lng), isNotNull(project.address), eq(project.badCoordinates, false)),
    );
  return rows as { lat: number; lng: number; address: string }[];
}

/** Replaces the whole table in one transaction, so search never sees it half filled. */
export async function replacePlaces(rows: (typeof t.place.$inferInsert)[]) {
  await db.transaction(async (tx) => {
    await tx.delete(t.place);
    for (let i = 0; i < rows.length; i += 500) await tx.insert(t.place).values(rows.slice(i, i + 500));
  });
}

const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;
const MAX_TRACKED = 10_000;
const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * Per address, because this runs on every pause in typing and needs no login. It counts per server instance,
 * so it stops one client hammering an instance rather than setting an exact limit across all of them.
 */
export function allowPlaceSearch(ip: string | null, now = Date.now()): boolean {
  const key = ip ?? "unknown";
  const hit = hits.get(key);
  if (!hit || hit.resetAt <= now) {
    if (hits.size >= MAX_TRACKED) hits.clear();
    hits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  hit.count++;
  return hit.count <= RATE_LIMIT;
}
