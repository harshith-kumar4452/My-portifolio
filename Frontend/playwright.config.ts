import { defineConfig } from "@playwright/test";

const CI = !!process.env.CI, site = Number(process.env.PORT ?? 4300), studio = site + 20;
/** Whatever is set up on this computer, tests never reach a real database, mailbox or paid service. */
const alone = { SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "", SUPABASE_SECRET_KEY: "", OPENAI_API_KEY: "", MONGODB_URI: "" };

/** Runs against a production build. Uses the Chrome already on this machine, or Playwright's own in CI. */
export default defineConfig({
  timeout: 60_000,
  fullyParallel: true,
  workers: CI ? 1 : 3,
  retries: CI ? 1 : 0,
  reporter: "list",
  use: {
    channel: CI ? undefined : "chrome",
    launchOptions: { args: CI ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--ignore-gpu-blocklist"] },
  },
  projects: [
    { name: "site", testDir: "tests/e2e", use: { baseURL: `http://localhost:${site}` } },
    // One after another: there is one draft, and they all work on it.
    { name: "studio", testDir: "tests/studio", workers: 1, use: { baseURL: `http://localhost:${studio}` } },
  ],
  webServer: [
    { command: `node node_modules/next/dist/bin/next start -p ${site}`, port: site, reuseExistingServer: true, env: alone },
    { command: "node supabase/local/studio.mjs start", port: studio, reuseExistingServer: true, env: { ...alone, PORT: String(studio) } },
  ],
});
