import { getImageProps } from "next/image";

import heroDay from "@/assets/hero/day.webp";
import heroNight from "@/assets/hero/night.webp";

/**
 * The landing hero: the same kind of house by day in the light theme and lit up at dusk in the dark one. Both are
 * free under the Unsplash License: the day photo by Florian Schmidinger (unsplash.com/photos/b_79nOqf95I), the dusk
 * one by Ciudad Maderas (unsplash.com/photos/MXbM1NrRqtI).
 *
 * The page renders both, lazy, and CSS hides one, so only the visible photo is fetched. To start that fetch early,
 * the theme script in the root layout preloads the active theme's photo (see `heroPreloadScript`). The preload's
 * URLs come from `getImageProps`, the same as the `<img>`'s, so the browser reuses that download. With
 * `images.unoptimized` (next.config.ts) that is the file's own URL and no srcset.
 */
export const HERO_SIZES = "100vw";
export { heroDay, heroNight };

/** The attributes a preload needs to fetch exactly what the `<img>` will: a srcset when there is one, else the URL. */
function preloadAttrs(src: typeof heroDay) {
  const { props } = getImageProps({ src, alt: "", fill: true, sizes: HERO_SIZES });
  return props.srcSet ? { imagesrcset: props.srcSet, imagesizes: HERO_SIZES } : { href: props.src };
}

/**
 * Appended to the theme script, where `d` is true for the dark theme: on the landing page only, a high-priority
 * preload of that theme's photo, so the other is never downloaded.
 */
export const heroPreloadScript = () =>
  `if(location.pathname==="/"){var l=document.createElement("link"),a=d?${JSON.stringify(preloadAttrs(heroNight))}:${JSON.stringify(preloadAttrs(heroDay))};l.rel="preload";l.as="image";l.setAttribute("fetchpriority","high");for(var k in a)l.setAttribute(k,a[k]);document.head.appendChild(l)}`;
