/**
 * Fetch GujRERA's "Promoter Track Records" (one call per promoter: its own projects, the other firms' projects
 * its partners and directors are in, and GujRERA's summary of each) into promoter_track_link and project_track.
 * Run this from a network GujRERA accepts (e.g. your own machine), never from Vercel.
 *
 * Dry by default: fetches, parses and prints what it would save, and writes nothing to the database.
 *
 *   pnpm fetch:gujrera:track --limit 10            # dry: 10 promoters due (never fetched or over 7 days old)
 *   pnpm fetch:gujrera:track --apply               # every promoter due, saved
 *   pnpm fetch:gujrera:track --apply --all         # every promoter with a project, whatever its age
 *   pnpm fetch:gujrera:track 14533 12984           # specific promoter ids (always refetched; dry needs no DB)
 *   pnpm fetch:gujrera:track --replay [--apply]    # re-read the saved responses in data/gujrera-raw/, no GujRERA call
 *
 * Only promoters already in the database (created by fetch-gujrera-detail) can be saved. GujRERA sends PAN,
 * emails and addresses in every row: the parser drops them, and the raw archive keeps a redacted copy.
 * Exits 75 when GujRERA failed or the run stopped early, for scripts/sync-gujrera.ts to retry.
 *
 * Needs DATABASE_URL (read from apps/server/.env) for --apply and for choosing promoters.
 */
import { config } from "dotenv";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

/** GujRERA takes ~4 s per call here (0.2-0.4 s for the detail calls), so few at a time. */
const CONCURRENCY = 4;
const BATCH = 20;
/** A batch saving less than this share means GujRERA is struggling, so the run stops rather than pushing harder. */
const MIN_SAVED_SHARE = 0.5;
const ARCHIVE_DIR = resolve(import.meta.dirname, "../data/gujrera-raw/project_reg/promoter");

