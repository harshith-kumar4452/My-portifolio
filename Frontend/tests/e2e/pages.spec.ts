import { expect, test } from "@playwright/test";

const CASE_STUDIES = ["maarg", "wanderly", "agrichain", "gensathi", "learning-hub", "knowledge-assistant", "campus-pocket", "campus-vehicle"];

test("every picture exists, whatever the image cache says", async ({ request }) => {
  const files = new Set<string>();
  for (const path of ["/", ...CASE_STUDIES.map((s) => `/projects/${s}`)]) {
    const html = await (await request.get(path)).text();
    for (const m of html.matchAll(/\/_next\/image\?url=([^&"\s]+)/g)) files.add(decodeURIComponent(m[1]));
    for (const m of html.matchAll(/<img[^>]+src="(\/(?!_next\/image)[^"]+)"/g)) files.add(m[1]);
  }
  expect(files.size).toBeGreaterThan(6);
  for (const file of files) {
    const res = await request.get(file, { maxRedirects: 0 });
    expect(res.status(), file).toBe(200);
    expect(res.headers()["content-type"], file).toContain("image/");
    // A width nobody has asked for yet, so the picture has to be made now.
    const fresh = await request.get(`/_next/image?url=${encodeURIComponent(file)}&w=256&q=75`);
    expect(fresh.status(), `${file} resized`).toBe(200);
  }
});

test("legacy JPEG addresses lead to WebP files", async ({ request }) => {
  for (const path of ["/work/maarg-home", "/assets/img/harshith", "/assets/img/share", "/workspace/still"]) {
    const result = await request.get(path + ".jpg");
    expect(result.url()).toMatch(/\.webp$/);
    expect(result.headers()["content-type"]).toContain("image/webp");
  }
});

test("old addresses still lead somewhere", async ({ request }) => {
  for (const [from, to] of [["/work/maarg", "/projects/maarg"], ["/about", "/#about"], ["/contact", "/#contact"]]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(307);
    expect(res.headers().location, from).toContain(to);
  }
});

for (const slug of CASE_STUDIES.slice(5)) {
  test(slug + " opens from the index with an interactive drawing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projects");
    await page.locator("#project-" + slug + " h2 a").click();
    await expect(page).toHaveURL(new RegExp("/projects/" + slug + "$"));
    await expect(page.locator("[data-node]:visible")).toHaveCount(4);
    await page.locator("[data-node]:visible").last().click();
    await expect(page.locator(".plan-note:visible")).toBeVisible();
  });
}

test("browser policies preserve Studio previews and microphone access", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(headers["permissions-policy"]).toContain("microphone=(self)");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
});

test("the mobile menu gives focus back on Escape and closes at desktop size", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/projects");
  const menu = page.locator(".menu-button");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#menu a").first()).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 1100, height: 700 });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("a constrained phone gets the room picture without downloading the scene", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.addInitScript(() => Object.defineProperty(navigator, "hardwareConcurrency", { value: 2 }));
  const files: string[] = [];
  page.on("request", req => files.push(req.url()));
  await page.goto("/");
  await expect(page.locator(".voice-invite")).toBeVisible();
  await expect(page.locator(".room")).toHaveCSS("background-image", /still\.webp/);
  await page.waitForTimeout(3000);
  expect(files.some(f => f.includes(".glb"))).toBe(false);
  const dock = await page.locator(".dock-face").boundingBox();
  const menu = await page.locator(".menu-button").boundingBox();
  expect(menu!.x + menu!.width).toBeLessThanOrEqual(dock!.x);
});
