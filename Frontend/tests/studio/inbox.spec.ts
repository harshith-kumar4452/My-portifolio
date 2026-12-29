import { expect, publish, sql, test } from "./studio";

/** With a database the page keeps what is written on it. It knows that from the moment something is published. */
test("a question and a message are kept for the owner, and the site counts the questions", async ({ desk, visitor, request }) => {
  await sql("truncate studio.inbox");
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("Kept for later");
  await publish(desk);

  await visitor.goto("/");
  const ask = visitor.locator(".ask");
  await expect(ask.locator(".hint")).toContainText("Only I can read yours.");
  await visitor.getByLabel("Your question").fill("Who reads this?");
  await visitor.getByLabel("E-mail, if you want an answer").fill("ada@example.com");
  await expect(async () => { if (await ask.locator("form").isVisible()) await visitor.getByRole("button", { name: "Drop it in the jar" }).click(); await expect(ask).toHaveAttribute("data-lies", "thanks", { timeout: 4000 }); }).toPass({ timeout: 20_000 });
  await expect(ask.locator(".thanks")).toContainText("I’ll write back to you.");
  await visitor.getByRole("button", { name: "Write another one" }).click();
  await expect(visitor.getByLabel("Your question")).toBeFocused();
  await expect(ask.locator(".hint")).toContainText("One question so far.");

  const form = visitor.locator(".contact-form");
  await form.getByLabel("Name").fill("Ada");
  await form.getByLabel("Email").fill("ada@example.com");
  await form.getByLabel("Message").fill("I would like to talk about a job.");
  await expect(form.getByLabel("Name")).toHaveValue("Ada");
  await expect(form.getByLabel("Email")).toHaveValue("ada@example.com");
  await expect(form.getByLabel("Message")).toHaveValue("I would like to talk about a job.");
  await expect(form.getByLabel("Message")).toBeFocused();
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByRole("status")).toHaveText("Thank you. Your message was sent.");
  await expect(form.getByLabel("Message")).toHaveValue("");

  expect(await sql("select kind, body, name, email, state from studio.inbox order by id")).toEqual([
    { kind: "question", body: "Who reads this?", name: "", email: "ada@example.com", state: "new" },
    { kind: "message", body: "I would like to talk about a job.", name: "Ada", email: "ada@example.com", state: "new" },
  ]);
  // Everybody may know how many there are, and nobody what they say.
  const numbers = await request.get("/api/numbers");
  expect(await numbers.json()).toMatchObject({ questions: 1 });
  expect(await (await request.get("/")).text()).not.toContain("Who reads this?");
});

test("a question that could not be kept comes back on its paper", async ({ desk, browser }) => {
  await sql("truncate studio.inbox");
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("Back again");
  await publish(desk);
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), ask = page.locator(".ask"), wrong = page.locator("#ask-wrong");
  await page.goto("/");
  await expect(page.locator(".room[data-ready]")).toBeVisible({ timeout: 25_000 });
  await page.locator("#questions").evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY + 40, behavior: "instant" }));
  await page.getByLabel("Your question").fill("Will this be lost?");
  const fail = async (how: Parameters<typeof page.route>[1], text: string) => {
    await page.route("**/api/question", how);
    await page.getByRole("button", { name: "Drop it in the jar" }).click();
    await expect(wrong).toContainText(text, { timeout: 20_000 });
    await expect(ask).toHaveAttribute("data-lies", "sheet");
    await expect(page.getByLabel("Your question")).toHaveValue("Will this be lost?");
    await expect(wrong.getByRole("link", { name: "Send it by e-mail" })).toHaveAttribute("href", /^mailto:.+Will%20this%20be%20lost/);
    await page.unroute("**/api/question");
  };
  await fail((r) => r.abort(), "Are you online?");
  await fail((r) => r.fulfill({ status: 500, json: { ok: false, error: "The jar could not be opened just now." } }), "The jar could not be opened just now.");
  await page.getByRole("button", { name: "Drop it in the jar" }).click();
  await expect(ask).toHaveAttribute("data-lies", "thanks", { timeout: 20_000 });
  expect(await sql("select body from studio.inbox")).toEqual([{ body: "Will this be lost?" }]);
  await page.context().close();
});

test("the forms also work without JavaScript, and thank a robot without keeping anything", async ({ desk, browser, request }) => {
  await sql("truncate studio.inbox");
  await desk.goto("/admin");
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/");
  await page.getByLabel("Your question").fill("Plain and simple?");
  await page.getByRole("button", { name: "Drop it in the jar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you.");
  const origin = new URL(page.url()).origin;
  await page.context().close();
  const robot = await request.post("/api/question", { headers: { origin }, data: { question: "Buy cheap watches", website: "https://spam.example" } });
  expect(robot.status()).toBe(200);
  expect((await request.post("/api/question", { headers: { origin: "https://other.example" }, data: { question: "From another site" } })).status()).toBe(403);
  expect(await sql("select body from studio.inbox")).toEqual([{ body: "Plain and simple?" }]);
});
