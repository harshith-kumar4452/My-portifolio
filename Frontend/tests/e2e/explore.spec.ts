import { expect, test, type Page } from "@playwright/test";

/** Opens a page without the small character, and notes what breaks. */
async function visit(page: Page, path: string) {
  await page.addInitScript(() => localStorage.setItem("hk-mini", JSON.stringify({ hidden: true })));
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  return errors;
}
const DESKTOP = { width: 1440, height: 900 }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const room = (page: Page) => page.locator(".room[data-ready]");
const drawn = { timeout: 25_000 };

/** The demos arrive already drawn, a moment before they can be used. Tries again until they can. */
const whenAlive = (steps: () => Promise<void>) => expect(steps).toPass({ timeout: 15_000 });

const detail = (page: Page) => page.locator(".skill-detail");
const jump = (page: Page, selector: string, block: ScrollLogicalPosition = "center") => page.locator(selector).first().evaluate((el, block) => el.scrollIntoView({ behavior: "instant", block }), block);

/** How far the darkest and the brightest spot are apart. Read from a picture of the page, because the drawing itself is thrown away after each frame. */
async function contrast(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const picture = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
    const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = 50; c.height = 42; g.drawImage(img, 0, 0, 50, 42);
    const { data: px } = g.getImageData(0, 0, 50, 42), light: number[] = [];
    for (let i = 0; i < px.length; i += 4) light.push(px[i] + px[i + 1] + px[i + 2]);
    return Math.max(...light) - Math.min(...light);
  }, picture);
}

test.describe("the room", () => {
  test.use({ viewport: DESKTOP });

  test("comes up behind the words and is really drawn", async ({ page }) => {
    const errors = await visit(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(room(page)).toBeVisible(drawn);
    await page.waitForTimeout(1600);
    const resolution = await room(page).locator("canvas").first().evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth);
    expect(resolution).toBeGreaterThanOrEqual(1);
    expect(await contrast(page, { x: 760, y: 250, width: 500, height: 420 })).toBeGreaterThan(120);
    expect(errors).toEqual([]);
  });

  test("is there for someone who arrives after sunset", async ({ page }) => {
    const refused: string[] = [];
    page.on("console", (m) => { if (m.text().includes("GL_INVALID")) refused.push(m.text()); });
    await visit(page, "/#contact");
    await expect(room(page)).toBeVisible(drawn);
    await page.waitForTimeout(1600);
    expect(await contrast(page, { x: 760, y: 250, width: 500, height: 420 })).toBeGreaterThan(120);
    expect(refused).toEqual([]);
  });

  test("is built again when the graphics card drops it, before it is ready or later", async ({ page }) => {
    // The first drawing surface is taken away in the middle of the preparations.
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      let first = true;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        const gl = (get as (...a: unknown[]) => WebGL2RenderingContext).call(this, kind, ...rest);
        if (gl && /webgl/.test(kind) && this.isConnected && first) {
          first = false;
          const link = gl.linkProgram;
          gl.linkProgram = (p) => { link.call(gl, p); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
        }
        return gl;
      } as typeof get;
    });
    const errors = await visit(page, "/");
    await expect(room(page)).toBeVisible(drawn);
    await page.locator(".room canvas").evaluate((el: HTMLCanvasElement) => { el.dataset.dropped = ""; el.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(); });
    await expect(room(page)).toHaveCount(0);
    await expect(room(page)).toBeVisible(drawn);
    await expect(page.locator(".room canvas[data-dropped]")).toHaveCount(0);
    await page.waitForTimeout(1600);
    expect(await contrast(page, { x: 760, y: 250, width: 500, height: 420 })).toBeGreaterThan(120);
    await expect(page.getByRole("button", { name: "Play with the cube" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("the cube on the desk can be picked up and put back", async ({ page }) => {
    await visit(page, "/");
    await expect(room(page)).toBeVisible(drawn);
    await page.getByRole("button", { name: "Play with the cube" }).click();
    const table = page.getByRole("dialog", { name: "Rubik’s cube" });
    await table.getByRole("button", { name: "Scramble" }).click(drawn);
    // It turns itself for a few seconds first, and then does what the visitor says.
    await expect(async () => {
      await page.keyboard.press("r");
      await expect(table.getByText(/Moves: \d+/)).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 15_000 });
    await table.getByRole("button", { name: "Put the cube back" }).click();
    await expect(table).toHaveCount(0);
  });

  test("the guide's button never covers the first two buttons on a phone", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    await visit(page, "/");
    for (const width of [430, 390, 375, 360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const dock = (await page.getByRole("button", { name: /^Ask me/ }).boundingBox())!;
      for (const name of [/See my projects/, "Résumé"]) {
        const b = (await page.locator(".scene.home").getByRole("link", { name }).boundingBox())!;
        expect(dock.y + dock.height, `launcher in header at ${width}px`).toBeLessThanOrEqual(68);
        expect(b.y, `${name} at ${width} px`).toBeGreaterThan(dock.y + dock.height);
      }
    }
    await page.context().close();
  });

  test("the page is complete without 3D", async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) { return kind.startsWith("webgl") ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...more); } as typeof real;
    });
    const errors = await visit(page, "/"), models: string[] = [];
    page.on("request", (r) => { if (/\.glb/.test(r.url())) models.push(r.url()); });
    await jump(page, ".show", "start");
    await expect(page.locator(".show-rail > [data-now] h3")).toHaveText("Maarg");
    await expect(page.locator(".show-rail > [data-now] img")).toBeVisible();
    await expect(page.locator(".room[data-ready]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Play with the cube" })).toBeHidden();
    expect(models).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the words are all there without JavaScript", async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP })).newPage();
    await page.goto("/");
    for (const name of ["Maarg", "Wanderly", "AgriChain", "GenSathi"]) await expect(page.locator(".show-words").getByRole("heading", { name })).toBeVisible();
    await expect(page.getByText("SynthVision Hackathon")).toBeVisible();
    await page.context().close();
  });
});

