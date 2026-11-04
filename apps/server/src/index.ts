import { createContext } from "@niveshghar/api/context";
import { appRouter } from "@niveshghar/api/routers/index";
import { auth } from "@niveshghar/auth";
import { closeDb, verifyDbConnection } from "@niveshghar/db";
import { env } from "@niveshghar/env/server";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { toNodeHandler } from "better-auth/node";
import { pathToFileURL } from "node:url";

import compression from "compression";
import cors from "cors";
import express, { type Express } from "express";

const PORT = 3000;

const app: Express = express();

app.use(
  cors({
    // Outside production, also allow the local web app (localhost / 127.0.0.1 on any port).
    origin: (origin, callback) => {
      const local =
        env.NODE_ENV !== "production" &&
        !!origin &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      callback(null, local ? origin : env.CORS_ORIGIN);
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

// tRPC responses are large JSON (the map sends thousands of projects): gzip them.
app.use(compression());

app.all("/api/auth{/*path}", toNodeHandler(auth));

// On Vercel the request can arrive with or without the /api prefix (the path-strip transform in
// vercel.json is not applied reliably), so serve tRPC on both.
app.use(
  ["/trpc", "/api/trpc"],
  createExpressMiddleware({
    router: appRouter,
    createContext,
  }),
);

app.use(express.json());

app.get(["/", "/api"], (_req, res) => {
  res.status(200).send("OK");
});

async function start() {
  try {
    await verifyDbConnection();
    console.log("Database connection established");
  } catch (error) {
    console.error("Failed to connect to the database. Server not started.");
    console.error(error);
    await closeDb().catch(() => {});
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

// Only bind a port when this file is the process entrypoint (tsx in dev,
// `node dist/index.mjs` in a long-lived deploy). Vercel's Express builder
// imports the module instead and drives the default export per request, where
// listening on a port and exiting the process both abort the invocation.
const isEntrypoint = process.argv[1]
  ? import.meta.url === pathToFileURL(process.argv[1]).href
  : false;

if (isEntrypoint) {
  start();
}

// The Vercel builder requires a function or http server here, or the function
// fails with "Invalid export found in module".
export default app;
