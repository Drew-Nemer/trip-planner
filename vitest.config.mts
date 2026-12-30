import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // The browser walks in e2e run with Playwright.
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
