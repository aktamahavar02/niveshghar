import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";
import { serverTrpc } from "@/utils/trpc-server";

/** Rebuilt at most once a day. About 26,000 addresses, well under the 50,000 a sitemap may hold. */
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/search`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/map`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/developers`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/calculator`, changeFrequency: "monthly", priority: 0.6 },
  ];
  try {
    const { projects, developers } = await serverTrpc.seo.sitemap.query();
    return [
      ...pages,
      ...projects.map((p) => ({
        url: `${SITE_URL}/projects/${p.id}`,
        lastModified: p.updated,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...developers.map((d) => ({
        url: `${SITE_URL}/developers/${d.id}`,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ];
  } catch {
    // The API being down must not fail the build or the request: list the fixed pages and try again next time.
    return pages;
  }
}
