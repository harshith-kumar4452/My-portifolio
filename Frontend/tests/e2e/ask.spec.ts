import { expect, test, type Page } from "@playwright/test";

/** Opens the page at the jar, without the small character. Nothing here opens a real mail app: what would go there is noted. */
async function visit(page: Page, path = "/") {
  await page.addInitScript(() => {
    localStorage.setItem("hk-mini", JSON.stringify({ hidden: true }));
    const went: string[] = Object.assign(window, { went: [] as string[] }).went;
    // The Navigation API sees every way off the page. TypeScript does not know it yet.
    type Leaving = Event & { destination: { url: string } };
    (window as unknown as { navigation: EventTarget }).navigation.addEventListener("navigate", (e) => { const { url } = (e as Leaving).destination; if (url.startsWith("mailto:")) { went.push(url); e.preventDefault(); } });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  return errors;
}
const mails = (page: Page) => page.evaluate(() => (window as unknown as { went: string[] }).went);
const toJar = (page: Page) => page.locator("#questions").evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY + (innerWidth > 900 ? 40 : 0), behavior: "instant" }));
const room = (page: Page) => expect(page.locator(".room[data-ready]")).toBeVisible({ timeout: 25_000 });
const lies = (page: Page, what: string) => expect(page.locator(".ask")).toHaveAttribute("data-lies", what, { timeout: 20_000 });
const question = (page: Page) => page.locator(".ask").getByLabel("Your question"), drop = (page: Page) => page.getByRole("button", { name: "Drop it in the jar" }), pull = (page: Page) => page.getByRole("button", { name: "Pull one out" });
const answer = (page: Page) => page.locator(".ask .read h3");
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const DESKTOP = { width: 1440, height: 900 }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

