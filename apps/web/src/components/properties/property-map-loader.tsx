"use client";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import dynamic from "next/dynamic";

// It reads browser storage and draws a map, so it must never render on the server.
const PropertyExplorer = dynamic(() => import("./property-explorer"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export default function PropertyExplorerLoader({ mode = "map", q = "" }: { mode?: "map" | "saved"; q?: string }) {
  return <PropertyExplorer mode={mode} q={q} />;
}
