import { auth } from "@niveshghar/auth";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { fromNodeHeaders } from "better-auth/node";

export async function createContext(opts: CreateExpressContextOptions) {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(opts.req.headers),
  });
  // On Vercel the platform sets x-forwarded-for, and the first entry is the client.
  const forwarded = opts.req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return {
    auth: null,
    session,
    ip: first || opts.req.socket.remoteAddress || null,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
