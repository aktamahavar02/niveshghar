/**
 * Keeps the raw JSON of every GujRERA response under data/gujrera-raw/ (git-ignored), one file per
 * endpoint and id, overwritten by the latest fetch:
 *
 *   data/gujrera-raw/project_reg/public/getproject-details/1104.json
 *   data/gujrera-raw/project_reg/public/global-search/{"query":"bopal","startWith":0,"dataSize":25}.json
 *
 * Set GUJRERA_ARCHIVE=0 to turn it off. Used by the fetch scripts only, never by the server or browser.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../data/gujrera-raw");

/** Per-unit grid: it lists allottee names, which this project does not keep. */
const SKIP = ["formthree/public/get-inv-details-for-view"];

const safe = (s: string) => s.replace(/[^\w.,@=-]+/g, "_").slice(0, 120);

/** Where the response to a request is kept; null for requests that are never kept. */
export function archivePath(path: string, body: unknown): string | null {
  if (SKIP.some((p) => path.startsWith(p))) return null;
  const parts = path.split("/").map(decodeURIComponent).map(safe).filter(Boolean);
  const name = parts.pop() ?? "response";
  let file = name;
  if (body !== undefined) {
    const raw = JSON.stringify(body);
    // Short bodies stay readable in the name; long ones (lists of ids) are hashed.
    file = raw.length <= 60 ? `${name}__${safe(raw)}` : `${name}__${createHash("sha1").update(raw).digest("hex").slice(0, 12)}`;
  }
  const target = resolve(ROOT, ...parts, `${file}.json`);
  return target.startsWith(ROOT) ? target : null;
}

export function archive(path: string, body: unknown, json: unknown) {
  if (process.env.GUJRERA_ARCHIVE === "0") return;
  const target = archivePath(path, body);
  if (!target) return;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(json));
}
