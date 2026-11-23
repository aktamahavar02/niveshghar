"use client";
import { Button } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";
import { ArrowUpIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Shown once the list is scrolled this many screens down. */
const SHOW_AFTER_SCREENS = 1.5;

/** The nearest ancestor that scrolls vertically: the list's own scroll box, or the page's <main>. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/**
 * A "back to top" button for long lists. Put it as the last child inside the scrolling box (or inside the tallest
 * block of a page that scrolls in <main>): it finds that box itself, stays pinned to its bottom-right corner, and
 * appears only after the reader has scrolled well down. Takes no layout space.
 *
 * `className` positions the button, e.g. `bottom-20` to sit above a sticky bar at the bottom.
 */
export function ScrollToTop({ className }: { className?: string }) {
  const anchor = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = scrollParent(anchor.current);
    box.current = el;
    if (!el) return;
    const update = () => setShown(el.scrollTop > el.clientHeight * SHOW_AFTER_SCREENS);
    update();
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, []);

  return (
    <div ref={anchor} className="pointer-events-none sticky bottom-0 z-30 h-0">
      {shown && (
        <Button
          variant="secondary"
          size="icon"
          aria-label="Scroll to top"
          className={cn("pointer-events-auto absolute right-4 bottom-4 rounded-full shadow-md max-md:size-11", className)}
          onClick={() => {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const el = box.current;
            if (!el) return;
            // This button goes away at the top; focus moves to the box first, so it is not lost with it.
            if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
            el.focus({ preventScroll: true });
            el.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          }}
        >
          <ArrowUpIcon />
        </Button>
      )}
    </div>
  );
}
