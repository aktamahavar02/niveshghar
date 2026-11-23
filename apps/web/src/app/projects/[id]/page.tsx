import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ProjectDetails from "@/components/properties/project-details";
import { clip, SHARE_IMAGE, titleCase } from "@/lib/site";
import { firstParam } from "@/lib/url-params";
import { serverTrpc } from "@/utils/trpc-server";

const validId = (id: string) => /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!validId(id)) return { title: "Project not found", robots: { index: false } };
  try {
    const b = await serverTrpc.rera.basic.query({ id: Number(id) });
    const name = titleCase(b.project.name);
    const district = titleCase(b.regNo.split("/")[2] ?? "Gujarat");
    const facts = [
      b.project.promoter && `By ${titleCase(b.project.promoter)}.`,
      `RERA ${b.regNo}.`,
      b.inventory && b.inventory.total > 0 && `${b.inventory.booked} of ${b.inventory.total} units booked.`,
      b.possession &&
        `RERA deadline ${new Date(b.possession.date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}${b.possession.extended ? " (extended)" : ""}.`,
    ].filter(Boolean);
    const title = `${name}, ${district}: RERA record`;
    const description = clip(`${name} in ${district}. ${facts.join(" ")} Check its Gujarat RERA filings before you book.`);
    return {
      title,
      description,
      alternates: { canonical: `/projects/${id}` },
      openGraph: { type: "website", title, description, url: `/projects/${id}`, images: [SHARE_IMAGE] },
    };
  } catch {
    // Unknown id or the API is down: a plain title, and the page itself shows what went wrong.
    return { title: "Project", alternates: { canonical: `/projects/${id}` } };
  }
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { id } = await params;
  if (!validId(id)) notFound();
  return <ProjectDetails id={Number(id)} tab={firstParam((await searchParams).tab)} />;
}
