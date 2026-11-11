import PropertyExplorerLoader from "@/components/properties/property-map-loader";

export const metadata = { title: "Map of Gujarat RERA projects", alternates: { canonical: "/map" } };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  return (
    <div className="relative h-full min-h-0">
      <PropertyExplorerLoader q={query} />
    </div>
  );
}
