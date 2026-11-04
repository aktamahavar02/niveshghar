import { expo } from "@better-auth/expo";
import { createDb } from "@niveshghar/db";
import * as schema from "@niveshghar/db/schema/auth";
import { env } from "@niveshghar/env/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export function createAuth() {
  const db = createDb();

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",

      schema: schema,
    }),
    trustedOrigins: [
      env.CORS_ORIGIN,

      "niveshghar://",
      "exp://",
      "http://localhost:8081",
      // The local web app. Without this, login and profile edits fail locally with "Invalid origin".
      ...(env.NODE_ENV === "production" ? [] : ["http://localhost:3001", "http://127.0.0.1:3001"]),
    ],
    emailAndPassword: {
      enabled: true,
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
        httpOnly: true,
      },
    },
    plugins: [expo()],
  });
}

export const auth = createAuth();
