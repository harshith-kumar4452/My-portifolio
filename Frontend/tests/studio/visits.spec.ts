import type { Browser, Page } from "@playwright/test";
import { expect, field, forgive, publish, sql, test } from "./studio";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
// For the whole browser: what a page sends as it is left would otherwise carry the name of a test browser, and be left out.
test.use({ launchOptions: { args: [`--user-agent=${CHROME}`] } });

/** Somebody with an ordinary browser. One that is steered by a program says so, and is not counted. */
async function person(browser: Browser, baseURL: string | undefined, init = () => {}) {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce", viewport: { width: 1440, height: 900 }, userAgent: CHROME });
  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => undefined }));
  await context.addInitScript(init);
  return context;
}
const rows = () => sql<{ line: string }>("select trim(event || ' ' || subject) || ' ' || times as line from studio.counts where event <> 'seconds' order by 1").then((all) => all.map((r) => r.line));
/** Publishes something small. From then on the pages know that there is somewhere to count. */
async function begin(desk: Page) {
  await desk.goto("/admin/website");
  await desk.getByRole("radio", { name: "Sky" }).check({ force: true });
  await publish(desk);
}
/** Waits until the page itself has noted this for the visit. */
const noted = (page: Page, what: string) => expect.poll(() => page.evaluate(() => localStorage.getItem("hk-visit")), { timeout: 8000 }).toContain(`"${what}"`);
const middle = (page: Page, selector: string) => page.evaluate((s) => document.querySelector(s)!.scrollIntoView({ block: "center", behavior: "instant" }), selector);

