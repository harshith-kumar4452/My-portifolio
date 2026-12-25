import { expect, field, known, notice, publish, save, signIn, sql, test, words } from "./studio";

test("sections move, hide and change their colour", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/website");
  const row = (name: string) => desk.locator("#f-sections > li", { has: desk.locator("summary strong", { hasText: new RegExp(`^${name}$`) }) });
  await row("Stack").getByRole("button", { name: "Move Stack up" }).click();
  await row("Stack").getByRole("button", { name: "Move Stack up" }).click();
  await row("Leadership").locator("summary").click();
  await row("Leadership").getByRole("switch", { name: "Show on the site" }).uncheck({ force: true });
  await expect(row("Leadership").locator("summary")).toContainText("Hidden");
  await desk.getByRole("radio", { name: "Sky" }).check({ force: true });
  await publish(desk);
  await visitor.goto("/");
  const order = await visitor.locator("main > section").evaluateAll((all) => all.map((s) => s.id));
  expect(order.indexOf("stack")).toBeLessThan(order.indexOf("achievements"));
  expect(order).not.toContain("leadership");
  await expect(visitor.locator(".nav")).not.toContainText("Leadership");
  expect(await visitor.locator("html").evaluate((e) => getComputedStyle(e).getPropertyValue("--lime").trim())).toBe("#8fcfff");
  expect((await known(request)).sections.map((s: { id: string }) => s.id)).not.toContain("leadership");

  // An empty section cannot be shown by mistake.
  await row("Experience").locator("summary").click();
  await row("Experience").getByRole("switch", { name: "Show on the site" }).check({ force: true });
  await expect(row("Experience")).toContainText("there is nothing in it");
  await expect(desk.getByRole("link", { name: /^Website.*1 to fix/ })).toBeVisible();
});

test("the character and the guide can be switched off, each by itself", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/website");
  await desk.getByRole("switch", { name: "AI guide" }).uncheck({ force: true });
  await publish(desk);
  await visitor.goto("/");
  await expect(visitor.locator(".mini-stage, .mini-still").first()).toBeAttached({ timeout: 15_000 });
  await expect(visitor.getByRole("button", { name: /^Ask me/ })).toHaveCount(0);
  await expect(visitor.getByRole("link", { name: "One-minute tour" })).toHaveCount(0);
  expect((await request.post("/api/guide", { data: { question: "Hello" }, headers: { origin: new URL(visitor.url()).origin } })).status()).toBe(503);

  await desk.getByRole("switch", { name: "AI guide" }).check({ force: true });
  await desk.getByRole("switch", { name: "Mini Harshith on the page" }).uncheck({ force: true });
  await publish(desk);
  await visitor.goto("/");
  await expect(visitor.getByRole("button", { name: /^Ask me/ })).toBeVisible({ timeout: 15_000 });
  await expect(visitor.locator(".mini-stage")).toHaveCount(0);
});

test("skills are added, linked and removed, and a slip can be undone", async ({ desk, request }) => {
  await desk.goto("/admin/skills");
  const group = desk.locator("section.group", { has: desk.getByRole("heading", { name: "Languages" }) }), names = () => group.locator(".rows").first().locator("> li > details > summary strong").allTextContents();
  const before = await names();
  await group.getByRole("button", { name: "Add a skill" }).click();
  await group.getByLabel("New skill in Languages").fill("Python");
  await expect(group.locator(".bad")).toHaveText("Python is already there, in Languages.");
  await group.getByLabel("New skill in Languages").fill("Rust");
  await group.getByRole("button", { name: "Add", exact: true }).click();
  const row = group.locator("li", { has: desk.locator("summary strong", { hasText: /^Rust$/ }) });
  await row.getByLabel("What you use it for").fill("Small, fast tools.");
  await row.getByRole("button", { name: "Add a project" }).click();
  await row.locator("select[id$='.project']").selectOption({ label: "Maarg" });
  await row.getByLabel("How", { exact: true }).fill("A faster route planner.");

  await group.getByRole("button", { name: "Remove Python" }).click();
  expect(await names()).toEqual([...before.filter((n) => n !== "Python"), "Rust"]);
  await notice(desk).getByRole("button", { name: "Undo" }).click();
  expect(await names()).toEqual([...before, "Rust"]); // where it was
  await group.getByRole("button", { name: "Remove Python" }).click();
  await publish(desk);
  const { skills } = await known(request), ids = skills.map((s: { id: string }) => s.id);
  expect(ids).toContain("rust");
  expect(ids).not.toContain("python");
  expect(skills.flatMap((s: { related: string[] }) => s.related)).not.toContain("python"); // nothing points to it any more
  expect(await words(request)).toContain("Rust");
});

