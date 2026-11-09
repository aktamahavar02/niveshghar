import { notFound } from "next/navigation";

import DeveloperProfile from "@/components/developers/developer-profile";

export const metadata = { title: "Developer · NiveshGhar" };

export default async function DeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  return <DeveloperProfile id={Number(id)} />;
}
