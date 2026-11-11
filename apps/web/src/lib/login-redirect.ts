import type { Route } from "next";

/** The login page, set to come back to `next` once signed in. */
export const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}` as Route;

/**
 * Where to go after signing in. Only same-site paths are followed, so a crafted link cannot send a
 * freshly signed-in user to another site.
 */
export function afterLogin(): Route {
  const next = new URLSearchParams(window.location.search).get("next");
  return (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/search") as Route;
}
