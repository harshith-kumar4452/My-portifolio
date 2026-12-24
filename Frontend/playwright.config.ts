import { defineConfig } from "@playwright/test";

const port = Number(process.env.PORT ?? 4300);

/** Runs against a production build. Uses the Chrome already on this machine, or Playwright's own in CI. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: true,
  workers: process.env.CI ? 1 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    channel: process.env.CI ? undefined : "chrome",
    launchOptions: { args: process.env.CI ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--ignore-gpu-blocklist"] },
  },
  webServer: { command: `npm run start -- -p ${port}`, port, reuseExistingServer: true },
});
