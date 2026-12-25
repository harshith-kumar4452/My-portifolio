import { expect, test, type Page } from "@playwright/test";

/** Opens a page without the opening titles or the character, and notes what it downloads and what breaks. */
async function visit(page: Page, path: string) {
  await page.addInitScript(() => {
    sessionStorage.setItem("hk-intro", "1");
    localStorage.setItem("hk-mini", JSON.stringify({ hidden: true }));
  });
  const errors: string[] = [], engine: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (r.url().endsWith(".wasm")) engine.push(r.url()); });
  await page.goto(path);
  return { errors, engine };
}

/** The demos arrive already drawn, a moment before they can be used. Tries again until they can. */
const whenAlive = (steps: () => Promise<void>) => expect(steps).toPass({ timeout: 15_000 });

const toSkills = (page: Page) => page.evaluate(() => document.getElementById("stack")!.scrollIntoView({ behavior: "instant" }));
const detail = (page: Page) => page.locator(".skill-detail");

test.describe("skills", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("on a large screen, groups line up and lead to projects", async ({ page }) => {
    const { errors } = await visit(page, "/");
    await toSkills(page);
    await expect(page.locator(".skills[data-ready]")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Databases" }).click();
    await expect(page.locator(".skill-group:visible > ul > li")).toHaveCount(6);
    await page.locator(".skill-group:visible > ul").getByRole("button", { name: "Supabase" }).click();
    await expect(detail(page).getByRole("heading", { name: "Supabase" })).toBeVisible();
    await detail(page).getByRole("link", { name: "Wanderly" }).click();
    await expect(page).toHaveURL(/\/projects\/wanderly$/);
    expect(errors).toEqual([]);
  });

  test("a ball in the pile can be thrown, and a click on one explains it", async ({ page }) => {
    await visit(page, "/");
    await toSkills(page);
    await expect(page.locator(".skills[data-ready]")).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(3500);
    const stage = page.locator(".skill-stage");
    await stage.evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    await page.waitForTimeout(400);
    const box = (await stage.boundingBox())!;
    const floor = box.y + box.height - 45;
    const find = async () => {
      for (let x = 260; x < 1200; x += 30) {
        await page.mouse.move(x, floor);
        await page.waitForTimeout(40);
        if ((await stage.getAttribute("data-hover")) !== null) return x;
      }
      throw new Error("no ball found");
    };
    // A ball that is still rolling can slip out from under the pointer, so reach for another one, as a person would.
    await expect(async () => {
      await page.mouse.up();
      const x = await find();
      await expect(page.locator(".skill-name")).toBeVisible({ timeout: 500 });
      await page.mouse.down();
      await page.mouse.move(x + 80, box.y + 330, { steps: 12 });
      await expect(stage).toHaveAttribute("data-held", "", { timeout: 500 });
    }).toPass({ timeout: 20_000 });
    await page.mouse.up();
    await expect(stage).not.toHaveAttribute("data-held", "");
    await expect(detail(page)).toHaveCount(0); // throwing is not choosing
    await page.waitForTimeout(1500);
    await expect(async () => {
      await page.mouse.click(await find(), floor);
      await expect(detail(page)).toBeVisible({ timeout: 800 });
    }).toPass({ timeout: 20_000 });
  });

  test("on a phone it is a plain list until the visitor asks for 3D", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const { engine, errors } = await visit(page, "/");
    await toSkills(page);
    await page.getByRole("button", { name: "Python" }).tap();
    await expect(detail(page).getByRole("link", { name: "Maarg" })).toBeVisible();
    await page.waitForTimeout(800);
    expect(engine, "nothing heavy is fetched unasked").toEqual([]);
    await page.getByRole("button", { name: "Play with these in 3D" }).tap();
    await expect(page.locator(".skills[data-ready]")).toBeVisible({ timeout: 20_000 });
    expect(engine).toHaveLength(1);
    expect(errors).toEqual([]);
    await context.close();
  });

  test("with reduced motion it stays a list that works from the keyboard", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const { engine } = await visit(page, "/");
    await toSkills(page);
    await expect(page.getByRole("button", { name: "Play with these in 3D" })).toHaveCount(0);
    await page.getByRole("button", { name: "Python" }).focus();
    await page.keyboard.press("Enter");
    await expect(detail(page).getByRole("heading", { name: "Python" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(detail(page)).toHaveCount(0);
    expect(engine).toEqual([]);
    await context.close();
  });

  test("if the physics engine cannot load, the list takes over", async ({ page }) => {
    await page.route("**/*.wasm", (r) => r.abort());
    await visit(page, "/");
    await toSkills(page);
    await expect(page.locator(".skills:not([data-play])")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".skill-group:visible")).toHaveCount(6);
  });

});

