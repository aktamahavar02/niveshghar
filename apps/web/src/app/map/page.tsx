import PropertyExplorerLoader from "@/components/properties/property-map-loader";
import SearchLanding from "@/components/properties/search-landing";

export const metadata = { title: "Map · niveshghar" };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; view?: string | string[] }> }) {
  const { q, view } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  if (!query && view !== "all") return <SearchLanding />;
  return (
    <div className="relative h-full min-h-0">
      <PropertyExplorerLoader q={query} />
    </div>
  );
}
