import { expect, test } from "@playwright/test";

test("the local clock ticks and the theme follows the visitor across pages", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("hk-theme")) localStorage.setItem("hk-theme", "dark"); });
  await page.goto("/privacy");
  const time = page.locator(".local-time");
  await expect(time).toHaveText(/^\d\d:\d\d:\d\d$/);
  const first = await time.textContent();
  await expect(time).not.toHaveText(first!);
  await expect.poll(() => time.evaluate(el => el.textContent === new Date().toLocaleTimeString("en-GB"))).toBe(true);
  const root = page.locator("html");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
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
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(root).toHaveCSS("background-color", "rgb(16, 17, 18)");
});
