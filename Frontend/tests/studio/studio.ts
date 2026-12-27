import { readFileSync } from "node:fs";
import { expect, test as base, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

export { expect };
type Account = { email: string; password: string };
export const people: { owner: Account; stranger: Account } = JSON.parse(readFileSync("supabase/local/people.json", "utf8"));

/** Sets the scene in the stand-in's database. The real one has no such door. */
export async function sql<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  const store = Number(process.env.PORT ?? 4300) + 21;
  const r = await fetch(`http://127.0.0.1:${store}/local/query`, { method: "POST", headers: { apikey: "local-secret-key" }, body: JSON.stringify({ sql: text, values }) });
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<T[]>;
}

type State = Awaited<ReturnType<BrowserContext["storageState"]>>;

export async function signIn(page: Page, who: "owner" | "stranger") {
  await sql("truncate studio.limits"); // every test comes from this one computer
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email address").fill(people[who].email);
  await page.getByLabel("Password").fill(people[who].password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** `desk` is the Studio on an empty database, with the owner signed in. `visitor` is someone else, looking at the site. */
export const test = base.extend<{ desk: Page; visitor: Page }, { session: State }>({
  session: [async ({ browser }, run, info) => {
    const context = await browser.newContext({ baseURL: info.project.use.baseURL }), page = await context.newPage();
    await signIn(page, "owner");
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
    await run(await context.storageState());
    await context.close();
  }, { scope: "worker" }],

  desk: async ({ browser, session }, run) => {
    await sql("truncate studio.draft, studio.versions, studio.files, studio.counts, studio.limits restart identity");
    await sql("delete from storage.objects");
    const context = await browser.newContext({ storageState: session, viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    const errors = noted(page), goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const r = await goto(url, options);
      if (url.startsWith("/admin")) await expect(page.locator(".studio:not([inert])")).toBeVisible({ timeout: 15_000 });
      return r;
    };
    await run(page);
    expect(errors).toEqual([]);
    await context.close();
  },

  visitor: async ({ browser }, run) => {
    const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    await run(page);
    await context.close();
  },
});

const lists = new WeakMap<Page, string[]>();
/** After something was broken on purpose. */
export const forgive = (page: Page) => { lists.get(page)!.length = 0; };
export function noted(page: Page) {
  const errors: string[] = [];
  lists.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}

export const state = (page: Page) => page.locator(".state");
export const notice = (page: Page) => page.locator(".notice");
export const field = (page: Page, at: string) => page.locator(`[id="f-${at}"]`);

export async function save(page: Page) {
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(state(page)).toHaveText(/changes? not published, saved|^Published|came with the code/);
}
export async function publish(page: Page, note = "") {
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Publish these changes" });
  if (note) await box.getByLabel("Note for the history").fill(note);
  await box.getByRole("button", { name: "Publish" }).click();
  await expect(notice(page)).toContainText("Published. The site and the guide now use it.", { timeout: 20_000 });
  await expect(state(page)).toHaveText(/^Published today/);
}

/** The words of a public page, as anyone gets them. */
export const words = async (request: APIRequestContext, path = "/") => (await request.get(path)).text();
/** What the guide knows, as anyone gets it. */
export const known = async (request: APIRequestContext) => (await (await request.get("/api/guide")).json()).content;
