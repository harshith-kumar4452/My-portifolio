import type { Page } from "@playwright/test";
import { expect, field, known, notice, publish, state, test, words } from "./studio";

/** Enough of a video to be told apart from other files. It does not play. */
const film = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(4000)]);

test("project links can be edited together and stay published after reopening Studio", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/projects");
  await desk.getByRole("button", { name: "Edit project links" }).click();
  await desk.getByLabel("Search projects").fill("Maarg");
  await expect(desk.getByRole("region", { name: "Project links" }).getByRole("heading", { name: "Maarg" })).toBeVisible();
  const live = desk.getByLabel("Maarg live URL");
  await live.fill("https://maarg-test.example.com/");
  await expect.poll(async () => (await known(request)).projects.find((p: { id: string }) => p.id === "maarg").live).toBe("https://maarg-umber.vercel.app/");
  await publish(desk, "Update Maarg live link");
  await visitor.goto("/projects/maarg");
  await expect(visitor.locator('a[href="https://maarg-test.example.com/"]').first()).toBeVisible();
  await desk.reload();
  await desk.getByRole("button", { name: "Edit project links" }).click();
  await expect(desk.getByLabel("Maarg live URL")).toHaveValue("https://maarg-test.example.com/");
  expect((await known(request)).projects.find((p: { id: string }) => p.id === "maarg").live).toBe("https://maarg-test.example.com/");
});

test("a new project gets its own page, with a picture, a diagram and a video", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/projects");
  await desk.getByRole("button", { name: "Add a project" }).click();
  const box = desk.getByRole("dialog", { name: "Add a project" });
  await box.getByLabel("Name").fill("Night Bus Finder");
  await expect(box).toContainText("/projects/night-bus-finder");
  await box.getByRole("button", { name: "Add project" }).click();
  await expect(desk).toHaveURL(/\/admin\/projects\/night-bus-finder$/);
  const summary = desk.getByLabel("Summary", { exact: true });
  await expect(summary).toBeFocused();
  const at = (await summary.getAttribute("id"))!.slice(2, -".summary".length);

  await summary.fill("Shows the next night bus from where you stand.");
  await field(desk, `${at}.tags`).fill("Web");
  await field(desk, `${at}.stack`).fill("Next.js\nTypeScript");
  await desk.getByRole("switch", { name: "Featured" }).check({ force: true });
  await field(desk, `${at}.problem`).fill("Night buses are hard to find.");
  await field(desk, `${at}.solution`).fill("One screen with the next three buses.");
  await field(desk, `${at}.features`).fill("Finds the nearest stop.");
  for (const [i, [title, text]] of [["Look", "Reads where you are."], ["Match", "Finds the next three buses."]].entries()) {
    await desk.getByRole("button", { name: "Add a step" }).click();
    await field(desk, `${at}.steps.${i}.title`).fill(title);
    await field(desk, `${at}.steps.${i}.text`).fill(text);
  }

  await desk.getByRole("button", { name: "Add a screenshot" }).click();
  await desk.getByRole("button", { name: "Choose a picture" }).first().click();
  const shelf = desk.getByRole("dialog", { name: "Choose a picture" });
  await shelf.locator("input[type=file]").setInputFiles("public/work/wanderly-map.webp");
  await expect(shelf).toBeHidden({ timeout: 20_000 });
  await field(desk, `${at}.shots.0.alt`).fill("The next three buses");
  await expect(desk.locator(".rows .picture img").first()).toHaveJSProperty("complete", true);

  const diagram = field(desk, `${at}.diagram.src`);
  await diagram.getByRole("button", { name: "Choose a picture" }).click();
  await shelf.getByRole("button", { name: "wanderly map" }).click(); // the one just uploaded, from the library
  await field(desk, `${at}.diagram.alt`).fill("How the parts fit together");
  await field(desk, `${at}.video.src`).getByRole("button", { name: "Choose a video" }).click();
  const films = desk.getByRole("dialog", { name: "Choose a video" });
  await films.locator("input[type=file]").setInputFiles({ name: "walkthrough.mp4", mimeType: "video/mp4", buffer: film });
  await expect(films).toBeHidden({ timeout: 20_000 });
  await field(desk, `${at}.video.about`).fill("A walk through the app");

  expect((await request.get("/projects/night-bus-finder")).status()).toBe(404);
  await publish(desk, "Night Bus Finder");
  await visitor.goto("/projects/night-bus-finder");
  await expect(visitor.getByRole("heading", { level: 1 })).toContainText("Night Bus Finder");
  for (const alt of ["The next three buses", "How the parts fit together"]) {
    const picture = visitor.getByRole("img", { name: alt });
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(100);
  }
  const src = await visitor.locator("#video video").getAttribute("src");
  expect((await request.get(src!)).headers()["content-type"]).toBe("video/mp4");
  expect(await words(request)).toContain("Shows the next night bus");
  expect(await words(request, "/projects")).toContain("Night Bus Finder");
  expect(await words(request, "/sitemap.xml")).toContain("/projects/night-bus-finder");
  expect((await known(request)).projects.map((p: { id: string }) => p.id)).toContain("night-bus-finder"); // nobody taught the guide
  const image = (await known(request)).projects.find((p: { id: string }) => p.id === "night-bus-finder").shots[0].src as string;
  expect((await request.get(image)).status()).toBe(200);

  // Gone again: the page, and the files that only it used.
  await desk.getByRole("button", { name: "Remove this project" }).click();
  await expect(notice(desk)).toContainText("Removed Night Bus Finder.");
  await notice(desk).getByRole("button", { name: "Undo" }).click();
  await expect(desk.locator(".projects")).toContainText("Night Bus Finder");
  await desk.getByRole("button", { name: "Remove Night Bus Finder" }).click();
  await publish(desk);
  expect((await request.get("/projects/night-bus-finder")).status()).toBe(404);
  expect(await words(request, "/sitemap.xml")).not.toContain("night-bus-finder");
  expect((await request.get(image)).status()).toBe(400);
});

