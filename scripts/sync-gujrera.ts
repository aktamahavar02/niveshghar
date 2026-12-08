/**
 * Run the whole GujRERA refresh in order, retrying each step until it completes:
 *
 *   1. fetch-gujrera            project list, polygons, cover images (skipped if fetched within 24h)
 *   2. fetch-gujrera-inventory  booked/unbooked snapshots; detail (3) chooses its projects from these
 *   3. fetch-gujrera-detail     full project pages for the projects that matter, refreshed weekly
 *   4. fetch-gujrera-track      promoters' track records (needs the promoters detail creates), refreshed weekly
 *   5. compact-db               give back the space detail and track saves leave behind
 *
 *   pnpm sync:gujrera                     # retry each step up to 12 times (several hours of waiting at most)
 *   pnpm sync:gujrera --max-attempts 0    # retry without limit
 *   pnpm sync:gujrera --force             # refetch the project list even if it is under 24h old
 *
 * A step is retried when it crashes (e.g. the database connection dropped) or exits 75, which the fetch
 * scripts use for "GujRERA failed, try again later". Waits grow 1, 2, 4 … up to 30 minutes between tries.
 * Each step skips work that is already fresh, so a retry picks up where the last try stopped.
 * When a step runs out of attempts, the next steps still run on the data there is, and this exits 1.
 *
 * Run it from your own machine (GujRERA drops connections from cloud hosts). Needs DATABASE_URL in apps/server/.env.
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const TSX = resolve(ROOT, "node_modules/.bin/tsx");
const TRY_AGAIN = 75;
const FIRST_WAIT_MS = 60_000;
const MAX_WAIT_MS = 30 * 60_000;

type Step = { name: string; script: string; args: (attempt: number) => string[] };

function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const stamp = () => new Date().toLocaleTimeString("en-GB", { hour12: false });
const log = (msg: string) => console.log(`\n[sync ${stamp()}] ${msg}`);

let stopping = false;
let current: ReturnType<typeof spawn> | null = null;

function run(script: string, args: string[]): Promise<number> {
  return new Promise((done) => {
    current = spawn(TSX, [resolve(ROOT, "scripts", script), ...args], { cwd: ROOT, stdio: "inherit" });
    current.on("exit", (code, signal) => {
      current = null;
      done(code ?? (signal ? 1 : 0));
    });
    current.on("error", (e) => {
      current = null;
      console.error(e);
      done(1);
    });
  });
}

/** A wait that Ctrl+C cuts short. */
function pause(ms: number): Promise<void> {
  return new Promise((done) => {
    const timer = setTimeout(done, ms);
    const check = setInterval(() => {
      if (stopping) {
        clearTimeout(timer);
        clearInterval(check);
        done();
      }
    }, 500);
    setTimeout(() => clearInterval(check), ms);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const mi = args.indexOf("--max-attempts");
  const maxAttempts = mi >= 0 ? Number(args[mi + 1]) : 12;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 0) throw new Error("--max-attempts takes a whole number (0 = no limit)");

  process.on("SIGINT", () => {
    if (stopping) process.exit(130);
    stopping = true;
    console.log("\n[sync] stopping after the current step (Ctrl+C again to quit now)");
    current?.kill("SIGINT");
  });

  const steps: Step[] = [
    // A failed try may already have stamped fetched_at, so later tries skip the 24h guard.
    { name: "project list", script: "fetch-gujrera.ts", args: (n) => (force || n > 1 ? ["--force"] : []) },
    { name: "inventory", script: "fetch-gujrera-inventory.ts", args: () => [] },
    { name: "detail", script: "fetch-gujrera-detail.ts", args: () => [] },
    // Dry by default, unlike the other steps.
    { name: "track record", script: "fetch-gujrera-track.ts", args: () => ["--apply"] },
    { name: "compact", script: "compact-db.ts", args: () => [] },
  ];

  const startedAt = Date.now();
  const results: { name: string; ok: boolean; attempts: number; took: number }[] = [];

  for (const step of steps) {
    if (stopping) break;
    const stepStart = Date.now();
    let attempt = 0;
    let ok = false;
    while (!stopping) {
      attempt++;
      log(`${step.name}: try ${attempt}${maxAttempts ? ` of ${maxAttempts}` : ""}`);
      const code = await run(step.script, step.args(attempt));
      if (code === 0) {
        ok = true;
        break;
      }
      const why = code === TRY_AGAIN ? "GujRERA requests failed" : `exited with code ${code}`;
      if (stopping) break;
      if (maxAttempts && attempt >= maxAttempts) {
        log(`${step.name}: ${why}, out of attempts. Moving on with the data there is.`);
        break;
      }
      const wait = Math.min(FIRST_WAIT_MS * 2 ** (attempt - 1), MAX_WAIT_MS);
      log(`${step.name}: ${why}. Waiting ${duration(wait)} before trying again.`);
      await pause(wait);
    }
    results.push({ name: step.name, ok, attempts: attempt, took: Date.now() - stepStart });
    log(`${step.name}: ${ok ? "done" : "incomplete"} after ${attempt} ${attempt === 1 ? "try" : "tries"} in ${duration(Date.now() - stepStart)}`);
  }

  log(`finished in ${duration(Date.now() - startedAt)}${stopping ? " (stopped by you)" : ""}`);
  for (const r of results) console.log(`  ${r.ok ? "✓" : "✗"} ${r.name.padEnd(13)} ${r.attempts} ${r.attempts === 1 ? "try" : "tries"}, ${duration(r.took)}`);
  if (stopping || results.some((r) => !r.ok) || results.length < steps.length) process.exitCode = 1;
}

await main();
