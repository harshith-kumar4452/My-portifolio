import { expect, test, type ElementHandle, type Page } from "@playwright/test";

const SCREENS = [
  { name: "desktop", viewport: { width: 1440, height: 900 } },
  { name: "tablet", viewport: { width: 820, height: 1180 }, hasTouch: true },
  { name: "phone", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
];
const STOPS = ["home", "about", "leadership", "achievements", "stack", "education", "contact"];

const stage = (page: Page) => page.locator(".mini-stage");

/** He comes out when his window is opened, and not before. */
async function call(page: Page) {
  await expect(async () => {
    const dock = page.getByRole("button", { name: /^Ask me/ });
    if (await dock.isVisible()) await dock.click({ timeout: 1000 });
    await expect(page.getByRole("button", { name: "Close the guide" })).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
}
const here = (page: Page) => expect(stage(page)).toHaveAttribute("data-shown", "true", { timeout: 20_000 });

async function open(page: Page, path = "/") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  return errors;
}

/** How often his model has been fetched. The room on the home page needs it once for itself, so tests compare with that. */
function fetches(page: Page) {
  let n = 0;
  page.on("request", (r) => { if (r.url().endsWith(".glb.gz")) n++; });
  return () => n;
}
const furnished = (page: Page) => expect(page.locator(".room[data-ready]")).toHaveCount(1, { timeout: 30_000 });

/** Opens his window and the controls in it. */
async function controls(page: Page) {
  await expect(async () => {
    const dock = page.getByRole("button", { name: /^Ask me/ });
    if (await dock.isVisible()) await dock.click({ timeout: 1000 });
    await expect(page.getByRole("button", { name: "Mini Harshith controls" })).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
  await page.getByRole("button", { name: "Mini Harshith controls" }).click();
}

/** Measured separately from the site's own placement code: his outline against every visible word and control. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const outline = document.querySelector(".mini-touch")?.getBoundingClientRect();
    if (!outline) return { shown: false, over: [] as string[], blocked: [] as string[] };
    const me = { l: outline.left + 6, r: outline.right - 6, t: outline.top + 6, b: outline.bottom - 2 };
    const hit = (r: DOMRect) => r.width > 1 && r.left < me.r && r.right > me.l && r.top < me.b && r.bottom > me.t;
    const over: string[] = [];
    const words = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (words.nextNode()) {
      const node = words.currentNode;
      if (!node.textContent?.trim() || node.parentElement?.closest(".sr-only, [aria-hidden=true]")) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(hit)) over.push(node.textContent.trim().slice(0, 40));
    }
    const blocked: string[] = [];
    document.querySelectorAll<HTMLElement>("main a, main button, main input, main textarea").forEach((el) => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (y < 70 || y > innerHeight || !r.width) return;
      const top = document.elementFromPoint(x, y);
      if (top?.closest(".mini")) blocked.push(el.textContent!.trim());
    });
    return { shown: true, over, blocked };
  });

for (const screen of SCREENS) {
  const { name, ...device } = screen;
  test(`stays clear of everything on a ${name}`, async ({ browser }) => {
    const page = await (await browser.newContext(device)).newPage();
    const errors = await open(page);
    await expect(stage(page)).toHaveCount(0);
    await call(page); await here(page);
    let seen = 0;
    for (const id of STOPS) {
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant", block: "start" }), id);
      await page.waitForTimeout(1100);
      // On his feet, wherever he decided to go. Flying past is allowed.
      await expect.poll(async () => stage(page).getAttribute("data-mood"), { timeout: 9000 }).not.toMatch(/flying|walking|running/);
      const result = await covered(page);
      if (result.shown) seen++;
      expect(result.over, `${id}: words behind him`).toEqual([]);
      expect(result.blocked, `${id}: controls behind him`).toEqual([]);
    }
    expect(seen).toBeGreaterThanOrEqual(name === "phone" ? 3 : 5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("leaves his room for his window, and goes back to it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await open(page);
  // The button above his head is only there while he is.
  const him = page.getByRole("button", { name: "Ask Mini Harshith" });
  await expect(him).toBeVisible({ timeout: 30_000 });
  await him.click(); await here(page);
  await expect(him).toBeHidden();
  await expect(stage(page)).toHaveAttribute("data-mood", "resting", { timeout: 15_000 });
  const feet = await page.locator(".mini-touch").evaluate((el) => el.getBoundingClientRect().bottom);
  const edge = await page.locator(".guide").evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(feet - edge), "he stands on his window").toBeLessThan(8);
  await page.getByRole("button", { name: "Close the guide" }).click();
  await expect(him).toBeVisible();
  expect(errors).toEqual([]);
});

test("keeps himself busy", async ({ page }) => {
  test.setTimeout(100_000);
  await open(page); await call(page); await here(page);
  // Noted by the page itself, so that a slow computer misses none of them.
  const moods = await stage(page).evaluateHandle((el: HTMLElement) => {
    const seen: string[] = [];
    new MutationObserver(() => seen.push(el.dataset.mood!)).observe(el, { attributeFilter: ["data-mood"] });
    return seen;
  });
  // Nobody asked him to. Arriving and saying hello do not count, and neither do the quiet things he does while standing.
  await expect.poll(() => moods.evaluate((seen) => seen.filter((m) => /walking|football|exploring|celebrating|thinking/.test(m)).length), { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
});

test("stays still when asked", async ({ page }) => {
  await open(page); await call(page); await here(page);
  await controls(page);
  await page.getByRole("button", { name: "Keep him still" }).click();
  await expect(stage(page)).toHaveAttribute("data-mood", "resting", { timeout: 9000 });
  for (let i = 0; i < 28; i++) {
    expect(await stage(page).getAttribute("data-mood")).toBe("resting");
    await page.waitForTimeout(500);
  }
});

test("can be hidden for good and brought back", async ({ page }) => {
  const fetched = fetches(page);
  await open(page); await call(page); await here(page);
  await controls(page);
  await page.getByRole("button", { name: "Hide him" }).click();
  await expect(stage(page)).toHaveCount(0);
  await page.reload();
  await furnished(page);
  const before = fetched();
  await call(page);
  await page.waitForTimeout(2500);
  await expect(stage(page)).toHaveCount(0);
  expect(fetched()).toBe(before);
  await controls(page);
  await page.getByRole("button", { name: "Bring him back" }).click();
  await expect(stage(page)).toHaveAttribute("data-shown", "true", { timeout: 20_000 });
});

test("follows the visitor to a case study without loading again", async ({ page }) => {
  const fetched = fetches(page), errors = await open(page);
  await furnished(page); await call(page); await here(page);
  const before = fetched();
  await page.locator(".show").evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "start" }));
  await expect(page.locator(".show-rail > [data-now] h3")).toHaveText("Maarg");
  // With the mouse, as people do: Playwright's own click would first scroll the wall out of its place.
  await expect(async () => {
    const link = (await page.getByRole("link", { name: "Read the Maarg case study" }).boundingBox({ timeout: 1000 }))!;
    await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
    await page.waitForURL("**/projects/maarg", { timeout: 2500 });
  }).toPass({ timeout: 20_000 });
  await page.waitForTimeout(4500);
  expect((await covered(page)).over).toEqual([]);
  expect(fetched()).toBe(before);
  expect(errors).toEqual([]);
});