test("projects can be reordered, archived and brought back", async ({ desk, request }) => {
  await desk.goto("/admin/projects");
  const names = () => desk.locator(".projects strong").allTextContents();
  const before = await names();
  await desk.getByRole("button", { name: `Move ${before[1]} up` }).click();
  expect((await names()).slice(0, 2)).toEqual([before[1], before[0]]);
  await desk.getByRole("link", { name: /^GenSathi/ }).click();
  await desk.getByRole("switch", { name: "Archived" }).check({ force: true });

  // The guide's tours still go there, so publishing says so instead of breaking them.
  await desk.getByRole("button", { name: "Publish", exact: true }).click();
  const box = desk.getByRole("dialog", { name: "Not ready to publish" });
  await expect(box).toContainText("The tour visits GenSathi, which is archived");
  await box.getByRole("link").first().click();
  await expect(desk).toHaveURL(/\/admin\/guide$/);
  const stop = desk.getByRole("group", { name: "Full tour" }).locator("li", { hasText: "GenSathi lets" });
  await stop.getByRole("button", { name: /^Remove/ }).click();
  await expect(stop).toHaveCount(0);
  await publish(desk);
  const html = await words(request);
  expect(html.indexOf('id="project-wanderly"')).toBeLessThan(html.indexOf('id="project-maarg"'));
  expect(html).not.toContain('id="project-gensathi"');
  expect((await request.get("/projects/gensathi")).status()).toBe(404);
  expect((await known(request)).projects.map((p: { id: string }) => p.id)).not.toContain("gensathi");

  await desk.goto("/admin/projects/gensathi");
  await desk.getByRole("switch", { name: "Archived" }).uncheck({ force: true });
  await publish(desk);
  expect((await request.get("/projects/gensathi")).status()).toBe(200);
  await expect(state(desk)).toHaveText(/^Published today/);
});

/** Where a project is in the content, from the name of one of its fields. */
const placeOf = async (desk: Page) => (await desk.getByLabel("Summary", { exact: true }).getAttribute("id"))!.slice(2, -".summary".length);
/** Opens a row of the drawing by its name. */
const row = (desk: Page, name: string | RegExp) => desk.locator(".group.whole summary").filter({ has: desk.locator("strong", { hasText: name }) }).first();

