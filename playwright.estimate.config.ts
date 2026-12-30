import { defineConfig, devices } from "@playwright/test";

// The client's page of an estimate, against a fake door of our own (tests/estimate/door.mjs).
// The site is built with made-up tracking ids, so that "nothing is tracked here" is tested on a
// site that does track elsewhere. Every request to another host is caught before it leaves.

const PORT = Number(process.env.PORT ?? 3950);
const DOOR_PORT = Number(process.env.DOOR_PORT ?? 3951);
// Always servers of its own: one that is already running may serve an older build.
const SITE = `http://localhost:${PORT}`;
const SECRET = "test-secret";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: "./tests/estimate",
  timeout: 40_000,
  fullyParallel: true,
  workers: 6,
  use: { baseURL: SITE },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...phone } },
    // Safari's engine, which most clients will have: the whole way to a yes.
    { name: "webkit", use: { ...devices["Desktop Safari"], ...phone }, testMatch: /(answers|kept|unsent|settle|copy|widths|foot|keyboard|work|life|light|sky|old|fits|headers|access|total|notice|looking|changed)\.spec/ },
  ],
  webServer: [
    {
      command: "node tests/estimate/door.mjs",
      url: `http://127.0.0.1:${DOOR_PORT}/control`,
      env: { DOOR_PORT: String(DOOR_PORT), ESTIMATE_PAGE_SECRET: SECRET },
      reuseExistingServer: false,
    },
    {
      command: `npm run build && npm run start -- -p ${PORT}`,
      url: SITE,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        ESTIMATE_PAGE_URL: `http://127.0.0.1:${DOOR_PORT}`,
        ESTIMATE_PAGE_SECRET: SECRET,
        NEXT_PUBLIC_POSTHOG_KEY: "phc_test",
        NEXT_PUBLIC_META_PIXEL_ID: "1234567890",
      },
    },
  ],
});
