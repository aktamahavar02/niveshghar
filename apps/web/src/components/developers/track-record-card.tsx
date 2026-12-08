"use client";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { trpc } from "@/utils/trpc";

import { RecordBadge, recordRows } from "./developer-record";

/** On a project's page: how this developer's other RERA projects have gone, with a link to the full profile. */
export default function TrackRecordCard({
  promoterId,
  className,
  onOpenTab,
}: {
  promoterId: number;
  className?: string;
  /** On the project page: switches to the Track record tab. */
  onOpenTab?: () => void;
}) {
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
          {d.name} · {d.record.projects === 1 ? "this is its only RERA project" : `${d.record.projects.toLocaleString("en-IN")} RERA projects`}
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
                  <RecordBadge row={r} />
                </dd>
                <dd className="text-xs text-muted-foreground">{r.detail}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">No delivery data for this developer yet.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {onOpenTab && (
            <Button variant="outline" size="sm" className="max-md:h-10" onClick={onOpenTab}>
              Open track record
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="max-md:h-10"
            nativeButton={false}
            render={<Link href={`/developers/${promoterId}`} />}
          >
            Developer profile
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
