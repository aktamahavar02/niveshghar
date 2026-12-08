/**
 * Keeps the raw JSON of every GujRERA response under data/gujrera-raw/ (git-ignored), one file per
 * endpoint and id, overwritten by the latest fetch:
 *
 *   data/gujrera-raw/project_reg/public/getproject-details/1104.json
 *   data/gujrera-raw/project_reg/public/global-search/{"query":"bopal","startWith":0,"dataSize":25}.json
 *
 * Unit grids are never kept; promoter track records keep only the fields the parser reads (no PAN, email or address).
 * Set GUJRERA_ARCHIVE=0 to turn it off. Used by the fetch scripts only, never by the server or browser.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../data/gujrera-raw");

/** Per-unit grid: it lists allottee names, which this project does not keep. */
const SKIP = ["formthree/public/get-inv-details-for-view"];

/**
 * Responses kept only in part. The promoter track record carries every partner's PAN, email and address, so
 * only the keys its parser reads (packages/api/src/rera/track-fetch.ts) are kept: a field GujRERA adds later is
 * dropped until the parser learns it, rather than written to disk unseen. Replay (`--replay`) still works.
 */
const KEEP: Record<string, Set<string>> = {
  "project_reg//promoter/profile": new Set([
    "associateType",
    "currentPromoter",
    "projectId",
    "projectName",
    "prdName",
    "projectRegNo",
    "prRegNo",
    "pmtrId",
    "assoPartnerPromoterName",
    "prmtrType",
    "pdate",
    "qeStatus",
    "qprSummary",
    "associatedComplaintCount",
    "pendingComplaints",
    "pendingChlnList",
  ]),
};

/** Each row of a list response, cut down to the kept keys. */
function keepOnly(json: unknown[], keys: Set<string>): unknown {
  return json.map((row) =>
    row && typeof row === "object" ? Object.fromEntries(Object.entries(row).filter(([k]) => keys.has(k))) : null,
  );
}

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
  const keep = Object.entries(KEEP).find(([p]) => path.startsWith(p))?.[1];
  // Not a list (an error body): keep the last good copy instead of overwriting it.
  if (keep && !Array.isArray(json)) return;
  writeFileSync(target, JSON.stringify(keep ? keepOnly(json as unknown[], keep) : json));
}
