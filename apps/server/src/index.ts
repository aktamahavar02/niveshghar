import { createContext } from "@niveshghar/api/context";
import { appRouter } from "@niveshghar/api/routers/index";
import { auth } from "@niveshghar/auth";
import { closeDb, verifyDbConnection } from "@niveshghar/db";
import { env } from "@niveshghar/env/server";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";

const PORT = 3000;

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.all("/api/auth{/*path}", toNodeHandler(auth));

app.use(
  "/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
  }),
);

app.use(express.json());

app.get("/", (_req, res) => {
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

start();
