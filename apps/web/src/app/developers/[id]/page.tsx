import type { Metadata } from "next";
import { notFound } from "next/navigation";

import DeveloperProfile from "@/components/developers/developer-profile";
import { clip, SHARE_IMAGE, titleCase } from "@/lib/site";
import { serverTrpc } from "@/utils/trpc-server";

const validId = (id: string) => /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!validId(id)) return { title: "Builder not found", robots: { index: false } };
  try {
    const d = await serverTrpc.developer.get.query({ id: Number(id) });
    const name = titleCase(d.name);
    const where = d.district ? ` in ${titleCase(d.district)}` : "";
    const n = d.projects.length;
    const title = `${name}: builder record on Gujarat RERA`;
    const description = clip(
      `${name}${where}: ${n} ${n === 1 ? "project" : "projects"} on Gujarat RERA, with bookings, deadlines and how many were extended. From RERA filings.`,
    );
    return {
      title,
      description,
      alternates: { canonical: `/developers/${id}` },
      openGraph: { type: "profile", title, description, url: `/developers/${id}`, images: [SHARE_IMAGE] },
    };
  } catch {
    return { title: "Builder", alternates: { canonical: `/developers/${id}` } };
  }
}

export default async function DeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validId(id)) notFound();
  return <DeveloperProfile id={Number(id)} />;
}
