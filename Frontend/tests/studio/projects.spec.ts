import { expect, field, known, notice, publish, state, test, words } from "./studio";

/** Enough of a video to be told apart from other files. It does not play. */
const film = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(4000)]);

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
  await shelf.locator("input[type=file]").setInputFiles("public/work/wanderly-map.jpg");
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
