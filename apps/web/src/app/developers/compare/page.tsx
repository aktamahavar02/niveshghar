import DeveloperCompare from "@/components/developers/developer-compare";
import { MAX_COMPARED_DEVELOPERS } from "@/components/developers/constants";

export const metadata = { title: "Compare builders", robots: { index: false, follow: true } };

/** Developer ids from the URL, so a comparison can be shared. Anything malformed is ignored. */
function parseIds(raw: string | string[] | undefined): number[] {
  if (typeof raw !== "string") return [];
  const ids = raw
    .split(",")
    .filter((s) => /^[1-9]\d{0,9}$/.test(s))
    .map(Number)
    .filter((n) => n <= 2147483647);
  return [...new Set(ids)].slice(0, MAX_COMPARED_DEVELOPERS);
}

export default async function CompareDevelopersPage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  const { ids } = await searchParams;
  return <DeveloperCompare ids={parseIds(ids)} />;
}
