"use client";
import { ScrollX } from "@/components/scroll-x";
import { LoadError } from "@/components/load-error";
import { Button } from "@niveshghar/ui/components/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@niveshghar/ui/components/empty";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { cn } from "@niveshghar/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { trpc } from "@/utils/trpc";

import { recordRows } from "./developer-record";

/** Developers side by side, one column each, on the same rows as a profile's delivery record. */
export default function DeveloperCompare({ ids }: { ids: number[] }) {
  const q = useQuery({
    ...trpc.developer.records.queryOptions({ ids }),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });

  const developers = q.data ?? [];
  // Unknown or removed ids in the link can leave fewer than two to set side by side.
  if (ids.length < 2 || (q.isSuccess && developers.length < 2)) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyTitle>Pick developers to compare</EmptyTitle>
          <EmptyDescription>
            {ids.length < 2
              ? "Tick two or three developers in the list, then press Compare."
              : "Some developers in this link could not be found. Tick two or three in the list, then press Compare."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button nativeButton={false} render={<Link href="/developers" />}>
            All developers
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const rows = developers[0] ? recordRows(developers[0].record).map((r) => r.key) : [];
  const cells = developers.map((d) => new Map(recordRows(d.record).map((r) => [r.key, r])));
  const labels = developers[0] ? recordRows(developers[0].record) : [];

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex w-full flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold max-md:text-xl">Compare developers</h1>
          <p className="text-sm text-muted-foreground">
            Delivery records from GujRERA filings. Each figure says how many projects it covers.
          </p>
        </div>

        {q.isPending ? (
          <Skeleton className="h-96 w-full" />
        ) : q.error ? (
          <LoadError message="Could not load these developers." onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          <ScrollX pad="7rem">
            <table className="w-full border-collapse">
              <thead>
                <tr className="align-top">
                  <td className="sticky left-0 z-10 w-40 bg-background p-3 max-md:w-28 max-md:min-w-28 max-md:p-2" />
                  {developers.map((d) => (
                    <th
                      key={d.id}
                      scope="col"
                      style={{ width: `${100 / developers.length}%` }}
                      className="min-w-48 snap-start p-3 text-left font-normal max-md:min-w-40 max-md:p-2"
                    >
                      <Link href={`/developers/${d.id}`} className="text-sm font-medium underline-offset-4 hover:underline">
                        {d.name}
                      </Link>
                      {d.type && <p className="text-xs text-muted-foreground">{d.type}</p>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((key, i) => (
                  <tr key={key} className="border-t align-top">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-background p-3 text-left text-xs font-normal text-muted-foreground max-md:p-2"
                    >
                      {labels[i]!.label}
                    </th>
                    {cells.map((byKey, c) => {
                      const cell = byKey.get(key)!;
                      return (
                        <td key={developers[c]!.id} className="p-3 max-md:p-2">
                          <span className={cn("text-sm font-semibold tabular-nums", cell.warn && "text-destructive", cell.good && "text-success")}>
                            {cell.value ?? "—"}
                          </span>
                          <p className="text-xs text-muted-foreground">{cell.detail}</p>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollX>
        )}
      </div>
    </div>
  );
}
