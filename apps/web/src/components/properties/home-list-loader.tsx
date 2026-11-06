"use client";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import dynamic from "next/dynamic";

// It reads the remembered filters from browser storage, so it must never render on the server.
const HomeList = dynamic(() => import("./home-list"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export default function HomeListLoader({ q }: { q: string }) {
  return <HomeList q={q} />;
}
