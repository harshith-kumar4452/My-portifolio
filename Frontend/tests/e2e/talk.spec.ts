import { expect, test, type Page } from "@playwright/test";

const DESKTOP = { width: 1440, height: 900 };
type Sound = { begun: number; ended: number; from: number; loud: number; ctx: BaseAudioContext };
declare global { interface Window { sounds: Sound[] } }

/** Writes down every sound the page plays, by the clock of the sound itself. */
const listen = (page: Page) => page.addInitScript(() => {
  window.sounds = [];
  const { start, stop } = AudioBufferSourceNode.prototype, mine = new WeakMap<AudioBufferSourceNode, Sound>();
  AudioBufferSourceNode.prototype.start = function (when = 0, from = 0) {
    const x = this.buffer!.getChannelData(0), s: Sound = { begun: Math.max(when, this.context.currentTime), ended: Infinity, from, loud: x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), ctx: this.context };
    mine.set(this, s); window.sounds.push(s);
    this.addEventListener("ended", () => { s.ended = Math.min(s.ended, this.context.currentTime); });
    start.call(this, when, from);
  };
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    const s = mine.get(this);
    if (s) s.ended = Math.min(s.ended, Math.max(when, this.context.currentTime));
    stop.call(this, when);
  };
});
const sounds = (page: Page) => page.evaluate(() => window.sounds.map(({ begun, ended, from, loud }) => ({ begun, ended, from, loud })));
/** Two voices at once would be heard here. */
async function neverTwo(page: Page) {
  const all = await sounds(page);
  all.forEach((s, i) => { if (i) expect(s.begun, `sound ${i} begins before the one before it has ended`).toBeGreaterThanOrEqual(all[i - 1].ended - 0.001); });
  return all.length;
}

async function open(page: Page, path = "/") {
  await listen(page);
  const errors: string[] = [], fetched: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (/\/voice\/|narrator|\.mp3/.test(r.url())) fetched.push(r.url()); });
  await page.goto(path);
  return { errors, fetched };
}
const box = (page: Page) => page.getByRole("region", { name: "Mini Harshith’s voice" });
const invite = (page: Page) => page.getByRole("button", { name: /^Let me talk you through it/ });
const button = (page: Page, name: string) => box(page).getByRole("button", { name, exact: true });
const phase = (page: Page, is: string | RegExp, timeout = 12_000) => expect(box(page)).toHaveAttribute("data-phase", is, { timeout });
const place = (page: Page, id: string) => page.evaluate((id) => { const el = document.querySelector(`[data-scene="${id}"]`)!, r = el.getBoundingClientRect(); scrollTo({ top: r.top + scrollY + 0.3 * Math.max(0, r.height - innerHeight), behavior: "instant" }); }, id);
/** What the captions say, without the way they are set. */
const caption = (page: Page) => box(page).locator(".voice-words p").innerText().then((t) => t.replace(/\s+/g, " ").trim());
async function begin(page: Page) {
  await invite(page).click({ timeout: 20_000 });
  await phase(page, "speaking");
}

