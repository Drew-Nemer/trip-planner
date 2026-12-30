import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Which copy of the app is scored: this one, or another commit beside it. */
const src =
  process.env.EVAL_SRC ?? fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": src } },
  test: { include: ["evals/**/*.eval.ts"], disableConsoleIntercept: true },
});
