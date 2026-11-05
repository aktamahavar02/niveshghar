"use client";
import { type AreaUnit, DEFAULT_AREA_UNIT } from "@niveshghar/api/preferences";
import { useQuery } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

/** The unit the signed-in user picked on their profile. Everyone else sees square metres. */
export function useAreaUnit(): AreaUnit {
  const { data: session } = authClient.useSession();
  const q = useQuery({
    ...trpc.preferences.get.queryOptions(),
    enabled: !!session,
    staleTime: 5 * 60_000,
  });
  return (session && q.data?.areaUnit) || DEFAULT_AREA_UNIT;
}