test.describe("skills", () => {
  test("light up their place on the shelf and lead to projects", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const errors = await visit(page, "/");
    await jump(page, '.shelf-group[aria-label="Databases"]');
    await expect(page.locator(".shelf-group[data-now] h3")).toHaveText("Databases");
    await page.locator(".shelf-group[data-now]").getByRole("button", { name: "Supabase" }).click();
    await expect(detail(page).getByRole("heading", { name: "Supabase" })).toBeVisible();
    await detail(page).getByRole("link", { name: "Wanderly" }).click();
    await expect(page).toHaveURL(/\/projects\/wanderly$/);
    expect(errors).toEqual([]);
  });

  test("open with a tap on a phone", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    const errors = await visit(page, "/");
    await jump(page, '[data-skill="python"]');
    await page.getByRole("button", { name: "Python" }).tap();
    await expect(detail(page).getByRole("link", { name: "Maarg" })).toBeVisible();
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("work from the keyboard, also with reduced motion", async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: DESKTOP, reducedMotion: "reduce" })).newPage();
    await visit(page, "/");
    await page.getByRole("button", { name: "Python" }).focus();
    await page.keyboard.press("Enter");
    await expect(detail(page).getByRole("heading", { name: "Python" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(detail(page)).toHaveCount(0);
    await page.context().close();
  });
});

