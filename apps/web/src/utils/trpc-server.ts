import type { AppRouter } from "@niveshghar/api/routers/index";
import { env } from "@niveshghar/env/web";
import { createTRPCClient, httpBatchLink } from "@trpc/client";

import { getServerUrl } from "./server-url";

/**
 * A tRPC client for server code: page metadata and the sitemap. Public procedures only, and answers are cached
 * for an hour, so a crawler visiting many pages does not hit the database for each one.
 */
export const serverTrpc = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: `${getServerUrl(env.NEXT_PUBLIC_SERVER_URL)}/trpc`,
      fetch: (url, options) => fetch(url, { ...options, next: { revalidate: 3600 } } as RequestInit),
    }),
  ],
});