test.describe("Mini Harshith's voice", () => {
  test.use({ viewport: DESKTOP });

  test("is not heard, and nothing of it is fetched, before somebody asks for it", async ({ page }) => {
    const { errors, fetched } = await open(page);
    await expect(invite(page)).toBeVisible();
    await expect(invite(page)).toContainText("AI voice");
    for (const id of ["about", "work", "contact"]) { await place(page, id); await page.waitForTimeout(700); }
    expect(await sounds(page)).toEqual([]);
    expect(fetched).toEqual([]);
    await expect(box(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("introduces each scene once, with captions that keep up with him, and never two lines at once", async ({ page }) => {
    const { errors, fetched } = await open(page);
    await begin(page);
    await expect(invite(page)).toHaveCount(0);
    expect(await caption(page)).toContain("Harshith Kumar");
    await expect(box(page)).toContainText("AI voice");
    await expect(page.getByRole("button", { name: "Let Mini Harshith talk" })).toHaveAttribute("aria-pressed", "true");

    // The word that lights up is the one that can be heard.
    const timing = await page.evaluate(async () => {
      const src = performance.getEntriesByType("resource").map((r) => r.name).find((n) => n.endsWith(".mp3"))!, { words } = await (await fetch(src.replace(".mp3", ".json"))).json() as { words: number[] };
      const off: number[] = [], [s] = window.sounds;
      for (let i = 0; i < 90; i++) {
        await new Promise(requestAnimationFrame);
        const heard = s.ctx.currentTime - s.begun - ((s.ctx as AudioContext).outputLatency || 0), lit = [...document.querySelectorAll<HTMLElement>(".voice-words [data-said]")].at(-1);
        if (!lit || heard < 0) continue;
        const n = Number(lit.dataset.word);
        off.push(Math.max(0, words[n] / 100 - heard, heard - (words[n + 1] ?? Infinity) / 100));
      }
      return { most: Math.max(...off), n: off.length };
    });
    expect(timing.n).toBeGreaterThan(20);
    expect(timing.most).toBeLessThan(0.15);

    // What was cut off in its first seconds may be said again, so he gets further than that, by his own clock.
    await expect.poll(() => page.evaluate(() => { const [s] = window.sounds; return s.ctx.currentTime - s.begun; }), { timeout: 8000 }).toBeGreaterThan(2.8);
    await place(page, "about");
    await expect.poll(() => caption(page).catch(() => ""), { timeout: 8000 }).toContain("I learn by shipping things");
    await phase(page, "speaking");
    // Past three scenes without stopping at any: only the last one is introduced.
    const before = await neverTwo(page);
    for (const id of ["stack", "education", "leadership"]) { await place(page, id); await page.waitForTimeout(150); }
    await phase(page, "speaking");
    await expect.poll(() => neverTwo(page)).toBe(before + 1);
    // Back to where he has been: he has said it.
    await place(page, "home"); await page.waitForTimeout(1500);
    await expect(box(page)).toHaveAttribute("data-phase", "quiet");
    expect(await neverTwo(page)).toBe(before + 1);
    expect((await sounds(page)).every((s) => s.loud > 0.2)).toBe(true);
    expect(fetched.length).toBeGreaterThan(3);
    expect(errors).toEqual([]);
  });

  test("can be paused, continued, skipped, repeated, muted and stopped", async ({ page }) => {
    const { errors } = await open(page);
    await begin(page); await page.waitForTimeout(1500);
    await button(page, "Pause").click(); await phase(page, "paused");
    const said = await box(page).locator("[data-said]").count();
    await page.waitForTimeout(900);
    expect(await box(page).locator("[data-said]").count()).toBe(said);
    await button(page, "Go on").click(); await phase(page, "speaking");
    const [first, second] = await sounds(page);
    expect(second.from, "he goes on where he was").toBeGreaterThan(0.6);
    expect(second.from).toBeLessThan(first.ended - first.begun);

    await button(page, "Mute").click();
    await expect(button(page, "Mute")).toHaveAttribute("aria-pressed", "true");
    await phase(page, "speaking");
    await button(page, "Captions").click();
    await expect(box(page).locator(".voice-words")).toHaveCount(0);
    await button(page, "Mute").click(); await button(page, "Mute").click(); // without the sound the captions are all there is
    await expect(box(page).locator(".voice-words")).toBeVisible();
    await button(page, "Mute").click();

    await button(page, "Skip this").click(); await phase(page, "quiet");
    await expect(button(page, "Skip this")).toHaveCount(0);
    await button(page, "Say it again").click(); await phase(page, "speaking");
    expect((await sounds(page)).at(-1)!.from).toBe(0);
    await button(page, "Stop talking").click();
    await expect(box(page)).toBeHidden();
    await expect(invite(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Let Mini Harshith talk" })).toHaveAttribute("aria-pressed", "false");
    const n = await neverTwo(page);
    await place(page, "contact"); await page.waitForTimeout(1500);
    expect((await sounds(page)).length).toBe(n);
    expect(errors).toEqual([]);
  });

  test("remembers the sound and the captions, but never talks again by itself", async ({ page }) => {
    await open(page);
    await begin(page);
    await button(page, "Mute").click();
    await page.reload();
    await expect(invite(page)).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await sounds(page)).toEqual([]);
    await begin(page);
    await expect(button(page, "Mute")).toHaveAttribute("aria-pressed", "true");
  });

  test("gives way to the guide, to the cube and to another tab", async ({ page }) => {
    const { errors } = await open(page);
    await expect(page.locator(".room[data-ready]")).toBeVisible({ timeout: 30_000 });
    await begin(page);
    await page.getByRole("button", { name: /^Ask me/ }).click();
    await expect(page.getByRole("button", { name: "Close the guide" })).toBeVisible({ timeout: 15_000 });
    await expect(box(page)).toBeHidden();
    await expect.poll(async () => (await sounds(page)).every((s) => s.ended < Infinity)).toBe(true);
    await page.getByRole("button", { name: "Close the guide" }).click();
    await place(page, "about"); await phase(page, "speaking");
    await place(page, "home"); await phase(page, "quiet");
    await button(page, "Let him talk").click(); await phase(page, "speaking");
    await page.getByRole("button", { name: "Play with the cube" }).click();
    await phase(page, "quiet");
    await page.keyboard.press("Escape");
    await button(page, "Say it again").click(); await phase(page, "speaking");
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    await phase(page, "paused");
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
    await phase(page, "speaking");
    await neverTwo(page);
    expect(errors).toEqual([]);
  });

  test("tells a case study when asked, and stops when the visitor leaves it", async ({ page }) => {
    const { errors } = await open(page, "/projects/maarg");
    await page.getByRole("button", { name: "Listen" }).click({ timeout: 15_000 });
    await phase(page, "speaking");
    expect(await caption(page)).toContain("Maarg");
    await expect(box(page).locator("img")).toBeVisible(); // there is no room here, so his picture stands for him
    await page.getByRole("button", { name: "Stop", exact: true }).click(); await phase(page, "quiet");
    await page.getByRole("button", { name: "Listen" }).click(); await phase(page, "speaking");
    await page.getByRole("link", { name: "All projects" }).first().click();
    await page.waitForURL("**/projects");
    await phase(page, "quiet"); await expect(box(page)).toBeHidden();
    await neverTwo(page);
    expect(errors).toEqual([]);
  });

  test("offers the story of the project that hangs in front of the visitor", async ({ page }) => {
    const { errors } = await open(page);
    await begin(page);
    await place(page, "work"); await phase(page, "speaking");
    await button(page, "Skip this").click(); await phase(page, "quiet");
    const offer = box(page).getByRole("button", { name: /^Hear about / });
    await expect(offer).toBeVisible();
    const name = (await offer.innerText()).replace("Hear about ", "");
    await offer.click(); await phase(page, "speaking");
    expect(await caption(page)).toContain(name.split(" ")[0]);
    // The wall moves on, and he does not go on about something that is no longer there.
    await page.evaluate(() => scrollBy({ top: innerHeight * 1.6, behavior: "instant" }));
    await phase(page, "quiet");
    await expect(offer).toBeVisible();
    await expect(offer).not.toHaveText(`Hear about ${name}`);
    await neverTwo(page);
    expect(errors).toEqual([]);
  });

  test("says it with captions alone when a recording cannot be had", async ({ page }) => {
    await page.route("**/*.mp3", (r) => r.abort());
    const { errors } = await open(page);
    await begin(page);
    expect(await caption(page)).toContain("Harshith Kumar");
    await expect(box(page)).toContainText("No sound for this one");
    const said = await box(page).locator("[data-said]").count();
    await expect.poll(() => box(page).locator("[data-said]").count()).toBeGreaterThan(said);
    expect(await sounds(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("can be used with the keyboard alone", async ({ page }) => {
    await open(page);
    await invite(page).focus({ timeout: 15_000 });
    await page.keyboard.press("Enter"); await phase(page, "speaking");
    await expect(button(page, "Pause")).toBeFocused();
    await page.keyboard.press("Enter"); await phase(page, "paused");
    await page.waitForTimeout(600); await page.keyboard.press("Enter"); await phase(page, "speaking");
    await page.keyboard.press("Tab"); await expect(button(page, "Skip this")).toBeFocused();
  });
});

test.describe("his voice without a room", () => {
  test.describe(() => {
    test.use({ viewport: DESKTOP, reducedMotion: "reduce" });
    test("works with reduced motion", async ({ page }) => {
      const { errors } = await open(page);
      await begin(page);
      await expect(box(page).locator("img")).toBeVisible();
      await place(page, "contact"); await phase(page, "speaking");
      await neverTwo(page);
      expect(errors).toEqual([]);
    });
  });
  test("works without WebGL", async ({ page }) => {
    await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return /webgl/.test(kind) ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest); } as typeof get; });
    const { errors } = await open(page);
    await begin(page);
    await expect(box(page).locator("img")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

/** Every visible word and control of the page that his box would lie on. */
const covered = (page: Page) => page.evaluate(() => {
  const mine = [...document.querySelectorAll(".voice-words, .voice-bar")].map((el) => el.getBoundingClientRect()).filter((r) => r.width);
  const hit = (r: DOMRect) => r.width > 1 && mine.some((m) => r.left < m.right - 2 && r.right > m.left + 2 && r.top < m.bottom - 2 && r.bottom > m.top + 2);
  const over: string[] = [], words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (words.nextNode()) {
    const node = words.currentNode, el = node.parentElement!;
    if (!node.textContent?.trim() || el.closest(".voice, .sr-only, [aria-hidden=true], script, style, noscript") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    range.selectNodeContents(node);
    if ([...range.getClientRects()].some(hit)) over.push(node.textContent.trim().slice(0, 50));
  }
  const inside = mine.every((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight);
  return { shown: mine.length, over, inside, wide: document.documentElement.scrollWidth - innerWidth };
});
const SCREENS = [
  { name: "a large screen", viewport: { width: 1920, height: 1080 } },
  { name: "a laptop", viewport: { width: 1440, height: 900 } },
  { name: "a small laptop", viewport: { width: 1180, height: 720 } },
  { name: "a tablet", viewport: { width: 820, height: 1180 }, hasTouch: true },
  { name: "a phone", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
];
for (const { name, ...device } of SCREENS) {
  test.describe(() => {
    test.use(device);
    test(`his captions leave the page readable on ${name}`, async ({ page }) => {
      const { errors } = await open(page);
      // Measure the finished layout, after shader compilation and the first room paint.
      await expect(page.locator(".room[data-ready] canvas")).toHaveCSS("opacity", "1", { timeout: 30_000 });
      await begin(page);
      for (const id of ["home", "about", "stack", "education", "leadership", "achievements", "work", "contact"]) {
        if (id !== "home") { await place(page, id); await expect(box(page)).toHaveAttribute("data-place", id); await phase(page, "speaking"); }
        // A new section can be selected while the previous line is still speaking.
        const speaking = page.locator(`.voice[data-place="${id}"][data-phase="speaking"]`);
        await expect(speaking.locator(".voice-words [data-said]").first(), id).toBeVisible({ timeout: 12_000 });
        await page.waitForTimeout(500);
        const { shown, over, inside, wide } = await covered(page);
        expect(shown, id).toBe(2);
        expect(inside, `${id}: all of it is in the window`).toBe(true);
        expect(wide, `${id}: nothing sticks out`).toBeLessThanOrEqual(0);
        // On a phone there is no free half, so his captions pass over the lower part of the words, which can be scrolled.
        if (device.viewport.width > 900) expect(over, `${id}: words under his captions`).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  });
}

test("captions clear the contact heading on a short phone", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  await open(page);
  await begin(page);
  await place(page, "contact");
  await expect(box(page)).toHaveAttribute("data-place", "contact");
  await phase(page, "speaking");
  const words = box(page).locator(".voice-words");
  await expect(words).toBeVisible();
  await expect.poll(async () => {
    const panel = (await box(page).boundingBox())!, heading = (await page.locator("#contact h2").boundingBox())!;
    return panel.y + panel.height <= heading.y || panel.y >= heading.y + heading.height;
  }).toBe(true);
  await page.close();
});
