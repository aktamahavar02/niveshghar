"use client";
import { cn } from "@niveshghar/ui/lib/utils";
import { useEffect, useRef, useState } from "react";

/**
 * A box that scrolls sideways, for comparison tables on phones. A fade on the right edge says there is more to
 * swipe to, and goes once the end is reached. Columns snap to the left edge, just past the sticky label column:
 * mark each column's header cell with `snap-start` and pass that column's width as `pad`.
 */
export function ScrollX({ pad, className, children }: { pad: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    check();
    // The table grows as its cells load, so the box can start or stop overflowing after the first check.
    const sized = new ResizeObserver(check);
    sized.observe(el);
    if (el.firstElementChild) sized.observe(el.firstElementChild);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      sized.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);

  return (
    <div className={cn("relative border", className)}>
      <div
        ref={ref}
        style={{ scrollPaddingLeft: pad }}
        className="overflow-x-auto overscroll-x-contain max-md:snap-x max-md:snap-mandatory"
      >
        {children}
      </div>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-linear-to-l from-background transition-opacity duration-200",
          more ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