test("every menu link stops with the heading in clear view", async ({ page }) => {
  await visit(page, "/");
  const links = page.locator(".nav nav a"), header = (await page.locator(".nav").boundingBox())!;
  for (const link of await links.all()) {
    const id = (await link.getAttribute("href"))!.split("#")[1];
    const heading = page.locator(`#${id} h2`).first(), top = async () => (await heading.boundingBox())!.y;
    await link.click();
    await expect.poll(top, { message: `${id} arrives`, timeout: 10_000 }).toBeLessThan(500);
    await page.waitForTimeout(1200); // and stays there
    expect(await top(), id).toBeGreaterThan(header.y + header.height + 12);
    expect(await top(), id).toBeLessThan(500);
  }
});

test.describe("projects", () => {
  test("can be filtered by type and technology, and the filter is in the address", async ({ page }) => {
    await visit(page, "/projects");
    const count = page.getByRole("status"), rows = page.locator(".rows > li");
    await expect(count).toHaveText("8 of 8 projects");
    await page.getByRole("button", { name: "AI", exact: true }).click();
    await expect(page).toHaveURL(/type=AI/);
    const some = await rows.count();
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(8);
    await page.getByRole("button", { name: "Show all" }).click();
    await expect(rows).toHaveCount(8);

    await page.goto("/projects?tech=Solidity");
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("AgriChain");
    await page.getByRole("link", { name: "Read the AgriChain case study" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("AgriChain");
    await page.getByRole("link", { name: "All projects" }).click();
    await expect(page).toHaveURL(/\/projects$/);
  });

  test("a case study leads on to the next one", async ({ page }) => {
    await visit(page, "/projects/maarg");
    await page.getByRole("link", { name: /Next project/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wanderly");
  });

  test("Maarg: moving a deadline changes the price", async ({ page }) => {
    await visit(page, "/projects/maarg");
    const price = page.locator(".demo-result");
    await expect(price).toContainText("₹453");
    await whenAlive(async () => {
      await page.getByRole("slider", { name: "Deadline" }).press("Home");
      await page.getByRole("slider", { name: "Deadline" }).press("End");
      await expect(price).toContainText("Hot", { timeout: 500 });
    });
    await page.getByRole("radio", { name: "Fairness" }).check({ force: true });
    await expect(price).not.toContainText("₹453");
  });

  test("GenSathi: the pin moves by keyboard and finds the earlier report", async ({ page }) => {
    await visit(page, "/projects/gensathi");
    const verdict = page.locator(".demo-verdict"), pin = page.getByRole("button", { name: /Your report/ });
    await expect(verdict).toContainText("Nothing open within 150 metres");
    await pin.focus();
    for (let i = 0; i < 12 && !(await verdict.innerText()).includes("same problem"); i++) { await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowDown"); }
    await expect(verdict).toContainText("Is it the same problem?");
  });

  test("AgriChain: one changed kilogram breaks the match, and it can be put back", async ({ page }) => {
    await visit(page, "/projects/agrichain");
    const verdict = page.locator(".demo-verdict");
    await expect(verdict).toContainText("match");
    await whenAlive(async () => {
      await page.getByLabel("Quantity, in kg").fill("500");
      await page.getByLabel("Quantity, in kg").fill("501");
      await expect(verdict).toContainText("do not match", { timeout: 500 });
    });
    await page.getByRole("button", { name: "Put it back" }).click();
    await expect(verdict).toContainText("The fingerprints match.");
  });

  test("Wanderly: answers come from the guide, and it says when it has none", async ({ page }) => {
    await visit(page, "/projects/wanderly");
    const trace = page.locator(".demo-trace");
    await whenAlive(async () => {
      await page.getByLabel("Ask about a trip in India").fill("where can I see tigers");
      await page.keyboard.press("Enter");
      await expect(trace).toContainText("Ranthambore", { timeout: 500 });
    });
    await page.getByRole("button", { name: "pizza in New York" }).click();
    await expect(trace).not.toContainText("Ranthambore");
  });

  test("no page is wider than a small phone", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    for (const path of ["/", "/projects", "/projects/maarg", "/projects/wanderly", "/projects/agrichain", "/projects/gensathi"]) {
      await visit(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    }
    await context.close();
  });
});
