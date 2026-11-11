import HomeListLoader from "@/components/properties/home-list-loader";

export const metadata = { title: "Find a property · niveshghar" };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return <HomeListLoader q={typeof q === "string" ? q.trim().slice(0, 100) : ""} />;
}
