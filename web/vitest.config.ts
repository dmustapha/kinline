// File: web/vitest.config.ts
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": resolve(here, "."),
      "@shared": resolve(here, "../shared"),
      "@adapters": resolve(here, "../adapters"),
    },
  },
  test: { include: ["test/**/*.test.ts", "features/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
});
