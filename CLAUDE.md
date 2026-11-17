# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

NiveshGhar — a real-estate discovery and due-diligence platform (initially Ahmedabad) that merges listing, RERA, developer, and legal data into source-attributed project profiles. See `README.md` for the product scope, planned domain model, and roadmap. Bootstrapped with Better-T-Stack.

The first domain slice is the GujRERA property map, cached in Postgres (`packages/db/src/schema/rera.ts`). The deployed server never calls gujrera.gujarat.gov.in, because GujRERA drops connections from Vercel. Data arrives two ways: `pnpm fetch:gujrera`, `pnpm fetch:gujrera:inventory` and `pnpm fetch:gujrera:detail` bulk-upsert from a developer machine (they read `DATABASE_URL` from `apps/server/.env`; `pnpm replay:gujrera:detail` re-parses the saved raw responses, and `pnpm db:compact` shrinks the tables afterwards; see the header comment in each `scripts/*.ts`); and a signed-in user's browser fetches a project that is missing or over 7 days old, then submits it through `rera.submitDetail`, which validates shape and limits but cannot verify the values. `rera.search` and `rera.basic` are public; `rera.detail` is login-only even when a saved copy exists. Developer (promoter) profiles, inventory snapshots, nearby places and user preferences have been added since; the README's legal cases, price snapshots and data-source tracking do not exist yet.

## Commands

All from the repo root. `pnpm` only — the lockfile and catalog assume it.

```bash
pnpm dev              # all apps via turbo
pnpm dev:web          # Next.js        → localhost:3001
pnpm dev:server       # Express + tRPC → localhost:3000
pnpm dev:native       # Expo dev server → localhost:8081
pnpm build            # turbo build, all workspaces
pnpm check-types      # the only verification gate (see below)
```

Database (all proxy to `@niveshghar/db`):

```bash
pnpm db:push          # diff schema straight into the DB — local dev only
pnpm db:generate      # emit a migration into packages/db/src/migrations
pnpm db:migrate       # apply pending migrations
pnpm db:studio        # Drizzle Studio
```

Vercel env sync (`scripts/sync-vercel-env.ts`) pushes `apps/web/.env` and `apps/server/.env` to a Vercel environment. It deliberately skips `BETTER_AUTH_URL`, `CORS_ORIGIN`, and `NODE_ENV` (derived from `VERCEL_URL` at runtime) and rewrites `NEXT_PUBLIC_SERVER_URL` to `/api`:

```bash
pnpm env:preview
pnpm env:production
```

**There is no linter, formatter, or test framework in this repo.** No ESLint, Prettier, Biome, Vitest, or Jest is installed, and no workspace defines a `lint` or `test` script (`turbo.json` declares a `lint` task that nothing implements). `pnpm check-types` (`tsc`) is the only automated check — run it before claiming work is done. Do not invent a test command; if tests are wanted, that is a setup task to raise with the user first.

## Architecture

### Workspace shape

`apps/*` are deployables, `packages/*` are shared source. Two conventions matter:

1. **Shared packages ship raw TypeScript, not builds.** Every `packages/*/package.json` exports `./src/*.ts` directly with no build step. Apps transpile workspace source as part of their own compile. Never add a `dist/` build to a package without changing every consumer.
2. **Dependency versions live in the pnpm catalog.** `pnpm-workspace.yaml` holds a `catalog:` block; package.jsons reference `"zod": "catalog:"`. Bump versions in `pnpm-workspace.yaml`, not in individual packages, or versions silently diverge across apps.

### The type chain

This is the spine of the repo. A change at any link propagates to both clients with no codegen:

```
packages/db/src/schema/*.ts     Drizzle table definitions (source of truth for the DB)
  ↓
packages/api/src/routers/*.ts   tRPC procedures querying those tables
  ↓
packages/api → AppRouter type   exported from routers/index.ts
  ↓
apps/web/src/utils/trpc.ts      createTRPCOptionsProxy<AppRouter>
apps/native/utils/trpc.ts       createTRPCOptionsProxy<AppRouter>
```

Both clients call `useQuery(trpc.rera.search.queryOptions(input))` — identical TanStack Query surface. Adding a procedure makes it available and typed on web and native immediately.

`packages/api/src/index.ts` defines `publicProcedure` and `protectedProcedure`; the latter throws `UNAUTHORIZED` when `ctx.session` is null. The public `rera` procedures use `publicProcedure` because they only expose bulk-fetched list data — do not copy that for anything user-specific.

### Auth and the `/api/auth` path constraint