test("comes back when the graphics card drops him", async ({ page }) => {
  await open(page); await furnished(page);
  const fetched = fetches(page);
  await call(page); await here(page);
  const first = (await page.locator(".mini-stage canvas").elementHandle()) as ElementHandle<HTMLCanvasElement>;
  await first.evaluate((c) => c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(stage(page)).toHaveAttribute("data-shown", "false");
  await here(page);
  expect(await first.evaluate((c) => c.isConnected), "he has a new surface").toBe(false);
  expect(fetched(), "and is not fetched again").toBe(0);
});

test("can be picked up and put down", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page); await call(page); await here(page);
  await expect(stage(page)).toHaveAttribute("data-mood", "resting", { timeout: 12_000 });
  const from = (await page.locator(".mini-touch").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 60);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y - 160, { steps: 12 });
  await page.waitForTimeout(300);
  const held = (await page.locator(".mini-touch").boundingBox())!;
  expect(Math.hypot(held.x - from.x, held.y - from.y)).toBeGreaterThan(80);
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute("data-mood", "resting", { timeout: 9000 });
  expect((await covered(page)).over).toEqual([]);
});

test("goes when his window is closed, and stays away when motion is reduced", async ({ page, browser }) => {
  await open(page); await call(page); await here(page);
  await page.getByRole("button", { name: "Close the guide" }).click();
  await expect(stage(page)).toHaveCount(0);

  const calm = await (await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } })).newPage();
  const fetched = fetches(calm);
  await open(calm); await furnished(calm);
  const before = fetched(); // for the still pictures of the room
  await call(calm);
  await calm.waitForTimeout(2000);
  await expect(stage(calm)).toHaveAttribute("data-shown", "false");
  expect(fetched()).toBe(before);
  await calm.context().close();
});
