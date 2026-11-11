import { env } from "@niveshghar/env/web";

export const SITE_NAME = "NiveshGhar";
export const SITE_DESCRIPTION =
  "Check any Gujarat RERA project before you pay the booking amount: units booked, construction progress, the RERA deadline and the builder's record, from Gujarat RERA filings.";

/**
 * The site's public address, for canonical links, the sitemap and share previews. The custom domain once
 * NEXT_PUBLIC_SITE_URL is set; until then Vercel's production address, or localhost in development.
 */
export const SITE_URL = (
  env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3001")
).replace(/\/$/, "");

/** Only the production deployment may be indexed: previews would compete with it in search results. */
export const INDEXABLE = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : true;

/** "SHILP RESIDENCY" → "Shilp Residency". GujRERA keeps many names in capitals, which read as shouting in a title. */
export const titleCase = (s: string) =>
  s === s.toUpperCase()
    ? s
        .toLowerCase()
        .replace(/(^|[\s(/-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase())
        // Company suffixes and initials stay in capitals: "LLP", not "Llp".
        .replace(/\b(Llp|Pvt|Ltd|Huf|Ii|Iii|Iv)\b/g, (w) => w.toUpperCase())
    : s;

/** Cuts a description to what search results show, at a word boundary. */
export const clip = (s: string, max = 158) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(" ", max - 1))}…`);

/** The site's share image, for pages that set their own share title (which replaces the site's image too). */
export const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "NiveshGhar: Gujarat RERA project checks" };