test("an architecture is drawn from nothing, and visitors can explore it", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/projects");
  await desk.getByRole("button", { name: "Add a project" }).click();
  const create = desk.getByRole("dialog", { name: "Add a project" });
  await create.getByLabel("Name").fill("Sample Assistant");
  await create.getByRole("button", { name: "Add project" }).click();
  await desk.getByLabel("Summary", { exact: true }).fill("Finds passages.");
  const index = await placeOf(desk);
  await field(desk, index + ".tags").fill("AI");
  await field(desk, index + ".stack").fill("Python");
  const at = await placeOf(desk), plan = `${at}.plan`, drawing = desk.getByRole("figure", { name: "Architecture of Sample Assistant" });
  await desk.getByRole("switch", { name: "Featured" }).check({ force: true });
  await desk.getByRole("button", { name: "Start a drawing" }).click();
  await expect(drawing.locator("[data-node]")).toHaveCount(3);

  // What is still missing is named, and one press leads there.
  await desk.getByRole("button", { name: "Publish", exact: true }).click();
  const box = desk.getByRole("dialog", { name: "Not ready to publish" });
  await box.getByRole("link").first().click();
  await expect(box).toHaveCount(0);

  for (const [i, [name, tech, text]] of [["Website", "HTML", "Where a question is typed."], ["Server", "Python", "Looks for passages and words the answer."], ["Database", "Files", "The documents."]].entries()) {
    if (!(await field(desk, `${plan}.parts.${i}.tech`).isVisible())) await row(desk, name).click();
    await field(desk, `${plan}.parts.${i}.tech`).fill(tech);
    await field(desk, `${plan}.parts.${i}.text`).fill(text);
  }
  for (const [i, [name, text]] of [["Website to Server", "The question"], ["Server to Database", "All documents"]].entries()) {
    await row(desk, name).click();
    await field(desk, `${plan}.links.${i}.text`).fill(text);
  }
  await desk.getByRole("button", { name: "Add a part" }).click();
  await field(desk, `${plan}.parts.3.name`).fill("Search");
  await field(desk, `${plan}.parts.3.kind`).selectOption("An AI model");
  await field(desk, `${plan}.parts.3.tech`).fill("Embeddings");
  await field(desk, `${plan}.parts.3.text`).fill("Finds the passages that fit the question.");
  const places = field(desk, `${plan}.parts.3.at`);
  await expect(places.getByRole("button", { name: "Column 2, row 1, Server" })).toBeDisabled();
  await places.getByRole("button", { name: "Column 2, row 3, free" }).click();
  await expect(places.getByRole("button", { name: "Column 2, row 3, this part" })).toHaveAttribute("aria-pressed", "true");
  await expect(drawing.locator("[data-node]", { hasText: "Search" })).toContainText("Embeddings");
  await desk.getByRole("button", { name: "Add a connection" }).click();
  await field(desk, `${plan}.links.2.from`).selectOption("Server");
  await field(desk, `${plan}.links.2.to`).selectOption("Search");
  await field(desk, `${plan}.links.2.text`).fill("Which passages fit?");
  await desk.getByRole("button", { name: "Add a request to follow" }).click();
  await field(desk, `${plan}.flows.0.name`).fill("Ask a question");
  for (const [i, [way, text]] of [["Website to Server", "The question leaves the page."], ["Server to Search", "The passages are compared."]].entries()) {
    await desk.locator(".group.whole").getByRole("button", { name: "Add a step" }).click();
    await field(desk, `${plan}.flows.0.steps.${i}.to`).selectOption(way);
    await field(desk, `${plan}.flows.0.steps.${i}.text`).fill(text);
  }
  await expect(drawing.getByRole("button", { name: "Ask a question" })).toBeVisible();

  // The drawing is done. What a case study cannot do without is named as well, one field at a time.
  await desk.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(box.getByRole("listitem")).toHaveCount(3);
  await box.getByRole("link", { name: /The problem$/ }).click();
  await expect(field(desk, `${at}.problem`)).toBeFocused();
  await field(desk, `${at}.problem`).fill("Long documents hide the one passage that answers a question.");
  await field(desk, `${at}.solution`).fill("Search by meaning first, then answer from what was found.");
  const how = desk.getByRole("group", { name: "How it works, step by step" });
  for (const [i, [title, text]] of [["Look", "Finds the passages."], ["Answer", "Words them."]].entries()) {
    await how.getByRole("button", { name: "Add a step" }).click();
    await field(desk, `${at}.steps.${i}.title`).fill(title);
    await field(desk, `${at}.steps.${i}.text`).fill(text);
  }
  await publish(desk, "A drawing");

  await visitor.goto("/projects/sample-assistant");
  const seen = visitor.getByRole("figure", { name: "Architecture of Sample Assistant" }), note = seen.locator(".plan-note"), part = seen.locator("[data-node]", { hasText: "Search" });
  await seen.scrollIntoViewIfNeeded();
  await expect(async () => { await part.click(); await expect(note).toContainText("Finds the passages that fit the question.", { timeout: 700 }); }).toPass();
  await expect(note).toContainText("Which passages fit?");
  await seen.getByRole("button", { name: "Ask a question" }).click();
  await expect(note).toContainText("The question leaves the page.");
  await note.getByRole("button", { name: "Next step" }).click();
  await expect(note).toContainText("The passages are compared.");
  expect((await known(request)).projects.find((p: { id: string }) => p.id === "sample-assistant").plan.parts).toHaveLength(4); // the guide knows it as well
});

