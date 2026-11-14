"use client";
import { cn } from "@niveshghar/ui/lib/utils";
import { useState } from "react";

/**
 * A GujRERA photo, hidden until it has fully loaded and then faded in. Many are phone photos stored sideways with
 * an EXIF "rotate" flag and several MB in size: while one downloads, the browser paints the rows it has so far, in
 * the stored sideways order, so a half-loaded photo shows as a strip down one side. The container's background
 * shows meanwhile. Give each photo `key={src}` so a new photo starts hidden again.
 */
export function Photo({ className, onLoad, ...props }: React.ComponentProps<"img">) {
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      {...props}
      // A photo already in the cache can finish before React attaches onLoad, so check once it mounts too.
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) setLoaded(true);
      }}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      className={cn("transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0", className)}
    />
  );
}
