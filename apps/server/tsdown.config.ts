import { defineConfig } from "tsdown";

export default defineConfig({
  entry: "./src/index.ts",
  format: "esm",
  outDir: "./dist",
  clean: true,
  // Vercel's serverless bundle for this service does not reliably carry pnpm's
  // symlinked node_modules, so an externalised import fails at cold start with
  // ERR_MODULE_NOT_FOUND. Bundle every dependency into a self-contained entry.
  deps: {
    alwaysBundle: [/.*/],
  },
});
