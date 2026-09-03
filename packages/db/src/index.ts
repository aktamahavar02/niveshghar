import { env } from "@niveshghar/env/server";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "./schema";

export function createDb() {
  return drizzle(env.DATABASE_URL, { schema });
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