test("the guide can be taught an answer and tried before anyone hears it", async ({ desk, request }) => {
  await desk.goto("/admin/guide");
  const ask = desk.getByLabel("Ask him", { exact: true }), heard = desk.locator(".heard");
  await ask.fill("Can he work from another city?");
  await ask.press("Enter");
  await expect(heard).toContainText("Can he work from another city?");
  const said = await heard.locator("p").nth(1).textContent();
  await desk.getByRole("button", { name: "Add an answer" }).click();
  const list = desk.getByRole("group", { name: "Approved answers" }).locator("li").last();
  await list.getByLabel("Question", { exact: true }).fill("Can he work from another city?");
  await list.getByLabel("Answer", { exact: true }).fill("Yes, he is happy to work remotely during term.");
  await list.getByLabel("Other ways to ask it").fill("Is he open to remote work?\nWould he relocate?");
  await expect(list).toContainText("“Would he relocate?” is already answered under “Is he available for an internship or a job?”"); // only one could be heard
  await expect(desk.locator(".try")).toHaveCount(0);
  await list.getByLabel("Other ways to ask it").fill("Is he open to remote work?\nCould he move for a job?");
  await expect(heard).toContainText("Yes, he is happy to work remotely during term."); // the question from before, answered anew
  for (const question of ["Can he work from another city?", "Could he move for a job?"]) {
    await ask.fill(question);
    await ask.press("Enter");
    await expect(heard).toContainText("Yes, he is happy to work remotely during term.");
    await expect(heard).toContainText("His own rules are sure of this answer, so it costs nothing.");
  }
  expect(said).not.toContain("remotely during term");
  await desk.getByRole("button", { name: "Walk me through Maarg" }).click();
  await expect(heard).toContainText("On the page:");
  expect(JSON.stringify((await known(request)).guide.facts)).not.toContain("remotely during term");
  await publish(desk);
  expect(JSON.stringify((await known(request)).guide.facts)).toContain("remotely during term");

  // What he may do on the page is a rule, not a suggestion.
  await desk.getByRole("checkbox", { name: "Open a case study" }).uncheck({ force: true });
  await publish(desk);
  expect((await known(request)).guide.tools).not.toContain("explain_project");
});

test("visits are counted without knowing whose, and the owner is left out", async ({ desk, browser, baseURL }) => {
  await desk.goto("/admin/website");
  await desk.getByRole("switch", { name: "Skills as balls to throw" }).uncheck({ force: true });
  await publish(desk); // from now on the pages know that there is somewhere to count
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce", viewport: { width: 1440, height: 900 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" });
  const page = await context.newPage(), sent: string[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/count")) sent.push(`${r.postData()} ${JSON.stringify(r.headers().cookie ?? "")}`); });
  await page.goto("/");
  await page.getByRole("link", { name: "Read the Maarg case study" }).click();
  await expect(page).toHaveURL(/\/projects\/maarg$/);
  await page.goBack();
  await page.getByRole("link", { name: "View résumé" }).first().click({ button: "middle" }).catch(() => {});
  await page.evaluate(() => { const a = document.querySelector<HTMLAnchorElement>('a[href$=".pdf"]')!; a.target = "_blank"; a.click(); });
  await expect(async () => {
    await page.getByRole("button", { name: /^Ask me/ }).click({ timeout: 1000 });
    await expect(page.getByRole("textbox", { name: "Ask Mini Harshith" })).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
  await page.getByRole("textbox", { name: "Ask Mini Harshith" }).fill("Take me to the contact section, my name is Asha");
  await page.keyboard.press("Enter");
  const rows = () => sql<{ line: string }>("select trim(event || ' ' || subject) || ' ' || times as line from studio.counts order by 1").then((all) => all.map((r) => r.line));
  await expect.poll(rows, { timeout: 15_000 }).toEqual(["asked section/contact 1", "guide 1", "project maarg 1", "question 1", "resume opened 1", "visit 1"]);
  expect(sent.join(" ")).not.toContain("Asha"); // nothing that was typed leaves the page
  await context.close();

  await desk.context().newPage().then(async (p) => { await p.goto("/"); await p.waitForTimeout(800); await p.close(); });
  expect((await rows()).filter((r) => r.startsWith("visit"))).toEqual(["visit 1"]);
  await desk.getByRole("navigation", { name: "Studio" }).getByRole("link", { name: "Visits" }).click();
  await expect(desk.locator("main")).toContainText("Case studies opened");
  await expect(desk.locator("main")).toContainText("Maarg");
  await expect(desk.locator("main")).toContainText("Contact");
});

test.describe("on a phone", () => {
  const PAGES = ["", "profile", "projects", "projects/maarg", "skills", "achievements", "resume", "media", "guide", "website", "visits", "history"];
  test("every page fits, and everything can be reached", async ({ desk }) => {
    await desk.setViewportSize({ width: 390, height: 844 });
    for (const page of PAGES) {
      await desk.goto(`/admin/${page}`);
      await expect(desk.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await desk.evaluate(() => document.documentElement.scrollWidth), page).toBeLessThanOrEqual(390);
      const bar = (await desk.getByRole("button", { name: "Save draft" }).boundingBox())!;
      expect(bar.y, page).toBeGreaterThan(700); // under the thumb
    }
    await desk.goto("/admin");
    await desk.getByRole("button", { name: "Open the menu" }).click();
    await desk.getByRole("link", { name: "Profile", exact: true }).click();
    await expect(desk.getByRole("button", { name: "Open the menu" })).toBeVisible(); // it closes behind you
    await field(desk, "profile.location").fill("Hyderabad");
    await save(desk);
    await desk.getByRole("button", { name: "Preview" }).click();
    await expect(desk.frameLocator("iframe").getByRole("heading", { level: 1 })).toBeVisible();
    await desk.getByRole("button", { name: "Close the preview" }).click();
    await expect(desk.locator(".preview")).toHaveCount(0);
  });
});

test("nothing in the Studio answers to a stranger", async ({ browser, baseURL }) => {
  // With a real session of someone else, every page and every action still says no.
  const context = await browser.newContext({ baseURL }), page = await context.newPage();
  await signIn(page, "stranger");
  await expect(page.locator("#problem")).toBeVisible();
  for (const path of ["/admin", "/admin/history", "/admin/media"]) expect((await context.request.get(path, { maxRedirects: 0 })).status()).toBe(307);
  await context.close();
});
