"use client";
import { usePathname, useRouter } from "next/navigation";
import type { Route } from "next";
import { useEffect, useRef } from "react";

/**
 * Whether this tab has moved between pages of the app since it loaded. `history.length` cannot tell: it also
 * counts pages of other sites visited before, so going back on it could leave the app.
 */
let movedInApp = false;

/** Mounted once, in Providers: notes the first change of page after the one the tab opened on. */
export function useTrackInAppNavigation() {
  const pathname = usePathname();
  const first = useRef(pathname);
  useEffect(() => {
    if (pathname !== first.current) movedInApp = true;
  }, [pathname]);
}

/** Back to the previous page of the app, or to `fallback` when the visitor arrived here directly. */
export function useBack(fallback: Route) {
  const router = useRouter();
  return () => (movedInApp ? router.back() : router.push(fallback));
}
