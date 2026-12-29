import { expect, field, known, notice, publish, save, sql, state, test, words } from "./studio";

test("a change goes from draft to preview to the site and the guide, and back", async ({ desk, request }) => {
  const now = "Testing useful things for the", before = await words(request);
  expect(before).not.toContain(now);
  await desk.goto("/admin/profile");
  const headline = desk.getByLabel("Headline", { exact: true });
  const old = await headline.inputValue();
  await headline.fill(now);
  await expect(state(desk)).toHaveText("Not saved yet");
  await save(desk);
  await expect(state(desk)).toHaveText(/^1 change not published, saved today at/);
  expect(await words(request)).not.toContain(now);
  expect((await known(request)).profile.headline).not.toBe(now);

  await desk.getByRole("button", { name: "Preview" }).click();
  const site = desk.frameLocator("iframe");
  await expect(site.getByRole("heading", { level: 1 })).toContainText(now);
  await expect(site.locator(".preview-bar")).toHaveCount(0); // the Studio is around it already
  expect(await words(request)).not.toContain(now);

  await publish(desk, "New headline");
  expect(await words(request)).toContain(now);
  expect((await known(request)).profile.headline).toBe(now);

  await desk.getByRole("link", { name: "History" }).click();
  await expect(desk.locator(".history > li")).toHaveCount(2);
  await expect(desk.locator(".history > li").first()).toContainText("New headline");
  await desk.getByRole("button", { name: /As it was before the Studio/ }).click();
  await expect(desk.locator(".opened")).toContainText("Headline");
  await desk.getByRole("button", { name: "Publish this version again" }).click();
  await expect(notice(desk)).toContainText("Published version 1 again.");
  await expect.poll(() => words(request)).not.toContain(now);
  expect((await known(request)).profile.headline).toBe(old);
  await desk.getByRole("link", { name: /^Profile/ }).click();
  await expect(headline).toHaveValue(old); // the page follows, because nothing else was being worked on
});

test("the preview can stand in its own tab, and says what it is", async ({ desk }) => {
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("In a tab of its own");
  await desk.getByRole("button", { name: "Preview" }).click();
  await expect(desk.frameLocator("iframe").getByRole("heading", { level: 1 })).toContainText("In a tab of its own");
  for (const [screen, width] of [["Tablet", 820], ["Computer", 1440], ["Phone", 390]] as const) {
    await desk.getByRole("radio", { name: screen }).check({ force: true });
    await expect.poll(() => desk.frameLocator("iframe").locator("html").evaluate(() => innerWidth)).toBe(width);
  }
  const [tab] = await Promise.all([desk.context().waitForEvent("page"), desk.getByRole("button", { name: "Open the preview in a new tab" }).click()]);
  await expect(tab.locator(".preview-bar")).toContainText("This is your draft. Visitors do not see it.");
  await desk.getByRole("button", { name: "Close the preview" }).click();
  await tab.reload();
  await expect(tab.locator("h1").first()).toContainText("In a tab of its own"); // closing the pane does not end it here
  await tab.getByRole("button", { name: "Leave the preview" }).click();
  await expect(tab.locator(".preview-bar")).toHaveCount(0);
  await expect(tab.locator("h1").first()).not.toContainText("In a tab of its own");
});