test.describe("the question box", () => {
  test.use({ viewport: DESKTOP });

  test("turns a question into a paper, drops it in the jar and hands it to the mail app", async ({ page }) => {
    const errors = await visit(page);
    await room(page);
    await toJar(page);
    await expect(page.locator(".ask .hint")).toContainText("Your mail app opens with it"); // said before, not after
    await question(page).fill("How long did the planner take?\nAnd why?");
    await drop(page).click();
    await lies(page, "nothing"); // the sheet is in the air
    expect(await mails(page)).toEqual([]);
    await lies(page, "thanks");
    await expect(page.locator(".ask .thanks")).toBeFocused();
    await expect(page.locator(".ask .thanks")).toContainText("Your mail app has it now.");
    const [mail, ...more] = await mails(page);
    expect(more).toEqual([]);
    expect(new URL(mail).searchParams.get("body")).toBe("How long did the planner take?\nAnd why?");
    await expect(page.locator(".questions[data-clear]")).toHaveCount(0); // the shade behind the words is back
    await page.getByRole("button", { name: "Write another one" }).click();
    await expect(question(page)).toBeFocused();
    await expect(question(page)).toHaveValue("");
    expect(errors).toEqual([]);
  });

  test("pulls a question with its answer out of the jar, and puts it back", async ({ page }) => {
    const errors = await visit(page);
    await room(page);
    await toJar(page);
    const seen: string[] = [];
    for (let i = 0; i < 2; i++) {
      await pull(page).click();
      await lies(page, "answer");
      await expect(page.locator(".ask .read article")).toBeFocused();
      seen.push((await answer(page).textContent())!);
      expect((await page.locator(".ask .read article p").first().textContent())!.length).toBeGreaterThan(20);
      await page.getByRole("button", { name: "Put it back" }).click();
      await lies(page, "sheet");
    }
    expect(new Set(seen).size).toBe(2);
    expect(errors).toEqual([]);
  });

  test("says what is missing, where it is missing, and keeps what is there", async ({ page }) => {
    await visit(page);
    await toJar(page);
    const wrong = page.locator("#ask-wrong");
    await expect(async () => { await drop(page).click(); await expect(wrong).toContainText("Write your question on the paper first.", { timeout: 700 }); }).toPass({ timeout: 15_000 });
    await expect(question(page)).toBeFocused();
    await expect(question(page)).toHaveAttribute("aria-invalid", "true");
    await question(page).fill("Is it hard?");
    await expect(wrong).toBeEmpty();
    await page.getByLabel("E-mail, if you want an answer").fill("me@home");
    await drop(page).click();
    await expect(wrong).toContainText("This e-mail address is not complete.");
    await expect(page.getByLabel("E-mail, if you want an answer")).toBeFocused();
    await lies(page, "sheet");
    await expect(question(page)).toHaveValue("Is it hard?");
    expect(await mails(page)).toEqual([]);
  });

  test("works with the keyboard alone, and without movement", async ({ browser }) => {
    const page = await (await browser.newContext({ reducedMotion: "reduce", viewport: DESKTOP })).newPage(), errors = await visit(page);
    await room(page); // a still picture
    await question(page).focus();
    await page.keyboard.type("Does it work without a mouse?");
    await page.keyboard.press("Tab"); await expect(page.getByLabel("E-mail, if you want an answer")).toBeFocused();
    await page.keyboard.press("Tab"); await expect(drop(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await lies(page, "thanks");
    await page.keyboard.press("Tab"); await expect(page.getByRole("button", { name: "Write another one" })).toBeFocused();
    await page.keyboard.press("Enter"); await expect(question(page)).toBeFocused();
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await expect(pull(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await lies(page, "answer");
    await expect(page.locator(".ask .read article")).toBeFocused();
    await page.keyboard.press("Tab"); await expect(page.getByRole("button", { name: "Put it back" })).toBeFocused();
    await page.keyboard.press("Enter");
    await lies(page, "sheet");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("works where there is no 3D, and as a plain form without JavaScript", async ({ page, browser }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) { return kind.startsWith("webgl") ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...more); } as typeof real;
    });
    await visit(page);
    await toJar(page);
    await question(page).fill("Is there a jar at all?");
    await expect(async () => { if (await drop(page).isVisible()) await drop(page).click(); await expect(page.locator(".ask")).toHaveAttribute("data-lies", "thanks", { timeout: 2500 }); }).toPass({ timeout: 15_000 });
    expect(await mails(page)).toHaveLength(1);

    const plain = await (await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP })).newPage();
    await plain.goto("/#questions");
    await plain.getByLabel("Your question").fill("Does it need JavaScript?");
    await plain.getByRole("button", { name: "Drop it in the jar" }).click();
    await expect(plain.getByRole("heading", { level: 1 })).toHaveText("That was not sent."); // no database here
    await expect(plain.getByText("The jar is not open yet.")).toBeVisible();
    await expect(plain.getByRole("link", { name: "Back to the site" })).toBeVisible();
    await plain.context().close();
  });

  test("finds a question on the paper that the guide could not answer", async ({ page }) => {
    const errors = await visit(page), guide = page.getByRole("complementary", { name: "Mini Harshith, AI guide to this portfolio" }), field = page.getByRole("textbox", { name: "Ask Mini Harshith" });
    await expect(async () => {
      const dock = page.getByRole("button", { name: /^Ask me/ });
      if (await dock.isVisible()) await dock.click({ timeout: 1000 });
      await expect(field).toBeVisible({ timeout: 2500 });
    }).toPass({ timeout: 25_000 });
    await question(page).evaluate((el: HTMLTextAreaElement) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, "Already here."); el.dispatchEvent(new Event("input", { bubbles: true })); });
    await field.fill("What does he eat for breakfast?");
    await field.press("Enter");
    const write = guide.getByRole("button", { name: "Write it down for the jar" });
    await expect(write).toBeVisible({ timeout: 15_000 });
    await expect(question(page)).toHaveValue("Already here."); // nothing happens before the visitor says so
    await write.click();
    await expect(question(page)).toHaveValue("Already here.\nWhat does he eat for breakfast?", { timeout: 10_000 });
    await expect(page.locator("#questions h2")).toBeInViewport({ timeout: 15_000 });
    await expect(guide.locator(".line:not(.mine)").last()).toContainText("It is on the paper now.");
    expect(errors).toEqual([]);
  });
});

test("the question box works on a phone: up to the jar, and back to the words", async ({ browser }) => {
  const page = await (await browser.newContext(PHONE)).newPage(), errors = await visit(page);
  await room(page);
  await toJar(page);
  await pull(page).tap();
  await lies(page, "answer");
  await expect(answer(page)).toBeInViewport();
  await page.getByRole("button", { name: "Put it back" }).tap();
  await lies(page, "sheet");
  await question(page).fill("Can I ask from my phone?");
  await drop(page).tap();
  await lies(page, "thanks");
  await expect(page.getByText("Your mail app has it now.")).toBeInViewport();
  expect(await mails(page)).toHaveLength(1);
  expect(await wide(page)).toBe(0);
  expect(errors).toEqual([]);
  await page.context().close();
});

test("the contact form opens the mail app with the whole message while there is no database", async ({ page }) => {
  await visit(page, "/#contact");
  const form = page.locator(".contact-form"), say = form.getByRole("status");
  await form.getByLabel("Name").fill("Ada");
  await form.getByLabel("Email").fill("ada@home");
  await form.getByLabel("Message").fill("I would like to talk about a job.");
  await expect(async () => { await form.getByRole("button", { name: "Send message" }).click(); await expect(say).toContainText("complete e-mail address", { timeout: 700 }); }).toPass({ timeout: 15_000 });
  await form.getByLabel("Email").fill("ada@example.com");
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(say).toContainText("Press send there, and it reaches me.");
  const mail = new URL((await mails(page))[0]);
  expect(mail.searchParams.get("subject")).toBe("Message from Ada");
  expect(mail.searchParams.get("body")).toBe("I would like to talk about a job.\n\nAda\nada@example.com");
});
