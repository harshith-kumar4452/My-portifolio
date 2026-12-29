import { expect, test, type Page } from "@playwright/test";

/** A made-up microphone, so nothing here records anyone. */
test.use({
  // Adding simulated media must preserve the project's WebGL backend.
  launchOptions: async ({ launchOptions }, provide) => {
    await provide({ ...launchOptions, args: [
      ...(launchOptions.args ?? []),
      "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required",
    ] });
  },
  permissions: ["microphone"],
});

const guide = (page: Page) => page.getByRole("complementary", { name: "Mini Harshith, AI guide to this portfolio" });
const status = (page: Page) => guide(page).locator(".guide-head small");
const answer = (page: Page) => guide(page).locator(".line:not(.mine)").last();
const question = (page: Page) => guide(page).locator(".line.mine").last();
const speak = (page: Page) => page.getByRole("button", { name: "Speak your question" });

type World = { asked: number; tracks: MediaStreamTrack[]; ear?: { words(text: string, end?: boolean): void; fail(why: string): void }; far?: { channel?: RTCDataChannel; sent: Record<string, unknown>[] } };
declare global { interface Window { world: World; pickUp(offer: string): Promise<string> } }

async function visit(page: Page, browserSpeech: "works" | "missing" = "works") {
  await page.addInitScript((browserSpeech) => {
    try { localStorage.setItem("hk-mini", JSON.stringify({ hidden: true })); } catch {}
    const world: World = (window.world = { asked: 0, tracks: [] });
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (want) => {
      world.asked++;
      const stream = await real(want);
      world.tracks.push(...stream.getTracks());
      return stream;
    };
    /** Speech recognition that hears what the test tells it to. */
    class Ear {
      onresult?: (e: unknown) => void; onerror?: (e: unknown) => void; onend?: () => void;
      start() {
        world.ear = {
          words: (text, end = true) => { this.onresult?.({ results: [[{ transcript: text }]] }); if (end) this.onend?.(); },
          fail: (why) => { this.onerror?.({ error: why }); this.onend?.(); },
        };
      }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    }
    const kind = browserSpeech === "works" ? Ear : undefined;
    Object.defineProperty(window, "SpeechRecognition", { value: kind, configurable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: kind, configurable: true });
  }, browserSpeech);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  return errors;
}

async function open(page: Page) {
  await page.getByRole("button", { name: /^Ask me/ }).click({ timeout: 5000 });
  await expect(page.getByRole("textbox", { name: "Ask Mini Harshith" })).toBeVisible({ timeout: 20_000 });
}

test("asks before it listens, hears a question and answers it aloud", async ({ page }) => {
  const errors = await visit(page);
  await open(page);
  await speak(page).click();
  await expect(guide(page)).toContainText("This site does not record or keep it");
  expect(await page.evaluate(() => !!window.world.ear), "not listening before the visitor agrees").toBe(false);
  await page.getByRole("button", { name: "Not now" }).click();
  expect(await page.evaluate(() => !!window.world.ear)).toBe(false);
  await speak(page).click();
  await page.getByRole("button", { name: "Use the microphone" }).click();
  await expect(status(page)).toHaveText("Listening");
  await page.evaluate(() => window.world.ear!.words("what has he", false));
  await expect(page.getByRole("textbox", { name: "Ask Mini Harshith" })).toHaveValue("what has he");
  await page.evaluate(() => window.world.ear!.words("what has he won"));
  await expect(question(page)).toHaveText(/what has he won/);
  await expect(answer(page)).toContainText("1st place");
  await expect(page.getByRole("button", { name: "Speak answers aloud" })).toHaveAttribute("aria-pressed", "true");
  // Agreed to once, so the second time goes straight to listening.
  await speak(page).click();
  await expect(status(page)).toHaveText("Listening");
  expect(errors).toEqual([]);
});

test("a blocked microphone leads back to typing", async ({ page }) => {
  await visit(page);
  await open(page);
  await speak(page).click();
  await page.getByRole("button", { name: "Use the microphone" }).click();
  await page.evaluate(() => window.world.ear!.fail("not-allowed"));
  await expect(page.getByRole("alert").filter({ hasText: "microphone" })).toHaveText("The microphone is blocked for this site. You can type instead.");
  await page.getByRole("textbox", { name: "Ask Mini Harshith" }).fill("Who are you?");
  await page.keyboard.press("Enter");
  await expect(answer(page)).toContainText("Mini Harshith");
});

test("offers no microphone where the browser cannot listen", async ({ page }) => {
  await visit(page, "missing");
  await open(page);
  await expect(speak(page)).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Ask Mini Harshith" })).toBeEditable();
});