test("something missing stops publishing, and the way to it is one press", async ({ desk, request }) => {
  await desk.goto("/admin/profile");
  await desk.getByLabel("Headline", { exact: true }).fill("");
  await desk.getByRole("link", { name: "Projects" }).click();
  await desk.getByRole("button", { name: "Publish", exact: true }).click();
  const box = desk.getByRole("dialog", { name: "Not ready to publish" });
  await expect(box).toContainText("One thing has to be fixed first.");
  await box.getByRole("link", { name: "Headline" }).click();
  await expect(desk).toHaveURL(/\/admin\/profile$/);
  await expect(field(desk, "profile.headline")).toBeFocused();
  await expect(field(desk, "profile.headline")).toHaveAttribute("aria-invalid", "true");

  // An unfinished draft can be kept, but the preview waits for it.
  await save(desk);
  await desk.getByRole("button", { name: "Preview" }).click();
  await expect(desk.locator(".preview-blocked")).toContainText("The draft can be shown once this is fixed.");
  // Saved while the preview is still loading: it must not stay empty.
  await desk.route((url) => url.pathname === "/", async (route) => { await new Promise((ok) => setTimeout(ok, 1200)); await route.continue().catch(() => {}); });
  await field(desk, "profile.headline").fill("Finished now, for the");
  await save(desk);
  await expect(desk.frameLocator("iframe").getByRole("heading", { level: 1 })).toContainText("Finished now, for the");
  expect(await words(request)).not.toContain("Finished now, for the");
});

test("two tabs cannot overwrite each other without asking", async ({ desk }) => {
  await desk.goto("/admin/profile");
  const other = await desk.context().newPage();
  await other.goto("/admin/profile");
  await other.getByLabel("Headline", { exact: true }).fill("From the other tab");
  await save(other);

  await desk.getByLabel("Location").fill("Somewhere else");
  await desk.getByRole("button", { name: "Save draft" }).click();
  const box = desk.getByRole("dialog", { name: "The draft was saved somewhere else" });
  await box.getByRole("button", { name: "Load the other one" }).click();
  await expect(desk.getByLabel("Headline", { exact: true })).toHaveValue("From the other tab");

  await other.getByLabel("Headline", { exact: true }).fill("Again from the other tab");
  await save(other);
  await desk.getByLabel("Location").fill("Kept here");
  await desk.getByRole("button", { name: "Save draft" }).click();
  await box.getByRole("button", { name: "Keep what is on this screen" }).click();
  await expect(desk.getByLabel("Location")).toHaveValue("Kept here");
  await save(desk);
  const [{ content }] = await sql<{ content: { profile: { headline: string; location: string } } }>("select content from studio.draft");
  expect([content.profile.headline, content.profile.location]).toEqual(["From the other tab", "Kept here"]);
});

test("what is typed stays while moving around, and leaving asks first", async ({ desk }) => {
  await desk.goto("/admin/profile");
  await desk.getByLabel("Location").fill("Not saved");
  await desk.getByRole("link", { name: "Skills" }).click();
  await expect(desk.getByRole("heading", { level: 1, name: "Skills" })).toBeFocused();
  await desk.goBack();
  await expect(desk.getByLabel("Location")).toHaveValue("Not saved");
  await expect(desk).toHaveTitle("Profile | Portfolio Studio");
  await desk.keyboard.press("Control+s");
  await expect(state(desk)).toContainText("1 change not published");
  // Wait for the edit to reach the draft before asking Chrome to close the tab.
  // A real keystroke also supplies the user activation required by beforeunload.
  await desk.getByLabel("Location").press("End");
  await desk.keyboard.type(" either");
  await expect(state(desk)).toContainText("Not saved yet");
  await expect(desk.getByLabel("Location")).toHaveValue("Not saved either");
  const asked = desk.waitForEvent("dialog");
  void desk.close({ runBeforeUnload: true });
  const box = await asked;
  expect(box.type()).toBe("beforeunload");
  await box.dismiss();
  await expect(desk.getByLabel("Location")).toHaveValue("Not saved either");
  await save(desk);

  // Discarding is one press, and so is changing one's mind.
  await desk.getByRole("link", { name: /^Overview/ }).click();
  await desk.getByRole("button", { name: "Discard the draft" }).click();
  await expect(desk.getByRole("heading", { name: "Nothing is waiting to be published" })).toBeVisible();
  await notice(desk).getByRole("button", { name: "Undo" }).click();
  await expect(desk.getByRole("heading", { name: "1 change waiting to be published" })).toBeVisible();
});
