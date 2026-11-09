/**
 * Re-read the GujRERA responses kept in data/gujrera-raw/ and save them again, with no call to GujRERA. Use it
 * after detail-fetch.ts learns to read more fields, to fill them for every project already fetched.
 *
 *   pnpm replay:gujrera:detail --dry-run     # parse only, report how many projects have each new field
 *   pnpm replay:gujrera:detail               # save every project that has saved responses
 *   pnpm replay:gujrera:detail 19154 8976    # specific project ids
 *
 * What it keeps as it is:
 * - The unit grid. Its response lists allottee names, so it is never kept on disk (see gujrera-archive.ts).
 * - The fetch time. Each project keeps its original `detail_fetched_at`, so the 7-day refresh is unchanged.
 * - Newer copies. A project whose saved copy is newer than its responses on disk (a signed-in user's browser
 *   refreshed it since) is skipped, so old responses never overwrite newer data.
 *
 * Needs DATABASE_URL (read from apps/server/.env), except with --dry-run.
 */
import { config } from "dotenv";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, "../apps/server/.env") });

const ROOT = resolve(import.meta.dirname, "../data/gujrera-raw");
/** Every project's fetch writes this response first; its time stands for when the project's responses were saved. */
const MARKER = "project_reg/public/getproject-details";
/** Responses written within this long of the saved copy count as the same fetch. */
const SAME_FETCH_MS = 60 * 60 * 1000;
const CONCURRENCY = 4;

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const explicit = args.filter((a) => /^\d+$/.test(a)).map(Number);

  const { setResponseSource } = await import("../packages/api/src/rera/gujrera.ts");
  const { archivePath } = await import("./gujrera-archive.ts");
  setResponseSource((path, body) => {
    const file = archivePath(path, body);
    return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  });
  const { fetchDetail } = await import("../packages/api/src/rera/detail-fetch.ts");

  const onDisk = (id: number) => {
    const file = resolve(ROOT, MARKER, `${id}.json`);
    return existsSync(file) ? statSync(file).mtime : null;
  };
  const ids = explicit.length
    ? explicit
    : readdirSync(resolve(ROOT, MARKER))
        .map((f) => Number(f.replace(/\.json$/, "")))
        .filter(Number.isInteger)
        .sort((a, b) => a - b);

  if (dryRun) {
    // How many projects each new field is filled for: a check on the parsing before anything is written.
    const filled: Record<string, number> = {};
    const add = (key: string, on: unknown) => {
      if (on != null && on !== false && on !== 0) filled[key] = (filled[key] ?? 0) + 1;
    };
    let parsed = 0;
    for (const id of ids) {
      const d = await fetchDetail(id, null);
      if (!d) continue;
      parsed++;
      for (const k of [
        "taluka", "village", "tpScheme", "finalPlotNo", "revenueSurveyNo", "citySurveyNo", "openParkingM2",
        "coveredParkingM2", "parkingForSale", "form1Architect", "form1CoaRegNo", "form1SiteVisitOn",
        "form1PdfUid", "form2Engineer", "form2SiteVisitOn",
      ] as const)
        add(`project.${k}`, d.project[k]);
      for (const k of ["district", "groupName", "website", "experienceYears", "declaredProjects"] as const)
        add(`promoter.${k}`, d.promoter?.[k]);
      add("promoter.partners.district", d.promoter?.partners.some((x) => x.district));
      add("blocks.floors", d.blocks.some((b) => b.floors));
      add("blocks.lifts", d.blocks.some((b) => b.lifts));
      add("blocks.slabsDone", d.blocks.some((b) => b.slabsDone));
      add("stages.actualStart", d.blocks.some((b) => b.stages.some((s) => s.actualStart)));
      add("stages.extra (plumbing etc.)", d.blocks.some((b) => b.stages.some((s) => s.plannedStart == null)));
      add("amenities.plannedStart", d.amenities.some((a) => a.plannedStart));
      add("amenities.remarks", d.amenities.some((a) => a.remarks));
      add("previous.casesPending", d.previous.some((p) => p.casesPending));
      add("previous.monthsDelayed", d.previous.some((p) => p.monthsDelayed));
      add("previous.projectId", d.previous.some((p) => p.projectId));
      add("docs.noc", d.docs.some((x) => /NOC|order|clearance|permission|licence|BU plan/i.test(x.kind)));
      filled["docs (rows)"] = (filled["docs (rows)"] ?? 0) + d.docs.length;
      if (parsed % 1000 === 0) console.log(`${parsed} parsed`);
    }
    console.log(`${parsed} of ${ids.length} projects parsed. Projects with each field:`);
    for (const [k, v] of Object.entries(filled).sort()) console.log(`  ${k}: ${v.toLocaleString("en-IN")}`);
    return;
  }

  const { saveDetail } = await import("../packages/api/src/rera/store.ts");
  const { closeDb, db } = await import("../packages/db/src/index.ts");
  const { guardDbConnections, withDbRetry } = await import("./db-retry.ts");
  guardDbConnections(db.$client);

  try {
    const res = await withDbRetry(() =>
      db.$client.query("select id, cover_image_uid, detail_fetched_at, detail_fetched_by from project where detail_fetched_at is not null"),
    );
    const saved = new Map(
      (res.rows as { id: number; cover_image_uid: string | null; detail_fetched_at: string | Date; detail_fetched_by: string | null }[]).map(
        (r) => [r.id, { coverUid: r.cover_image_uid, at: new Date(r.detail_fetched_at), by: r.detail_fetched_by }],
      ),
    );
    const todo = ids.filter((id) => saved.has(id));
    console.log(`${todo.length} projects with saved responses and a saved copy, ${CONCURRENCY} at a time`);

    let next = 0;
    let done = 0;
    let written = 0;
    let newer = 0;
    let empty = 0;
    const startedAt = Date.now();
    async function worker() {
      while (next < todo.length) {
        const id = todo[next++]!;
        const copy = saved.get(id)!;
        try {
          const disk = onDisk(id);
          if (!disk || copy.at.getTime() > disk.getTime() + SAME_FETCH_MS) {
            newer++;
          } else {
            const data = await fetchDetail(id, copy.coverUid);
            if (!data) empty++;
            else {
              await withDbRetry(() => saveDetail(id, data, copy.by, { keepUnits: true, fetchedAt: copy.at }));
              written++;
            }
          }
        } catch (e) {
          console.warn(`project ${id} failed: ${(e as Error).message.split("\n")[0]}`);
        }
        if (++done % 250 === 0) console.log(`${done}/${todo.length} · ${written} saved · ${Math.round((Date.now() - startedAt) / 1000)}s`);
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    console.log(`saved ${written} of ${todo.length}; skipped ${newer} with a newer copy, ${empty} with unusable responses`);
  } finally {
    await closeDb();
  }
}

await main();