test("a visit is counted once, with what was read in it, and nobody can tell whose it was", async ({ desk, browser, baseURL }) => {
  await begin(desk);
  const context = await person(browser, baseURL), page = await context.newPage(), sent: string[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/count")) sent.push(`${r.postData()} ${JSON.stringify(r.headers().cookie ?? "")}`); });
  await page.goto("/", { referer: "https://www.linkedin.com/feed/" });
  await noted(page, "section home");
  await middle(page, "#education");
  await noted(page, "section education");
  await middle(page, "#project-maarg");
  await noted(page, "seen maarg");
  await page.getByRole("link", { name: "Read the Maarg case study" }).click();
  await expect(page).toHaveURL(/\/projects\/maarg$/);
  const study = page.getByRole("dialog", { name: "Maarg" });
  await page.evaluate(() => addEventListener("click", (e) => { if ((e.target as Element).closest('a[href^="https://"]')) e.preventDefault(); })); // stay here
  await study.getByRole("link", { name: "View code" }).click();
  await study.locator("[data-node]").first().click();
  await page.goBack();
  await page.evaluate(() => { const a = document.querySelector<HTMLAnchorElement>('a[href$=".pdf"]')!; a.target = "_blank"; a.click(); });
  await expect(async () => {
    await page.getByRole("button", { name: /^Ask me/ }).click({ timeout: 5000 });
    await expect(page.getByRole("textbox", { name: "Ask Mini Harshith" })).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
  await page.getByRole("textbox", { name: "Ask Mini Harshith" }).fill("Take me to the contact section, my name is Asha");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("The quickest way is the form");
  await page.reload(); // the same visit
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("about:blank");
  const ONCE = [
    "asked section/contact 1", "browser chrome 1", "code maarg 1", "device computer 1", "diagram maarg 1", "guide 1", "project maarg 1", "question 1", "resume 1", "section education 1", "section home 1", "seen maarg 1",
    "source linkedin 1", "view maarg 1", "visit 1", "visitor new 1",
  ];
  await expect.poll(rows, { timeout: 15_000 }).toEqual(expect.arrayContaining(ONCE));
  const [{ seconds }] = await sql<{ seconds: number }>("select sum(times)::int as seconds from studio.counts where event = 'seconds'");
  expect(seconds).toBeGreaterThan(5);
  expect(seconds).toBeLessThan(60);
  expect(sent.join(" ")).not.toContain("Asha"); // nothing that was typed leaves the page
  expect(sent.every((x) => x.endsWith(' ""'))).toBe(true); // no cookie either

  // Somebody else, whose last visit was yesterday. The robots' file has no script that would notice the change.
  await page.goto("/robots.txt");
  await page.evaluate(() => localStorage.setItem("hk-visit", JSON.stringify({ day: new Date(Date.now() + 5.5 * 36e5 - 864e5).toISOString().slice(0, 10), at: Date.now() - 864e5, did: ["project maarg"] })));
  await page.goto("/?from=resume");
  await noted(page, "section home");
  await page.goto("about:blank");
  await expect.poll(rows).toEqual(expect.arrayContaining(["visit 2", "visitor 1 1", "visitor new 1", "source resume 1"]));
  await context.close();

  // The owner is left out, and finds all of it.
  await desk.context().newPage().then(async (p) => { await p.goto("/"); await p.waitForTimeout(500); await p.goto("about:blank"); await p.waitForTimeout(300); await p.close(); });
  expect(await rows()).toContain("visit 2");
  await desk.goto("/admin");
  await expect(desk.locator(".totals")).toContainText("Today2In the last 7 days2");
  await desk.getByRole("navigation", { name: "Studio" }).getByRole("link", { name: "Visits" }).click();
  const main = desk.locator("main");
  await expect(main.locator(".ever")).toContainText(/^2visitors since/);
  await expect(main.locator(".totals")).toContainText("Visitors21 new, 1 returning");
  await expect(main.getByRole("row", { name: "Maarg" })).toHaveText("Maarg11101");
  for (const words of ["LinkedIn", "Your link “resume”", "Computers", "Chrome", "Opening screen", "Contact"]) await expect(main).toContainText(words);
});

test("browsers that do not want to be counted are not, and a server that fails disturbs nobody", async ({ desk, browser, baseURL }) => {
  await begin(desk);
  for (const init of [
    () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }),
    () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }),
    () => Object.defineProperty(window, "localStorage", { get: () => { throw new DOMException("denied", "SecurityError"); } }),
  ]) {
    const context = await person(browser, baseURL, init), page = await context.newPage(), errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.waitForTimeout(400);
    await page.goto("/projects/wanderly");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Wanderly");
    expect(errors).toEqual([]);
    await context.close();
  }
  expect(await rows()).toEqual([]);

  const context = await person(browser, baseURL), page = await context.newPage(), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route(/\/api\/(count|numbers)$/, (r) => r.abort());
  await page.goto("/");
  await page.getByRole("link", { name: "Read the Maarg case study" }).click();
  await expect(page.getByRole("dialog", { name: "Maarg" })).toBeVisible();
  await page.goto("/");
  await middle(page, ".footer");
  await expect(page.getByRole("contentinfo")).toContainText(String(new Date().getFullYear()));
  await expect(page.getByRole("contentinfo")).not.toContainText("so far");
  expect(errors).toEqual([]);
  await context.close();
});

