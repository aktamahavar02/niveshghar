"use client";
import {
  fetchNearby,
  NEARBY_CATEGORIES,
  NEARBY_GROUPS,
  type NearbyData,
} from "@niveshghar/api/rera/nearby";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Loader2Icon, LogInIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";

import { distance, GROUP_COLORS } from "./nearby-markers";
const radiusText = (m: number) => (m < 1000 ? `${m}\u00a0m` : `${m / 1000}\u00a0km`);

/**
 * Saved nearby places for everyone. For a signed-in user, when they are missing or a month old, this browser
 * looks them up on OpenStreetMap (the servers are slow, so not on our server) and submits them for the next visitor.
 */
function useNearby(id: number, point: { lat: number; lng: number }) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signedIn = !!session;
  const view = useQuery({ ...trpc.rera.nearby.queryOptions({ id }), staleTime: 5 * 60_000, retry: 1 });
  const refresh = useQuery({
    queryKey: ["nearby-refresh", id],
    enabled: signedIn && !!view.data?.needsRefresh,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const data = await fetchNearby(point.lat, point.lng);
      if (!data) throw new Error("OpenStreetMap is busy right now");
      await trpcClient.rera.submitNearby.mutate({ id, data });
      await queryClient.invalidateQueries({ queryKey: trpc.rera.nearby.queryKey({ id }) });
      return true;
    },
  });
  return { signedIn, sessionPending, view, refresh };
}

function Rows({ data }: { data: NearbyData }) {
  return (
    <div className="flex flex-col gap-4">
      {NEARBY_GROUPS.map((g) => {
        const cats = NEARBY_CATEGORIES.filter((c) => c.group === g.key);
        const caution = g.key === "caution";
        // Worth-knowing items only matter when present; the rest show "none mapped" so a gap is visible. A
        // category missing from an older saved copy is left out rather than shown as "none mapped".
        const shown = cats.filter((c) => data[c.key] && (!caution || data[c.key]!.within > 0));
        if (shown.length === 0) return null;
        return (
          <section key={g.key} className="flex flex-col gap-2">
            <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              {/* The same colour as this group's markers on the map above. */}
              <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: GROUP_COLORS[g.key] }} />
              {g.label}
            </h3>
            <ul className="flex flex-col gap-1.5 text-sm">
              {shown.map((c) => {
                const d = data[c.key];
                const first = d?.nearest[0];
                return (
                  <li key={c.key} className="flex items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col">
                      <span>{c.label}</span>
                      {first && (
                        <span className="truncate text-xs text-muted-foreground">
                          {first.name ?? "Unnamed"}
                          {d && d.within > 1 ? ` · ${d.within} within ${radiusText(c.radius)}` : ""}
                        </span>
                      )}
                    </span>
                    {first ? (
                      caution ? (
                        <Badge variant="destructive">{distance(first.m)}</Badge>
                      ) : (
                        <span className="shrink-0 font-medium tabular-nums">{distance(first.m)}</span>
                      )
                    ) : (
                      <span className="shrink-0 text-xs text-muted-foreground">None mapped within {radiusText(c.radius)}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default function NearbyCard({ id, point }: { id: number; point: { lat: number; lng: number } }) {
  const { signedIn, sessionPending, view, refresh } = useNearby(id, point);
  const pathname = usePathname();
  const data = view.data?.data ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nearby</CardTitle>
        <CardDescription>
          Straight-line distances from the project, from OpenStreetMap. Some places may be missing.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data ? (
          <>
            <Rows data={data} />
            {refresh.isFetching && (
              <p role="status" className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2Icon className="size-3 animate-spin" />
                Updating…
              </p>
            )}
          </>
        ) : view.isPending || sessionPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ) : refresh.isFetching ? (
          <div role="status" aria-live="polite" className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              Looking up what is nearby. This can take up to a minute.
            </p>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : view.isError || refresh.isError ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">
              {view.isError ? "Could not load nearby places." : "OpenStreetMap is busy right now, so nearby places could not be looked up."}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={view.isFetching}
              onClick={() => void (view.isError ? view.refetch() : refresh.refetch())}
            >
              Retry
            </Button>
          </div>
        ) : !signedIn ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Log in to look up schools, hospitals, transport and more around this project.</p>
            <Button size="sm" className="self-start" nativeButton={false} render={<Link href={loginHref(pathname)} />}>
              <LogInIcon data-icon="inline-start" />
              Log in
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nearby places are not available for this project.</p>
        )}
      </CardContent>
    </Card>
  );
}
