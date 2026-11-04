/** The only place that talks to gujrera.gujarat.gov.in. Used by the server and the bulk fetch scripts. */
export const BASE = "https://gujrera.gujarat.gov.in/";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:159.0) Gecko/20100101 Firefox/159.0",
  Accept: "application/json, text/plain, */*",
  "Content-Type": "application/json",
  Origin: "https://gujrera.gujarat.gov.in",
  Referer: "https://gujrera.gujarat.gov.in/",
};

async function call<T>(path: string, init: RequestInit, attempts: number): Promise<T | null> {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(BASE + path, { ...init, headers: HEADERS, signal: AbortSignal.timeout(20_000) });
      if (res.status >= 500 || res.status === 404) return null; // "No value present": project has no such data
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (e) {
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