function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Only the host, so a log never shows credentials. */
const dbHost = () => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname || "(unset)";
  } catch {
    return "(unparsable)";
  }
};

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const all = args.includes("--all");
  const replay = args.includes("--replay");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;
  if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) throw new Error("--limit takes a whole number above 0");
  const explicit = args.filter((a, i) => /^\d+$/.test(a) && (li < 0 || i !== li + 1)).map(Number);

  const gujrera = await import("../packages/api/src/rera/gujrera.ts");
  const { archive, archivePath } = await import("./gujrera-archive.ts");
  if (replay) {
    gujrera.setResponseSource((path, body) => {
      const file = archivePath(path, body);
      return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
    });
  } else {
    gujrera.setResponseSink(archive);
  }
  gujrera.setMaxInFlight(CONCURRENCY);
  const { fetchTrackRecord, trackPath } = await import("../packages/api/src/rera/track-fetch.ts");
  const { trackProject, WATCH_MONTHS } = await import("../packages/api/src/developer/track-risk.ts");
  // GujRERA's own figures only (no extension or overdue filings from our DB): a preview of the verdicts.
  const today = new Date().toISOString().slice(0, 10);
  const watchDate = new Date();
  watchDate.setMonth(watchDate.getMonth() + WATCH_MONTHS);
  const watchUntil = watchDate.toISOString().slice(0, 10);

  // The database is opened only to choose promoters or to save: a dry run on given ids never touches it.
  const needDb = apply || explicit.length === 0;
  let db: Awaited<typeof import("../packages/db/src/index.ts")> | null = null;
  let store: Awaited<typeof import("../packages/api/src/rera/store.ts")> | null = null;
  let withDbRetry: <T>(work: () => Promise<T>) => Promise<T> = (w) => w();
  if (needDb) {
    console.log(`database host: ${dbHost()}${apply ? " (writing)" : " (read only)"}`);
    db = await import("../packages/db/src/index.ts");
    store = await import("../packages/api/src/rera/store.ts");
    const retry = await import("./db-retry.ts");
    retry.guardDbConnections(db.db.$client);
    withDbRetry = retry.withDbRetry;
  }

  try {
    let todo: number[];
    if (explicit.length) todo = explicit.slice(0, limit);
    else if (replay) {
      const saved = existsSync(ARCHIVE_DIR)
        ? readdirSync(ARCHIVE_DIR)
            .map((f) => /^profile_prmId=(\d+)\.json$/.exec(f)?.[1])
            .filter((x): x is string => x != null)
            .map(Number)
        : [];
      const known = new Set(await withDbRetry(() => store!.promotersNeedingTrack({ all: true })));
      todo = saved.filter((id) => known.has(id)).slice(0, limit);
    } else todo = await withDbRetry(() => store!.promotersNeedingTrack({ all, limit }));

    console.log(
      `${todo.length} promoters, ${replay ? "from saved responses" : `${CONCURRENCY} at a time`}, ${apply ? "saving" : "dry run: nothing is saved"}`,
    );
    const startedAt = Date.now();
    let batchStartedAt = startedAt;
    let batchAnsweredFrom = 0;
    let struggling = false;
    let next = 0;
    let done = 0;
    let ok = 0;
    let saved = 0;
    let empty = 0;
    let maxRows = 0;
    let slowestMs = 0;
    let totalMs = 0;
    const notes = new Map<string, number>();
    const verdicts: Record<string, number> = {};

    async function worker() {
      while (next < todo.length && !gujrera.gujreraBlocked() && !struggling) {
        const id = todo[next++]!;
        const t0 = Date.now();
        try {
          const data = await fetchTrackRecord(id);
          const ms = Date.now() - t0;
          totalMs += ms;
          slowestMs = Math.max(slowestMs, ms);
          if (!data) console.log(`promoter ${id}: no usable response (${duration(ms)})`);
          else if (data.links.length === 0) {
            empty++;
            console.log(`promoter ${id}: empty list, saved rows kept (${duration(ms)})`);
          } else {
            ok++;
            maxRows = Math.max(maxRows, data.rows);
            for (const n of data.notes) notes.set(n, (notes.get(n) ?? 0) + 1);
            const own = data.links.filter((l) => l.personName == null).length;
            const people = new Set(data.links.filter((l) => l.personName).map((l) => l.personName)).size;
            const linked = new Set(data.links.filter((l) => l.personName).map((l) => l.projectId)).size;
            const sum = (k: "complaints" | "openComplaints" | "authorityActions" | "openAuthorityActions" | "penaltyNotices") => {
              const xs = data.projects.map((p) => p[k]);
              const known = xs.filter((x): x is number => x != null);
              return `${known.reduce((a, b) => a + b, 0)}${known.length < xs.length ? `+?${xs.length - known.length}` : ""}`;
            };
            const risk: Record<string, number> = {};
            for (const l of data.links.filter((x) => x.personName == null)) {
              const r = trackProject(l, data.projects.find((p) => p.projectId === l.projectId), undefined, today, watchUntil).risk;
              risk[r] = (risk[r] ?? 0) + 1;
              verdicts[r] = (verdicts[r] ?? 0) + 1;
            }
            let line = `promoter ${id}: ${data.rows} rows · ${own} own projects · ${people} people · ${linked} linked projects`;
            line += ` · ${data.projects.length} summaries · complaints ${sum("complaints")} (open ${sum("openComplaints")})`;
            line += ` · authority actions ${sum("authorityActions")} (open ${sum("openAuthorityActions")}) · penalty notices ${sum("penaltyNotices")}`;
            line += ` · own verdicts ${Object.entries(risk).map(([k, v]) => `${k} ${v}`).join(", ")} · ${duration(ms)}`;
            if (apply) {
              const fetchedAt = replay ? statSync(archivePath(trackPath(id), undefined)!).mtime : new Date();
              const wrote = await withDbRetry(() => store!.saveTrackRecord(id, data, fetchedAt));
              if (wrote) saved++;
              else line += " · NOT SAVED (promoter not in the database)";
            }
            console.log(line);
            for (const n of data.notes) console.log(`  note: ${n}`);
          }
        } catch (e) {
          // One bad record must not stop the batch.
          console.warn(`promoter ${id} failed: ${(e as Error).message.split("\n")[0]}`);
        }
        if (++done % BATCH === 0) {
          const now = Date.now();
          const left = ((now - startedAt) / done) * (todo.length - done);
          console.log(`${done}/${todo.length} done, ${ok} parsed, ${saved} saved · batch took ${duration(now - batchStartedAt)} · about ${duration(left)} left`);
          batchStartedAt = now;
          // An empty list is a valid answer, not a failure: counting it keeps truly empty promoters (never stamped,
          // so always first in line) from stopping every run at the first batch.
          if (!replay && ok + empty - batchAnsweredFrom < BATCH * MIN_SAVED_SHARE) {
            struggling = true;
            console.error(`Only ${ok + empty - batchAnsweredFrom} of the last ${BATCH} answered: stopping. Rerun later.`);
          }
          batchAnsweredFrom = ok + empty;
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    if (gujrera.gujreraBlocked()) console.error("GujRERA is unreachable from this network: stopped early.");
    console.log(
      `\n${ok} of ${done} parsed${apply ? `, ${saved} saved` : ""}, ${empty} empty, in ${duration(Date.now() - startedAt)}` +
        ` · ${gujrera.totalApiCalls()} API calls, ${gujrera.totalFailures()} failed · most rows ${maxRows}` +
        ` · slowest ${duration(slowestMs)}, mean ${done ? duration(totalMs / done) : "-"}`,
    );
    console.log(`own-project verdicts from GujRERA's figures alone: ${Object.entries(verdicts).map(([k, v]) => `${k} ${v}`).join(", ") || "-"}`);
    if (notes.size) {
      console.log("notes (promoters):");
      for (const [n, c] of [...notes].sort((a, b) => b[1] - a[1])) console.log(`  ${c} × ${n}`);
    }
    // Exit 75 ("try again later") when the run stopped early or calls failed: unsaved promoters stay due.
    const stoppedEarly = gujrera.gujreraBlocked() || struggling || done < todo.length;
    if (stoppedEarly || (ok + empty < done && gujrera.totalFailures() > 0)) process.exitCode = 75;
  } finally {
    await db?.closeDb();
  }
}

await main();