test.describe("the wall of projects", () => {
  const now = (page: Page) => page.locator(".show-rail > [data-now] h3");
  test("slides past while the page scrolls, and its buttons move it", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const errors = await visit(page, "/");
    await expect(room(page)).toBeVisible(drawn);
    await jump(page, ".show", "start");
    await expect(now(page)).toHaveText("Maarg");
    await expect(page.getByRole("button", { name: "Previous project" })).toBeDisabled();
    await page.getByRole("button", { name: "Next project" }).click();
    await expect(now(page)).toHaveText("Wanderly");
    await page.mouse.move(700, 400);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(120); }
    await expect(now(page)).toHaveText(/AgriChain|GenSathi/);
    // The words of the one in the middle are in view, and lead to its case study.
    const name = (await now(page).textContent())!;
    await page.waitForTimeout(1200);
    const words = (await page.locator(".show-rail > [data-now] .show-words").boundingBox())!;
    expect(words.x).toBeGreaterThan(0); expect(words.x + words.width).toBeLessThan(1440); expect(words.y + words.height).toBeLessThan(900);
    await page.getByRole("link", { name: `Read the ${name} case study` }).click();
    await expect(page).toHaveURL(/\/projects\/(agrichain|gensathi)$/);
    expect(errors).toEqual([]);
  });

  test("can be swiped on a phone, and shows one at a time", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage();
    const errors = await visit(page, "/");
    await jump(page, ".show", "start");
    await expect(page.locator(".show")).toHaveAttribute("style", /--p:/); // it arrives already drawn, a moment before it can be moved
    await expect(now(page)).toHaveText("Maarg");
    const touch = await page.context().newCDPSession(page), at = (x: number) => [{ x, y: 300 }];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(330) });
    for (let x = 310; x >= 90; x -= 20) { await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(x) }); await page.waitForTimeout(16); }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(now(page)).toHaveText("Wanderly");
    await page.waitForTimeout(1200);
    const words = (await page.locator(".show-rail > [data-now] .show-words").boundingBox())!;
    expect(words.x).toBeGreaterThanOrEqual(0); expect(words.x + words.width).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test("comes to whichever project the keyboard reaches", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await visit(page, "/");
    await page.getByRole("link", { name: "Read the GenSathi case study" }).focus();
    await expect(now(page)).toHaveText("GenSathi");
    await expect(page.getByRole("link", { name: "Read the GenSathi case study" })).toBeInViewport();
    await expect(room(page)).toBeVisible(drawn);
    const first = page.getByRole("link", { name: "Read the Maarg case study" });
    await first.focus();
    await expect(now(page)).toHaveText("Maarg");
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
  });

  test("opens at the project a link names", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await visit(page, "/#project-agrichain");
    await expect(now(page)).toHaveText("AgriChain", { timeout: 10_000 });
  });

  test("is a plain list with reduced motion", async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: DESKTOP, reducedMotion: "reduce" })).newPage();
    const errors = await visit(page, "/");
    for (const name of ["Maarg", "GenSathi"]) await expect(page.locator(".show-words").getByRole("heading", { name })).toBeVisible();
    const tops = await page.locator(".show-rail > li").evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top));
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    expect(new Set(tops).size).toBe(tops.length);
    expect(errors).toEqual([]);
    await page.context().close();
  });
});

test("every menu link stops with the heading in clear view", async ({ page }) => {
  await visit(page, "/");
  const links = page.locator(".nav nav a"), header = (await page.locator(".nav").boundingBox())!;
  for (const link of await links.all()) {
    const id = (await link.getAttribute("href"))!.split("#")[1];
    const heading = page.locator(`#${id} :is(h1, h2)`).first(), top = async () => (await heading.boundingBox())!.y;
    await link.click();
    await expect.poll(top, { message: `${id} arrives`, timeout: 10_000 }).toBeLessThan(500);
    // The heading enters the viewport before smooth scrolling settles.
    await expect.poll(async () => Math.abs((await page.locator("#" + id).boundingBox())!.y),
      { message: id + " finishes scrolling", timeout: 10_000 }).toBeLessThan(3);
    await page.waitForTimeout(1200); // and stays there
    expect(await top(), id).toBeGreaterThan(header.y + header.height + 12);
    expect(await top(), id).toBeLessThan(500);
    // A scene fills the window, so the page stops exactly where it begins.
    expect(Math.abs((await page.locator(`#${id}`).boundingBox())!.y), `${id} begins at the top`).toBeLessThan(3);
  }
});

