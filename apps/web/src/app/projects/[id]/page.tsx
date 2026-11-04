import { notFound } from "next/navigation";

import ProjectDetails from "@/components/properties/project-details";

export const metadata = { title: "Project · niveshghar" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  return <ProjectDetails id={Number(id)} />;
}
