/** Keeps a long bulk script going when a database connection drops. Scripts only: the apps do not use this. */
type Listens = { on(event: string, listener: (arg: never) => void): unknown };

/**
 * pg emits an error when a connection drops, and with no listener Node exits the whole process. The pool covers
 * only idle connections, so each one needs its own for when it is in use: then the running query fails as well,
 * and `withDbRetry` deals with it. Call this before the first query, because it only reaches new connections.
 */
export function guardDbConnections(pool: Listens) {
  pool.on("connect", (connection: Listens) => {
    connection.on("error", (error: Error) => console.error(`[db] connection error: ${error.message}`));
  });
}

const CONNECTION_ERROR_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "ENOTFOUND",
  "EAI_AGAIN",
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
]);
const CONNECTION_ERROR_TEXT = /connection terminated|not queryable|connection timeout|socket hang up/i;

/** True when the connection failed, not the statement. Looks through wrappers such as Drizzle's query error. */
export function isConnectionError(error: unknown): boolean {
  for (let e = error as { code?: unknown; message?: unknown; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    const code = String(e.code ?? "");
    if (CONNECTION_ERROR_CODES.has(code) || code.startsWith("ERR_SSL") || code.startsWith("08")) return true;
    if (CONNECTION_ERROR_TEXT.test(String(e.message ?? ""))) return true;
  }
  return false;
}

const ATTEMPTS = 4;
const BASE_WAIT_MS = 1000;

/**
 * Runs `work` again if the database connection fails, waiting longer each time. Any other error is thrown straight
 * away. `work` may run more than once, even after a commit whose reply was lost, so it must be safe to repeat.
 */
export async function withDbRetry<T>(work: () => Promise<T>, attempts = ATTEMPTS): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt >= attempts || !isConnectionError(error)) throw error;
      const wait = BASE_WAIT_MS * 2 ** (attempt - 1);
      console.warn(`[db] connection failed, retrying in ${wait / 1000}s (attempt ${attempt + 1} of ${attempts})`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
