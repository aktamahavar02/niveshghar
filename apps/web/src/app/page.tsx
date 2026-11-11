import type { Metadata } from "next";
import { redirect } from "next/navigation";

import Landing from "@/components/landing/landing";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "NiveshGhar: check any Gujarat RERA project before you pay" },
  description:
    "Units booked, construction progress, the RERA deadline and the builder's record for 17,723 Gujarat RERA projects, from what the builder filed with Gujarat RERA.",
  alternates: { canonical: "/" },
};

/** Tells search engines the site's name and that it has a search box, so Google can show one under the result. */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      inLanguage: "en-IN",
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    { "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/`, areaServed: "Gujarat, India" },
  ],
};

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  // The search list lived here before the landing page, so old links and bookmarks carry `?q=`.
  if (typeof q === "string" && q.trim()) redirect(`/search?q=${encodeURIComponent(q.trim().slice(0, 100))}`);
  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped so no text in the data can close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />
      <Landing />
    </>
  );
}
