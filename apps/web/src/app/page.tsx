import { redirect } from "next/navigation";

import Landing from "@/components/landing/landing";

export const metadata = {
  title: "NiveshGhar · Check any Gujarat project on RERA before you pay",
  description:
    "Units booked, construction progress, the RERA deadline and the developer's record for 17,723 Gujarat projects, as filed with Gujarat RERA.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  // The search list lived here before the landing page, so old links and bookmarks carry `?q=`.
  if (typeof q === "string" && q.trim()) redirect(`/search?q=${encodeURIComponent(q.trim().slice(0, 100))}`);
  return <Landing />;
}
