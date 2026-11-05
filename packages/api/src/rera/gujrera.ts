/**
 * The only place that talks to gujrera.gujarat.gov.in. Runs in a signed-in user's browser and in the bulk
 * fetch scripts. Never on the deployed server: GujRERA drops connections from Vercel's network.
 */
export const BASE = "https://gujrera.gujarat.gov.in/";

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
const BLOCK_MS = 5 * 60 * 1000;
export const gujreraBlocked = () => Date.now() < blockedUntil;

async function call<T>(path: string, init: RequestInit, attempts: number): Promise<T | null> {
  if (gujreraBlocked()) return null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(BASE + path, { ...init, headers: headersFor(init.method ?? "GET"), signal: AbortSignal.timeout(20_000) });
      if (res.status >= 500 || res.status === 404) return null; // "No value present": project has no such data
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as T;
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
        return null;
      }
      if (i === attempts - 1) {
        // Node's fetch hides the real reason in `cause` (ETIMEDOUT, ECONNRESET, ENOTFOUND, ...).
        const cause = (e as { cause?: { code?: string; message?: string } }).cause;
        console.warn(`[gujrera] failed ${path}: ${(e as Error).message}${cause ? ` (${cause.code ?? cause.message})` : ""}`);
        return null;
      }
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  return null;
}

export const gget = <T = any>(path: string, attempts = 3) => call<T>(path, { method: "GET" }, attempts);
export const gpost = <T = any>(path: string, body: unknown, attempts = 3) =>
  call<T>(path, { method: "POST", body: JSON.stringify(body) }, attempts);
