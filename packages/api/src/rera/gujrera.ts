/**
 * The only place that talks to gujrera.gujarat.gov.in. Runs in a signed-in user's browser or phone app and in
 * the bulk fetch scripts. Never on the deployed server: GujRERA drops connections from Vercel's network.
 */
export const BASE = "https://gujrera.gujarat.gov.in/";

/** True in browsers and in React Native (which defines `window`); both get the minimal headers below. */
const inBrowser = typeof window !== "undefined";

/** Browsers refuse to set most of these, and non-safelisted headers would force a preflight on every GET. */
function headersFor(method: string): Record<string, string> {
  if (inBrowser) return method === "POST" ? { "Content-Type": "application/json" } : {};
  return {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:159.0) Gecko/20100101 Firefox/159.0",
    Accept: "application/json, text/plain, */*",
    "Content-Type": "application/json",
    Origin: "https://gujrera.gujarat.gov.in",
    Referer: "https://gujrera.gujarat.gov.in/",
  };
}

/**
 * After a TCP connect timeout, GujRERA is unreachable from this network (it can drop traffic from cloud
 * IP ranges). Skip further calls for a few minutes instead of making each request wait ~30s to fail.
 */
let blockedUntil = 0;

/** Sees every successful response. The bulk scripts use it to keep the raw JSON; the browser never sets it. */
type ResponseSink = (path: string, body: unknown, json: unknown) => void;
let sink: ResponseSink | null = null;
export const setResponseSink = (fn: ResponseSink | null) => {
  sink = fn;
};
/**
 * Answers requests instead of GujRERA, for re-reading saved responses (scripts/replay-gujrera-detail.ts).
 * Returns null for a response that was never saved, as GujRERA does for data a project lacks.
 */
type ResponseSource = (path: string, body: unknown) => unknown;
let source: ResponseSource | null = null;
export const setResponseSource = (fn: ResponseSource | null) => {
  source = fn;
};
const BLOCK_MS = 5 * 60 * 1000;
export const gujreraBlocked = () => Date.now() < blockedUntil;

/** Time spent waiting between retries, for the bulk scripts' progress lines. */
let retryWaitMs = 0;
export const totalRetryWaitMs = () => retryWaitMs;

/** Requests sent to GujRERA, each retry included, for the bulk scripts' progress lines. */
let apiCalls = 0;
export const totalApiCalls = () => apiCalls;

/**
 * Requests that came back null because GujRERA could not be reached or kept failing, not because a project
 * lacks the data (404/5xx). Bulk scripts read it to tell "nothing there" from "try again later".
 */
let failures = 0;
export const totalFailures = () => failures;

/** A ceiling on requests open at once, for the bulk scripts. A browser fetches one project and needs none. */
let maxInFlight = Number.POSITIVE_INFINITY;
let inFlight = 0;
const waiting: (() => void)[] = [];
export const setMaxInFlight = (n: number) => {
  maxInFlight = n;
};
async function acquire() {
  if (inFlight >= maxInFlight) await new Promise<void>((resolve) => waiting.push(resolve));
  else inFlight++;
}
function release() {
  // A waiting request takes over this slot, so the count stays the same.
  const next = waiting.shift();
  if (next) next();
  else inFlight--;
}

/** `AbortSignal.timeout` is missing on some runtimes (older React Native), so fall back to a controller. */
function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function call<T>(path: string, init: RequestInit, attempts: number): Promise<T | null> {
  if (source) return (source(path, init.body ? JSON.parse(String(init.body)) : undefined) as T | null) ?? null;
  if (gujreraBlocked()) {
    failures++;
    return null;
  }
  for (let i = 0; i < attempts; i++) {
    try {
      await acquire();
      let json: T;
      try {
        apiCalls++;
        const res = await fetch(BASE + path, { ...init, headers: headersFor(init.method ?? "GET"), signal: timeoutSignal(20_000) });
        if (res.status >= 500 || res.status === 404) return null; // "No value present": project has no such data
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        json = (await res.json()) as T;
      } finally {
        release();
      }
      try {
        sink?.(path, init.body ? JSON.parse(String(init.body)) : undefined, json);
      } catch (e) {
        console.warn(`[gujrera] could not archive ${path}: ${(e as Error).message}`);
      }
      return json;
    } catch (e) {
      const code = (e as { cause?: { code?: string } }).cause?.code;
      if (code === "UND_ERR_CONNECT_TIMEOUT") {
        if (!gujreraBlocked()) console.warn(`[gujrera] unreachable (connect timeout), pausing calls for 5 min`);
        blockedUntil = Date.now() + BLOCK_MS;
        failures++;
        return null;
      }
      if (i === attempts - 1) {
        failures++;
        // Node's fetch hides the real reason in `cause` (ETIMEDOUT, ECONNRESET, ENOTFOUND, ...).
        const cause = (e as { cause?: { code?: string; message?: string } }).cause;
        console.warn(`[gujrera] failed ${path}: ${(e as Error).message}${cause ? ` (${cause.code ?? cause.message})` : ""}`);
        return null;
      }
      const wait = 500 * (i + 1);
      retryWaitMs += wait;
      if (!inBrowser) console.warn(`[gujrera] retrying ${path} in ${wait / 1000}s (attempt ${i + 2} of ${attempts})`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  return null;
}

export const gget = <T = any>(path: string, attempts = 3) => call<T>(path, { method: "GET" }, attempts);
export const gpost = <T = any>(path: string, body: unknown, attempts = 3) =>
  call<T>(path, { method: "POST", body: JSON.stringify(body) }, attempts);