test.describe("a case study", () => {
  const over = (page: Page) => page.locator(".over:not(.gone)"), scrolled = (page: Page) => page.evaluate(() => Math.round(scrollY));
  /** Goes to the wall and opens the project that hangs in the middle. */
  async function open(page: Page) {
    await expect(room(page)).toBeVisible(drawn);
    await jump(page, ".show", "start");
    return clickMaarg(page);
  }

  async function clickMaarg(page: Page) {
    await expect(page.locator(".show-rail > [data-now] h3")).toHaveText("Maarg");
    const target = page.getByRole("link", { name: "Read the Maarg case study" });
    // A timer can expire without a single camera frame on software WebGL.
    // Move the pointer first so parallax is included in the stability check.
    await expect(target).toBeVisible({ timeout: 15_000 });
    const initial = (await target.boundingBox())!;
    await page.mouse.move(initial.x + initial.width / 2, initial.y + initial.height / 2);
    await expect.poll(() => target.evaluate(async el => {
      const box = el.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      for (let frame = 0; frame < 4; frame++) {
        await new Promise<void>(done => requestAnimationFrame(() => done()));
        const now = el.getBoundingClientRect();
        if (!el.contains(document.elementFromPoint(x, y)) ||
          Math.abs(now.x + now.width / 2 - x) + Math.abs(now.y + now.height / 2 - y) > 1) return false;
      }
      return true;
    }), { timeout: 15_000 }).toBe(true);
    const before = await scrolled(page);
    // Preserve the scroll position and let Playwright hit-test the link at click time.
    await target.click({ timeout: 15_000 });
    await expect(over(page).getByRole("heading", { level: 1, name: "Maarg" })).toBeVisible({ timeout: 15_000 });
    return before;
  }

  test("returns to the project wall after using See my projects", async ({ page }) => {
    await page.setViewportSize({ width: 946, height: 489 });
    await visit(page, "/#home");
    await expect(room(page)).toBeVisible(drawn);
    await page.getByRole("link", { name: "See my projects" }).click();
    await expect(page).toHaveURL(/#work$/);
    await expect.poll(async () => Math.abs((await page.locator("#work").boundingBox())!.y)).toBeLessThan(3);
    await clickMaarg(page);
    const back = page.getByRole("button", { name: "Back to the room" });
    await expect(back).toBeVisible({ timeout: 15000 });
    await back.click();
    await expect(page).toHaveURL(/\/#work$/);
    await expect(over(page)).toHaveCount(0);
    await expect(page.locator("main")).not.toHaveAttribute("inert");
  });

  test("opens over the room, and closes to exactly the same place", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const errors = await visit(page, "/"), before = await open(page);
    await expect(page).toHaveURL(/\/projects\/maarg$/);
    await expect(page).toHaveTitle(/^Maarg case study/);
    // What lies beneath cannot be reached, by nobody.
    expect(await page.locator("main").evaluate((el) => (el as HTMLElement).inert)).toBe(true);
    expect(await page.evaluate(() => !!document.activeElement?.closest(".over"))).toBe(true);
    await expect(page.locator(".over[data-there]")).toBeVisible(); // the camera has arrived
    await expect(over(page)).toHaveCSS("overflow-y", "auto");
    await page.mouse.move(700, 500);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => over(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(600);
    expect(await scrolled(page), "the page beneath stays").toBe(before);
    await page.keyboard.press("Escape");
    await expect(over(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/(#.*)?$/);
    expect(Math.abs((await scrolled(page)) - before)).toBeLessThan(2);
    expect(await page.locator("main").evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    await expect(page.getByRole("link", { name: "Read the Maarg case study" })).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("leads to the next one, and back to where that hangs in the room", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const errors = await visit(page, "/");
    await open(page);
    await over(page).getByRole("link", { name: /^Next project/ }).click();
    await expect(over(page).getByRole("heading", { level: 1, name: "Wanderly" })).toBeVisible();
    await expect(page).toHaveURL(/\/projects\/wanderly$/);
    expect(await over(page).evaluate((el) => el.scrollTop)).toBeLessThan(5);
    await over(page).getByRole("button", { name: /Back|Close/ }).first().click();
    await expect(over(page)).toHaveCount(0);
    await expect(page.locator(".show-rail > [data-now] h3")).toHaveText("Wanderly");
    expect(errors).toEqual([]);
  });

  test("is a page of its own when its address is opened", async ({ page }) => {
    const errors = await visit(page, "/projects/learning-hub");
    await expect(over(page)).toHaveCount(0);
    await expect(page.locator("main").getByRole("heading", { level: 1, name: "Learning Hub" })).toBeVisible();
    await expect(page).toHaveTitle(/^Learning Hub case study/);
    expect(errors).toEqual([]);
  });

  test("has a drawing whose parts, requests and size can be explored", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const errors = await visit(page, "/projects/maarg"), plan = page.getByRole("figure", { name: "Architecture of Maarg" }), note = plan.locator(".plan-note");
    await plan.scrollIntoViewIfNeeded();
    const part = plan.locator("[data-node]").first(), name = (await part.locator("strong").textContent())!;
    await whenAlive(async () => { await part.click(); await expect(part).toHaveAttribute("data-state", "on", { timeout: 700 }); });
    await expect(note).toContainText(name);
    await expect(plan.locator('[data-node][data-state="near"]').first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.move(5, 5); // the part under the pointer stays lit
    await expect(plan.locator('[data-node][data-state="on"]')).toHaveCount(0);
    // A request, step by step.
    await plan.locator(".plan-flows button").first().click();
    await expect(plan.locator('[data-node][data-state="on"]')).toHaveCount(2);
    await expect(plan.locator(".wide .pulse")).toHaveCount(1);
    const first = await note.locator(".say").textContent();
    await note.getByRole("button", { name: "Next step" }).click();
    await expect(note.locator(".say")).not.toHaveText(first!);
    // Closer, moved about, and whole again.
    const size = () => plan.locator(".plan-stage").evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);
    await plan.getByRole("button", { name: "Zoom in" }).click();
    expect(await size()).toBeGreaterThan(1.1);
    await plan.getByRole("button", { name: /Reset|whole/i }).click();
    expect(await size()).toBe(1);
    expect(errors).toEqual([]);
  });

  test("shows its drawing and all its words without JavaScript", async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP })).newPage();
    await page.goto("/projects/agrichain");
    await expect(page.locator("[data-node]").first()).toBeVisible();
    expect(await page.locator(".lines.wide .line").count()).toBeGreaterThan(5);
    await expect(page.getByRole("heading", { name: "What was hard" })).toBeVisible();
    await page.context().close();
  });

  test("fits a phone, also when it lies over the room", async ({ browser }) => {
    const page = await (await browser.newContext(PHONE)).newPage(), errors = await visit(page, "/");
    await jump(page, ".show", "start");
    await page.getByRole("link", { name: "Read the Maarg case study" }).tap();
    await expect(over(page).getByRole("heading", { level: 1, name: "Maarg" })).toBeVisible({ timeout: 15_000 });
    expect(await over(page).evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(390);
    const plan = over(page).getByRole("figure", { name: "Architecture of Maarg" });
    await plan.scrollIntoViewIfNeeded();
    const boxes = await plan.locator("[data-node]").evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right, r.height]; }));
    for (const [left, right, height] of boxes) { expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(390); expect(height).toBeGreaterThan(40); }
    expect(errors).toEqual([]);
    await page.context().close();
  });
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
    const study = page.locator(".over:not(.gone)");
    await expect(study.getByRole("heading", { level: 1 })).toHaveText("AgriChain");
    await page.keyboard.press("Escape"); // the list is still there, with its filter
    await expect(study).toHaveCount(0);
    await expect(page).toHaveURL(/\/projects\?tech=Solidity$/);
    await expect(rows).toHaveCount(1);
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
    for (const path of ["/", "/projects", "/projects/maarg", "/projects/wanderly", "/projects/agrichain", "/projects/gensathi", "/projects/learning-hub"]) {
      await visit(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    }
    await context.close();
  });
});