test.describe("a live call", () => {
  /** The other end of the call, inside the same page, in place of the paid service. */
  async function service(page: Page, answers = true) {
    await page.addInitScript(() => {
      window.pickUp = async (offer) => {
        const peer = new RTCPeerConnection(), far: NonNullable<World["far"]> = (window.world.far = { sent: [] });
        const audio = new AudioContext(), tone = audio.createOscillator(), out = audio.createMediaStreamDestination();
        tone.frequency.value = 420;
        tone.connect(out);
        tone.start();
        peer.ondatachannel = ({ channel }) => { far.channel = channel; channel.onmessage = ({ data }) => far.sent.push(JSON.parse(data)); };
        await peer.setRemoteDescription({ type: "offer", sdp: offer });
        out.stream.getTracks().forEach((t) => peer.addTrack(t, out.stream));
        await peer.setLocalDescription();
        while (peer.iceGatheringState !== "complete") await new Promise((r) => setTimeout(r, 30));
        return peer.localDescription!.sdp;
      };
    });
    await page.route("**/api/guide", async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const r = await route.fetch(), body = await r.json();
      body.service.voice = true;
      await route.fulfill({ response: r, json: body });
    });
    await page.route("**/api/guide/voice", async (route) => {
      if (!answers) return route.fulfill({ status: 429, json: { error: "used up" } });
      const sdp = await page.evaluate((offer) => window.pickUp(offer), route.request().postData()!);
      await route.fulfill({ status: 201, contentType: "application/sdp", body: sdp });
    });
  }
  const tell = (page: Page, ...events: Record<string, unknown>[]) => page.evaluate((events) => events.forEach((e) => window.world.far!.channel!.send(JSON.stringify(e))), events);
  const sent = (page: Page) => page.evaluate(() => window.world.far!.sent);

  async function call(page: Page) {
    await open(page);
    await speak(page).click();
    await expect(guide(page)).toContainText("Your voice goes to OpenAI");
    expect(await page.evaluate(() => window.world.asked), "microphone untouched before the visitor agrees").toBe(0);
    await page.getByRole("button", { name: "Use the microphone" }).click();
    await expect(status(page)).toHaveText(/^On a call/, { timeout: 20_000 });
    await expect.poll(() => sent(page)).toHaveLength(1); // he says hello first
  }

  test("is a conversation that moves the page and closes the microphone when it ends", async ({ page }) => {
    await service(page);
    const errors = await visit(page);
    await call(page);
    expect(await page.evaluate(() => window.world.tracks.map((t) => t.readyState))).toEqual(["live"]);

    await tell(page,
      { type: "input_audio_buffer.speech_started" }, { type: "input_audio_buffer.speech_stopped" }, { type: "input_audio_buffer.committed", item_id: "q1" },
      { type: "response.created" },
      { type: "conversation.item.input_audio_transcription.completed", item_id: "q1", transcript: "Tell me about Wanderly." },
      { type: "response.done", response: { status: "completed", output: [{ type: "function_call", name: "show_project", call_id: "c1", arguments: '{"project_id":"wanderly"}' }] } });
    await expect(question(page)).toHaveText(/Tell me about Wanderly/);
    await expect.poll(() => page.evaluate(() => document.querySelector("[data-lit]")?.textContent), { timeout: 15_000 }).toBe("Wanderly");
    await expect.poll(async () => (await sent(page)).map((e) => e.type)).toEqual(["response.create", "conversation.item.create", "response.create"]);

    await tell(page, { type: "output_audio_buffer.started" }, { type: "response.output_audio_transcript.delta", item_id: "a1", delta: "This is " }, { type: "response.output_audio_transcript.delta", item_id: "a1", delta: "Wanderly." });
    await expect(answer(page)).toContainText("This is Wanderly.");
    await expect(status(page)).toHaveText("On a call, speaking");

    // Something it must not do is refused, and it is told so.
    await tell(page, { type: "response.done", response: { status: "completed", output: [{ type: "function_call", name: "delete_project", call_id: "c2", arguments: "{}" }] } });
    await expect.poll(async () => JSON.stringify((await sent(page)).at(-2))).toContain("not something you can do");

    await page.getByRole("button", { name: "Mute the microphone" }).click();
    expect(await page.evaluate(() => window.world.tracks[0].enabled)).toBe(false);
    await page.getByRole("button", { name: "End the call" }).click();
    await expect(speak(page)).toBeVisible();
    expect(await page.evaluate(() => window.world.tracks.map((t) => t.readyState))).toEqual(["ended"]);
    expect(errors).toEqual([]);
  });

  test("ends when the window is closed", async ({ page }) => {
    await service(page);
    await visit(page);
    await call(page);
    await page.getByRole("button", { name: "Close the guide" }).click();
    await expect.poll(() => page.evaluate(() => window.world.tracks.map((t) => t.readyState))).toEqual(["ended"]);
  });

  test("falls back to the browser's own ears when the service is used up, after asking", async ({ page }) => {
    await service(page, false);
    await visit(page);
    await open(page);
    await speak(page).click();
    await page.getByRole("button", { name: "Use the microphone" }).click();
    await expect(guide(page)).toContainText("Your browser turns your speech into text", { timeout: 20_000 }); // Chrome can take seconds over its first call
    expect(await page.evaluate(() => window.world.tracks.map((t) => t.readyState))).toEqual(["ended"]);
    await page.getByRole("button", { name: "Use the microphone" }).click();
    await page.evaluate(() => window.world.ear!.words("who are you"));
    await expect(answer(page)).toContainText("Mini Harshith");
  });
});
