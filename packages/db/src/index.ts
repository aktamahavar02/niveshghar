import { env } from "@niveshghar/env/server";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "./schema";

export function createDb() {
  const client = drizzle(env.DATABASE_URL, { schema });
  // pg emits this when an idle connection drops. The pool replaces that connection on its own,
  // but with no listener Node treats the event as uncaught and the whole process exits.
  client.$client.on("error", (error) => console.error("[db] idle connection error:", error.message));
  return client;
}

export const db = createDb();

/** Runs a trivial query to verify the pool can reach the database. Throws on failure. */
export async function verifyDbConnection(client = db) {
  await client.execute(sql`select 1`);
}

/** Closes the underlying pg pool so the process can exit cleanly. */
export async function closeDb(client = db) {
  await client.$client.end();
}
