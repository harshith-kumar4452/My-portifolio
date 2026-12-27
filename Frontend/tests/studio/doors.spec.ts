import { expect, noted, people, signIn, sql, state, test } from "./studio";

const PAGES = ["/admin", "/admin/profile", "/admin/projects", "/admin/projects/maarg", "/admin/media", "/admin/history", "/admin/visits", "/admin/messages", "/admin/avatar", "/admin/voice", "/admin/nothing-here"];

test("someone who is not signed in gets the sign-in page and nothing else", async ({ page, request }) => {
  for (const path of PAGES) {
    const r = await request.get(path, { maxRedirects: 0 });
    expect(r.status(), path).toBe(307);
    expect(r.headers().location, path).toMatch(/\/admin\/sign-in$/);
    expect(await r.text(), path).not.toContain("Maarg");
  }
  const door = await request.get("/admin/sign-in");
  expect(door.headers()["cache-control"]).toMatch(/no-store/);
  expect(await door.text()).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");

  const errors = noted(page);
  await page.goto("/admin/history");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Portfolio Studio" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a wrong password and someone else’s account are turned away", async ({ page, request }) => {
  await sql("truncate studio.limits");
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email address").fill(people.owner.email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#problem")).toHaveText("That email address and password do not go together.");

  await signIn(page, "stranger");
  await expect(page.locator("#problem")).toHaveText("This account does not own the Studio.");
  expect((await page.context().cookies()).filter((c) => /auth-token/.test(c.name))).toEqual([]);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  expect((await request.get("/admin", { maxRedirects: 0 })).status()).toBe(307);
});

test("the owner comes in, and out again", async ({ page }) => {
  await signIn(page, "owner");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  const session = (await page.context().cookies()).filter((c) => /auth-token/.test(c.name));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every((c) => c.httpOnly && c.sameSite === "Lax")).toBe(true); // out of reach of scripts
  await page.goto("/admin/sign-in"); // already in
  await expect(page).toHaveURL(/\/admin$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await page.goto("/admin/profile");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
});

test("nothing can be typed before the page is ready to keep it", async ({ browser, session }) => {
  const context = await browser.newContext({ storageState: session, javaScriptEnabled: false }), page = await context.newPage();
  await page.goto("/admin/profile");
  await expect(page.locator(".studio")).toHaveAttribute("inert", "");
  await expect(page.locator("#page input").first()).toBeVisible();
  await context.close();
});

test("the preview cookie alone shows nothing", async ({ desk, browser, baseURL }) => {
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("Only for the owner");
  await desk.getByRole("button", { name: "Preview" }).click();
  await expect(desk.frameLocator("iframe").getByRole("heading", { level: 1 })).toContainText("Only for the owner");

  const cookies = await desk.context().cookies(), pass = cookies.filter((c) => c.name === "__prerender_bypass");
  expect(pass).toHaveLength(1);
  const other = await browser.newContext({ baseURL });
  await other.addCookies(pass);
  const seen = await (await other.request.get("/")).text();
  expect(seen).not.toContain("Only for the owner");
  expect(await (await other.request.get("/api/guide")).text()).not.toContain("Only for the owner");
  await other.close();
});

test("a session that ends while typing does not lose what was typed", async ({ desk }) => {
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("Typed before the session ended");
  const context = desk.context(), cookies = await context.cookies();
  await context.clearCookies();
  await desk.getByRole("button", { name: "Save draft" }).click();
  await expect(desk.locator(".notice")).toContainText("You are signed out");
  await expect(desk.getByLabel("Headline", { exact: true })).toHaveValue("Typed before the session ended");
  await context.addCookies(cookies); // signed in again in another tab
  await desk.getByRole("button", { name: "Save draft" }).click();
  await expect(state(desk)).toContainText("1 change not published");
});
