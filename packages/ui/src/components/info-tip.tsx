"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@niveshghar/ui/lib/utils";
import { CircleHelpIcon } from "lucide-react";

/**
 * A small "?" that explains a term. A tooltip only opens on hover or keyboard focus, which phones do not have, so
 * this is a popover: it opens on hover with a mouse and on tap with a finger, and closes on Escape or tapping away.
 */
function InfoTip({
  label,
  children,
  side = "top",
  className,
}: {
  /** What it explains, for the button's accessible name: "About {label}". */
  label: string;
  children: React.ReactNode;
  side?: PopoverPrimitive.Positioner.Props["side"];
  className?: string;
}) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        openOnHover
        delay={150}
        aria-label={`About ${label}`}
        className={cn(
          "inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground",
          // A bigger hit area on touch screens without changing the layout.
          "relative after:absolute after:-inset-3 md:after:-inset-1",
          className,
        )}
      >
        <CircleHelpIcon aria-hidden className="size-3.5" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner side={side} sideOffset={6} collisionPadding={12} className="isolate z-50">
          <PopoverPrimitive.Popup
            data-slot="info-tip"
            className="z-50 max-w-72 origin-(--transform-origin) bg-foreground px-3 py-2 text-xs leading-relaxed text-background outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            {children}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { InfoTip };
