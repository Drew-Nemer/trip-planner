import { defineConfig, devices } from "@playwright/test";

// The walk picks days next month by this clock, and the pages by the one below.
process.env.TZ = "America/New_York";

// Not 3000, so the walk can never land in a dev server that is open on the
// hosted database.
const PORT = 3100;
const HTTPS_PORT = 3143;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // A busy machine may be slow. What counts here is taps, not seconds.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  use: {
    actionTimeout: 30_000,
    baseURL: `http://localhost:${PORT}`,
    locale: "en-US",
    timezoneId: "America/New_York",
    // Vercel says where a visitor is. "Today" depends on it.
    extraHTTPHeaders: { "x-vercel-ip-timezone": "America/New_York" },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "phone",
      use: { ...devices["iPhone 14"], browserName: "chromium" },
    },
    // The engine inside Safari, the closest a test gets to a real iPhone.
    // It gets https, like the real app: it keeps no secure cookie without.
    {
      name: "iphone",
      use: {
        ...devices["iPhone 14"],
        baseURL: `https://localhost:${HTTPS_PORT}`,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: "computer",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: "e2e/serve.sh",
    env: { PORT: String(PORT), HTTPS_PORT: String(HTTPS_PORT) },
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
  },
});