Better Auth (`packages/auth`) uses the Drizzle adapter over `packages/db/src/schema/auth.ts`, with the `expo()` plugin for native. Two things are easy to break:

- **Middleware order in `apps/server/src/index.ts` is deliberate.** `toNodeHandler(auth)` is mounted at `/api/auth{/*path}` and the tRPC middleware is mounted *before* `express.json()`. Better Auth needs the unparsed body. Moving `express.json()` above them breaks auth.
- **The auth mount path must be identical on the server and in every client's `baseURL`.** Better Auth derives its route matching from the path in `BETTER_AUTH_URL`. `vercel.json` strips the `/api` prefix for the server service *except* for `/api/auth` (negative lookahead in the route regex), so `/api/auth` stays intact end to end. `packages/env/src/server.ts` therefore defaults `BETTER_AUTH_URL` to `<vercel origin>/api/auth`, and `apps/web/src/lib/auth-client.ts` builds the same URL. Changing one side without the other silently breaks sign-in in production only.

Native has no cookie jar: `apps/native/lib/auth-client.ts` stores the session in `expo-secure-store`, and `apps/native/utils/trpc.ts` reads it back and sets the `Cookie` header manually on non-web platforms.

### Environment variables

`@niveshghar/env` exposes three entrypoints — `/server`, `/web`, `/native` — each a `@t3-oss/env-*` schema validated at import time, so a missing or malformed var fails fast rather than surfacing as `undefined` later. `apps/web/next.config.ts` imports `@niveshghar/env/web` purely to validate at build time. `SKIP_ENV_VALIDATION=1` bypasses server validation.

`packages/env/src/server.ts` derives `BETTER_AUTH_URL` and `CORS_ORIGIN` from `VERCEL_URL` when unset, which is why those two are excluded from the env-sync script.

Native gotcha: `EXPO_PUBLIC_SERVER_URL` defaults to `http://localhost:3000`, which resolves to the *phone* on a physical device. Use the machine's LAN IP there and add that origin to the server's `CORS_ORIGIN`.

### Server startup

`apps/server/src/index.ts` runs `verifyDbConnection()` (a `select 1` from `packages/db`) before `app.listen`, and exits with code 1 if it fails. Keep new boot-time preconditions inside that `start()` function rather than at module top level. Migrations are *not* run at boot — that is deliberate, since multiple Vercel instances would race. Run `db:migrate` from the deploy pipeline.

### Database

Drizzle over node-postgres. `packages/db/src/index.ts` exports a module-level `db` singleton plus a `createDb()` factory (`packages/auth` uses the factory). Config: `packages/db/drizzle.config.ts`, reading `DATABASE_URL` from `apps/server/.env`; migrations land in `packages/db/src/migrations`.

Migration rules: Drizzle has **no down migrations** — roll forward with a new migration. `drizzle-kit` prompts interactively on renames (answering wrong emits `DROP`+`ADD` and loses data), which is why `turbo.json` marks the db tasks `interactive`. Commit the `meta/` snapshots alongside the `.sql` — they are the diff basis. Never mix `push` and `generate` against the same database; `push` writes no journal entry and desyncs the snapshot.

### Deployment

One Vercel deployment, two services declared in `vercel.json`: `web` (Next.js, `apps/web`) and `server` (Express, `apps/server`). Rewrites send `/api/*` to the server service and everything else to web, so the browser talks to a single origin and `NEXT_PUBLIC_SERVER_URL` is built as `/api`.

## App notes

**`apps/web`** — Next.js 16 App Router, React 19, `typedRoutes` and `reactCompiler` on. Tailwind v4 (PostCSS, no config file). shadcn components live in `packages/ui` (`@niveshghar/ui/components/*`), not in the app. `apps/web/AGENTS.md` carries a Next.js-generated warning that this Next version differs from training data — consult `node_modules/next/dist/docs/` for Next 16 APIs. That block is rewritten by `next dev`; do not delete it from diffs.

**`apps/native`** — Expo (SDK version in `apps/native/package.json`), expo-router (file-based, `app/`; tabs live in `app/(tabs)/`), React Native, `typedRoutes` and `reactCompiler` on. Managed workflow — no committed `ios/`/`android/`; edit `app.json`, then `expo prebuild` if native code is ever needed. Install packages with `npx expo install` so versions match the SDK. `@expo/ui` is installed but no screen uses it yet; if one does, it needs a `<Host>` wrapper.

**Both frontends** have `reactCompiler` enabled — do not hand-add `useMemo`/`useCallback` for memoization.
