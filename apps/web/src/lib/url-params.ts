/**
 * Page state kept in the query string, so a refresh, Back or a shared link lands on the same view. Written with
 * `history.replaceState`, which Next.js syncs with its router: no new history entry per change and no server
 * round trip. Params this does not name are left alone (`q`, `next`, `ids`).
 */
export function replaceParams(update: Record<string, string | null | undefined>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(update)) {
    if (value == null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

/** The first value of a param that a server page received, which may be repeated. */
export const firstParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