test("the owner sees any stretch of days, and how far people went with each project", async ({ desk }) => {
  // Every day for a hundred days: one new visitor, one who came the day before, and every tenth day somebody after a month.
  await sql(`insert into studio.counts (day, event, subject, times)
    select d::date, x.event, x.subject, x.times from generate_series((now() at time zone 'Asia/Kolkata')::date - 99, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d,
      (values ('visit', '', 3), ('visitor', 'new', 1), ('visitor', '1', 1), ('view', 'home', 5), ('seconds', '', 300), ('project', 'wanderly', 2), ('seen', 'wanderly', 3), ('demo', 'wanderly', 1), ('source', 'google', 3), ('country', 'IN', 3)) x (event, subject, times)`);
  await sql("insert into studio.counts (day, event, subject, times) select (now() at time zone 'Asia/Kolkata')::date - n * 10, 'visitor', '30', 1 from generate_series(0, 9) n");
  await desk.goto("/admin/visits");
  const main = desk.locator("main"), totals = main.locator(".totals"), chart = main.getByRole("group", { name: /The arrow keys/ });
  // Thirty days: 30 new, one who had been here the day before they began, and three who came back after a month.
  await expect(totals).toContainText("Visitors3430 new, 4 returning");
  await expect(totals).toContainText("Visits90The same");
  await expect(totals).toContainText("Time per visit1 min 40 s");
  await expect(main.locator(".ever")).toContainText(/^104visitors since/); // four of them had been here before the first of these days
  await expect(main).toContainText("The site shows this number at its foot.");
  await expect(main.getByRole("row", { name: "Wanderly" })).toHaveText("Wanderly90600300");
  await expect(main).toContainText("India");

  await chart.press("End");
  await expect(chart.getByRole("status")).toContainText("3 visitors");
  await main.getByRole("radio", { name: "Pages viewed" }).check({ force: true });
  await chart.press("End");
  await expect(chart.getByRole("status")).toContainText("5 pages");
  await main.getByText("Show as a table").click();
  await expect(main.locator(".chart tbody tr")).toHaveCount(30);

  await main.getByRole("radio", { name: "Today" }).check({ force: true });
  await expect(totals).toContainText("Visits3The same");
  await expect(main).toContainText("Compared with the day before.");
  await expect(chart).toHaveCount(0); // one day has no course
  await main.getByRole("radio", { name: "90 days" }).check({ force: true });
  await expect(totals).toContainText("Visits270");
  await expect(main.getByRole("heading", { name: "Pages viewed by week" })).toBeVisible();

  await main.getByRole("radio", { name: "Other dates" }).check({ force: true });
  const day = (ago: number) => new Date(Date.now() + 5.5 * 36e5 - ago * 864e5).toISOString().slice(0, 10);
  await main.getByLabel("From").fill(day(19));
  await main.getByLabel("to", { exact: true }).fill(day(10));
  await expect(totals).toContainText("Visits30The same");
  await main.getByLabel("to", { exact: true }).fill(day(25)); // before the beginning, which then moves along
  await expect(main.getByLabel("From")).toHaveValue(day(25));
  await expect(totals).toContainText("Visits3The same");
  await main.getByLabel("From").fill(day(400));
  await main.getByLabel("to", { exact: true }).fill(day(300));
  await expect(main).toContainText("Nobody came in this time.");
});

test("numbers that could not be fetched can be asked for again", async ({ desk }) => {
  await sql("insert into studio.counts (day, event, subject, times) values (current_date, 'visitor', 'new', 7), (current_date, 'visit', '', 8)");
  await desk.goto("/admin/visits");
  const main = desk.locator("main"), totals = main.locator(".totals");
  await expect(totals).toContainText("Visitors7");
  await desk.route("**/admin/visits", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await main.getByRole("radio", { name: "7 days" }).check({ force: true });
  await expect(main.getByRole("alert")).toContainText("The site did not answer");
  await desk.unroute("**/admin/visits");
  forgive(desk);
  await main.getByRole("button", { name: "Try again" }).click();
  await expect(totals).toContainText("Visitors7");
  await expect(main.getByRole("alert")).toHaveCount(0);
});

test("the site shows the number of visitors as the owner wants it", async ({ desk, browser, baseURL }) => {
  await sql("insert into studio.counts (day, event, subject, times) values (current_date - 5, 'visitor', 'new', 42), (current_date - 1, 'visitor', '3', 9)");
  await begin(desk);
  /** A new browser each time, because one keeps the number for a minute. */
  const look = async () => {
    const context = await person(browser, baseURL), page = await context.newPage(), got = page.waitForResponse("**/api/numbers");
    await page.goto("/");
    await middle(page, ".footer");
    expect((await got).status()).toBe(200);
    await page.waitForTimeout(200);
    return page;
  };
  const before = await look();
  await expect(before.getByRole("contentinfo")).not.toContainText("so far"); // from a hundred on
  await before.context().close();
  await desk.goto("/admin/visits");
  await expect(desk.locator(".ever")).toContainText(/^4[23]visitors since/);
  await expect(desk.locator("main")).toContainText("once there have been 100");
  await desk.getByRole("link", { name: "Change that" }).click();
  await field(desk, "site.visitors").selectOption({ label: "From the first one on" });
  await publish(desk);
  const visitor = await look(), foot = visitor.getByRole("contentinfo");
  await expect(foot).toContainText(/4[23] visitors so far/); // the first look may already be the forty-third
  await foot.getByRole("link", { name: "Privacy" }).click();
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Privacy");
  await expect(visitor.locator("main")).toContainText("totals for each day");
  await expect(visitor).toHaveTitle(/^Privacy \| /);
  await visitor.context().close();
});
