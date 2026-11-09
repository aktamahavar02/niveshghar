import { fetchDetail } from "@niveshghar/api/rera/detail-fetch";
import type { ProjectDetail } from "@niveshghar/api/rera/types";
import { useQuery } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";

export type DetailState = {
  auth: "pending" | "signed-in" | "signed-out";
  /** undefined while loading; null when no copy exists and the refresh failed. */
  detail: ProjectDetail | null | undefined;
  /** Fetching a fresh copy from GujRERA right now. */
  refreshing: boolean;
  refreshFailed: boolean;
  retry: () => void;
};

/**
 * The full project view, for signed-in users only. Same flow as the website (apps/web detail-tabs.tsx useDetail):
 * the server returns its saved copy and says whether it is due; if so, this phone fetches from GujRERA (the server
 * cannot reach it) and submits the result, so everyone gets the fresh copy for the next week.
 */
export function useDetail(id: number): DetailState {
  const { data: session, isPending } = authClient.useSession();
  const signedIn = !!session;
  const view = useQuery({
    ...trpc.rera.detail.queryOptions({ id }),
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const refresh = useQuery({
    queryKey: ["rera-refresh", id],
    enabled: signedIn && !!view.data?.needsRefresh,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const data = await fetchDetail(id, null);
      if (!data) throw new Error("Could not reach GujRERA for the latest project details");
      const { outcome } = await trpcClient.rera.submitDetail.mutate({ id, data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.rera.detail.queryKey({ id }) }),
        queryClient.invalidateQueries({ queryKey: trpc.rera.basic.queryKey({ id }) }),
      ]);
      return outcome;
    },
  });

  const none = { detail: undefined, refreshing: false, refreshFailed: false, retry: () => {} };
  if (isPending) return { auth: "pending", ...none };
  // Cached data may outlive a sign-out, so never read it unless signed in.
  if (!signedIn) return { auth: "signed-out", ...none };

  const saved = view.data?.detail ?? null;
  const fetching = view.isPending || (!!view.data?.needsRefresh && refresh.isFetching);
  return {
    auth: "signed-in",
    detail: saved ?? (fetching ? undefined : null),
    refreshing: refresh.isFetching,
    refreshFailed: refresh.isError,
    retry: () => void refresh.refetch(),
  };
}
