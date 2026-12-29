import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Asia/Kolkata" });

test("the room follows local sunrise and sunset across pages without header controls", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hk-theme","dark"));
  await page.clock.install({time:new Date("2026-06-10T05:59:30+05:30")});
  await page.goto("/privacy");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme","dark");
  await expect(page.locator(".nav time, .theme-switch")).toHaveCount(0);
  await page.clock.fastForward(31000);
  await expect(root).toHaveCSS("background-color", "rgb(250, 248, 241)");
  await page.goto("/");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(21, 35, 29)");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 901, 1024, 1101, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const fits = await page.locator(".nav").evaluate(nav => {
      const items = [...nav.children, ...document.querySelectorAll(".dock")].filter(el => getComputedStyle(el).visibility === "visible")
        .map(el => el.getBoundingClientRect()).filter(r => r.width && r.top < nav.getBoundingClientRect().bottom).sort((a,b) => a.x - b.x);
      return items.every((r, i) => r.left >= 0 && r.right <= innerWidth && (!i || r.left >= items[i-1].right - 1));
    });
    expect(fits, `header at ${width}px`).toBe(true);
  }
  await page.clock.setSystemTime(new Date("2026-06-10T18:00:00+05:30"));
  await page.reload();
  await expect(root).toHaveCSS("background-color", "rgb(16, 17, 18)");
});