test("a drawing and the words around it change, and a slip can be taken back", async ({ desk, visitor, request }) => {
  await desk.goto("/admin/projects/gensathi");
  const at = await placeOf(desk), parts = desk.getByRole("figure", { name: "Architecture of GenSathi" }).locator("[data-node]"), links = desk.getByRole("group", { name: "Connections" }).locator("> ol > li"), full = [await parts.count(), await links.count()];

  // A part takes its connections with it, and brings them back.
  await desk.getByRole("button", { name: "Remove Photo checks", exact: true }).click();
  await expect(notice(desk)).toContainText("Removed Photo checks.");
  await expect(parts).toHaveCount(full[0] - 1);
  await expect(links).toHaveCount(full[1] - 2);
  await notice(desk).getByRole("button", { name: "Undo" }).click();
  await expect(parts).toHaveCount(full[0]);
  await expect(links).toHaveCount(full[1]);
  await desk.getByRole("button", { name: "Remove the drawing" }).click();
  await expect(desk.getByRole("button", { name: "Start a drawing" })).toBeVisible();
  await notice(desk).getByRole("button", { name: "Undo" }).click();
  await expect(parts).toHaveCount(full[0]);
  await expect(state(desk)).toHaveText(/came with the code/); // as if nothing had happened

  await field(desk, `${at}.overview.who`).fill("Everybody who passes a broken street light.");
  await field(desk, `${at}.overview.why`).fill("");
  await desk.getByRole("button", { name: "Add a point" }).click();
  const point = (await desk.getByRole("group", { name: "More about the problem" }).locator("> ol > li").count()) - 1;
  await field(desk, `${at}.background.${point}.title`).fill("What people do today");
  await field(desk, `${at}.background.${point}.text`).fill("They phone an office and wait.");
  await field(desk, `${at}.own`).fill("The map\nThe duplicate check");
  await row(desk, /^Public map$/).click();
  await field(desk, `${at}.plan.parts.1.text`).fill("Every report as a pin.");
  await publish(desk, "New words");
  const html = await words(request, "/projects/gensathi");
  for (const text of ["Everybody who passes a broken street light.", "What people do today", "They phone an office and wait.", "The duplicate check", "Every report as a pin."]) expect(html, text).toContain(text);
  expect((await known(request)).projects.find((p: { id: string }) => p.id === "gensathi").overview.why).toBeUndefined();
  await visitor.goto("/projects/gensathi");
  await expect(visitor.locator("#overview")).toContainText("Everybody who passes a broken street light.");
});
