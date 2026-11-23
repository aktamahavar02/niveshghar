import { Button } from "@niveshghar/ui/components/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · NiveshGhar" };

/** Replaces Next's default 404, whose own colours ignore the app theme. */
export default function NotFound() {
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyTitle as="h1">Page not found</EmptyTitle>
        <EmptyDescription>This page does not exist or has moved.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center">
        <Button nativeButton={false} render={<Link href="/" />}>
          Go home
        </Button>
        <Button variant="outline" nativeButton={false} render={<Link href="/map" />}>
          <MapIcon data-icon="inline-start" />
          Open map
        </Button>
      </EmptyContent>
    </Empty>
  );
}
