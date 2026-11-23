import DevelopersList from "@/components/developers/developers-list";
import { developersListState } from "@/components/developers/list-state";

export const metadata = { title: "Gujarat builders and their RERA record", alternates: { canonical: "/developers" } };

export default async function DevelopersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; sort?: string | string[]; pick?: string | string[] }>;
}) {
  return <DevelopersList initial={developersListState(await searchParams)} />;
}
