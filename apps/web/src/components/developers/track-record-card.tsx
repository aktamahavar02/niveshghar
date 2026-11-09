"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { trpc } from "@/utils/trpc";

import { recordRows } from "./developer-record";

/** On a project's page: how this developer's other RERA projects have gone, with a link to the full profile. */
export default function TrackRecordCard({ promoterId, className }: { promoterId: number; className?: string }) {
  const q = useQuery({ ...trpc.developer.records.queryOptions({ ids: [promoterId] }), staleTime: 5 * 60_000 });
  const d = q.data?.[0];
  if (q.isPending) return <Skeleton className={className ?? "h-40 w-full"} />;
  if (!d) return null;
  // The project itself is one of them: only worth a card once there is more to say.
  const rows = recordRows(d.record).filter((r) => r.key !== "projects" && r.value != null);
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Developer track record</CardTitle>
        <CardDescription>
          {d.name} · {d.record.projects === 1 ? "this is its only RERA project" : `${d.record.projects} RERA projects`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {rows.length > 0 ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {rows.map((r) => (
              <div key={r.key} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{r.label}</dt>
                <dd className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                  {r.value}
                  {r.warn && <Badge variant="destructive">Check</Badge>}
                </dd>
                <dd className="text-xs text-muted-foreground">{r.detail}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">No delivery data for this developer yet.</p>
        )}
        <Button
          variant="outline"
          size="sm"
          className="self-start max-md:h-10"
          nativeButton={false}
          render={<Link href={`/developers/${promoterId}`} />}
        >
          Developer profile
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  );
}
