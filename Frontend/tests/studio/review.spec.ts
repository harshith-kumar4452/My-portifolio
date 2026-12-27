import { mkdirSync, writeFileSync } from "node:fs";
import { test, expect } from "./studio";

const round = process.env.REVIEW;
const projects = ["maarg", "wanderly", "agrichain", "gensathi", "learning-hub", "knowledge-assistant", "campus-pocket", "campus-vehicle"];
const pages = ["", "projects", "privacy", ...projects.map(id => "projects/" + id), "missing-page", "admin/sign-in"];
const admin = ["", "messages", "visits", "profile", "projects", ...projects.map(id => "projects/" + id), "skills", "achievements", "resume", "media", "avatar", "voice", "guide", "website", "history"];

if (round && /^[\w-]+$/.test(round)) test("capture public pages and local owner screens", async ({ visitor, desk }) => {
  test.setTimeout(360000);
  const folder = "test-results-review/" + round;
  mkdirSync(folder, { recursive: true });
  for (const page of [visitor, desk]) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const slug of page === visitor ? pages : admin) {
      const path = (page === desk ? "/admin/" : "/") + slug;
      const file = folder + "/" + (path.slice(1).replaceAll("/", "-") || "home");
      await page.setViewportSize({ width: 1280, height: 800 });
      const response = await page.goto(path);
      expect(response?.status()).toBe(slug === "missing-page" ? 404 : 200);
      await expect(page.locator("[data-coming]")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      if (!slug && page === visitor) await page.locator(".room[data-ready]").waitFor({ timeout: 15000 }).catch(() => {});
      if (slug === "avatar") await page.getByLabel("Movement").selectOption("laptop");
      await page.waitForTimeout(slug === "avatar" || !slug ? 1200 : 150);
      const snapshot = await page.locator("body").ariaSnapshot();
      writeFileSync(file + ".txt", snapshot);
      const focus = [];
      for (let step = 0; step < 8; step++) {
        await page.keyboard.press("Tab");
        focus.push(await page.evaluate(() => document.activeElement?.outerHTML.split(">")[0].slice(0,120)));
      }
      writeFileSync(file + ".json", JSON.stringify(focus));
      await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0,0); });
      for (const width of [1280, 360]) {
        await page.setViewportSize({ width, height: 800 });
        await page.screenshot({ path: file + "-" + width + ".jpg", quality: 72, animations: "disabled" });
      }
    }
  }
});
