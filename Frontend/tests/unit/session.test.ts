import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUNDLED } from "@/lib/content/bundled";
import { Content } from "@/lib/content/schema";
import { Session, type LiveEvents, type Parts } from "@/lib/guide/session";
import type { Call } from "@/lib/guide/tools";

const parsed = Content.parse(BUNDLED);
const content: Content = { ...parsed, sections: parsed.sections.filter((s) => s.shown), projects: parsed.projects.filter((p) => !p.archived) };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** A page, a voice and a microphone that do as they are told. */
function stage(over: Partial<Parts> = {}, prefs?: ConstructorParameters<typeof Session>[1]) {
  const did: Call[] = [], spoken: { text: string; loud: boolean; cut?: boolean }[] = [], moods: string[] = [], scrolled: number[] = [];
  const ear: { say: (text: string) => void; fail: (e: Error) => void; heard: (text: string) => void; opened: number } =
    { say: () => {}, fail: () => {}, heard: () => {}, opened: 0 };
  const parts: Parts = {
    content, service: { text: false, voice: false }, can: { listen: true, speak: true },
    body: {
      hold: (mood) => { moods.push(mood); return () => moods.push(`-${mood}`); },
      act: async (calls, signal) => { did.push(...calls); await new Promise((r) => setTimeout(r, 300)); return calls.map(() => !signal.aborted); },
      front: () => ({ page: undefined, project: undefined, section: "about" }),
      scroll: (way) => scrolled.push(way),
    },
    say: (text, loud, signal) => new Promise((done) => {
      const line = { text, loud, cut: false };
      spoken.push(line);
      const t = setTimeout(done, 2000);
      signal.addEventListener("abort", () => { line.cut = true; clearTimeout(t); done(); }, { once: true });
    }),
    listen: (heard, signal) => {
      ear.opened++;
      const words = new Promise<string>((done, fail) => { ear.say = done; ear.fail = fail; signal.addEventListener("abort", () => done(""), { once: true }); });
      ear.heard = heard;
      return { words, finish: () => ear.say("finished early") };
    },
    consult: vi.fn(async () => null), connect: vi.fn(async () => { throw new Error("not here"); }), close: vi.fn(),
    ...over,
  };
  const s = new Session(parts, prefs);
  return { s, parts, did, spoken, moods, scrolled, ear, last: () => s.state.lines.at(-1)!, said: () => s.state.lines.map((l) => l.text) };
}
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe("a conversation", () => {
  it("opens with a greeting and something to ask", () => {
    const { s } = stage();
    expect(s.state.lines).toHaveLength(1);
    expect(s.state.next.length).toBeGreaterThan(1);
    expect(s.state.status).toBe("ready");
  });

  it("answers, moves the page, shows what it did and offers more", async () => {
    const t = stage();
    void t.s.ask("  Tell me   about Maarg ");
    await settle(10);
    expect(t.s.state.lines.at(-2)).toMatchObject({ mine: true, text: "Tell me about Maarg" });
    expect(t.last().text).toContain("Maarg finds misplaced shipments");
    expect(t.last().doing).toBe(true);
    expect(t.did).toEqual([{ tool: "show_project", value: "maarg" }]);
    await settle(400);
    expect(t.last()).toMatchObject({ doing: false, did: ["Went to Maarg"] });
    expect(t.s.state.status).toBe("speaking");
    await settle(2000);
    expect(t.s.state.status).toBe("ready");
    expect(t.s.state.next.length).toBeGreaterThan(1);
    expect(t.moods).toEqual(["speaking", "-speaking"]);
  });

  it("remembers what is being talked about, and does not say its name again on the buttons", async () => {
    const t = stage();
    void t.s.ask("Tell me about Wanderly");
    await settle(3000);
    expect(t.s.short("How does Wanderly work?")).toBe("How does it work?");
    expect(t.s.short("What was hard about Wanderly?")).toBe("What was hard?");
    expect(t.s.short("Tell me about Maarg")).toBe("Tell me about Maarg");
    void t.s.ask("What is it built with?");
    await settle(3000);
    expect(t.last().text).toContain("Wanderly is built with");
  });

  it("is interrupted by the next question at once", async () => {
    const t = stage();
    void t.s.ask("Tell me about Maarg");
    await settle(500);
    void t.s.ask("What has he won?");
    await settle(10);
    expect(t.spoken[0].cut).toBe(true);
    expect(t.spoken).toHaveLength(2);
    await settle(3000);
    expect(t.s.state.status).toBe("ready");
  });

  it("lets go of an interrupted answer at once, so the next one stays where it was scrolled to", async () => {
    const t = stage();
    void t.s.ask("Tell me about Maarg");
    await settle(10);
    const first = t.last().id, line = () => t.s.state.lines.find((l) => l.id === first)!;
    expect(line().doing).toBe(true);
    void t.s.ask("What has he won?");
    const then = line();
    expect(then.doing).toBe(false);
    await settle(3000);
    expect(line()).toBe(then);
  });

  it("obeys short orders without writing them down", async () => {
    const t = stage({}, { sound: true });
    void t.s.ask("Tell me about Maarg");
    await settle(500);
    void t.s.ask("stop");
    expect(t.s.state.status).toBe("ready");
    expect(t.spoken[0].cut).toBe(true);
    const lines = t.s.state.lines.length;
    void t.s.ask("scroll down");
    expect(t.scrolled).toEqual([1]);
    void t.s.ask("mute");
    expect(t.s.state.sound).toBe(false);
    void t.s.ask("repeat that");
    await settle(10);
    expect(t.spoken.at(-1)?.text).toContain("Maarg finds");
    void t.s.ask("close");
    expect(t.parts.close).toHaveBeenCalled();
    expect(t.s.state.lines).toHaveLength(lines);
  });

  it("ignores an empty question, cuts a huge one and keeps the list short", async () => {
    const t = stage();
    await t.s.ask("   ");
    expect(t.s.state.lines).toHaveLength(1);
    void t.s.ask("x".repeat(5000));
    expect(t.s.state.lines[1].text).toHaveLength(400);
    for (let i = 0; i < 50; i++) void t.s.ask("Who are you?");
    await settle(3000);
    expect(t.s.state.lines.length).toBeLessThanOrEqual(60);
  });

  it("says so when he is asked to move and cannot", async () => {
    const t = stage();
    t.parts.body.front = () => ({ page: undefined, project: undefined, section: undefined, absent: "hidden" });
    void t.s.ask("dance");
    await settle(10);
    expect(t.last().text).toContain("hidden");
    expect(t.did).toEqual([]);
  });
});

describe("questions the rules cannot answer", () => {
  const paid = { text: true, voice: false };
  it("go to the language model when there is one, with the conversation so far", async () => {
    const consult = vi.fn(async () => ({ text: "A better answer.", calls: [{ tool: "open_resume" as const }], next: ["What has he won?"], sure: true }));
    const t = stage({ service: paid, consult });
    void t.s.ask("What has he won?");
    await settle(3000);
    void t.s.ask("Could he explain eventual consistency to a toddler?");
    await settle(3000);
    expect(consult).toHaveBeenCalledTimes(1);
    const [question, history] = consult.mock.calls[0] as unknown as [string, { you: string; him: string }[]];
    expect(question).toContain("toddler");
    expect(history).toHaveLength(1);
    expect(history[0].you).toBe("What has he won?");
    expect(t.last().text).toBe("A better answer.");
    expect(t.did.at(-1)).toEqual({ tool: "open_resume" });
    expect(t.moods).toContain("thinking");
  });
  it("get the rules' own answer if the model fails, says nothing or is not set up", async () => {
    for (const consult of [vi.fn(async () => null), vi.fn(async () => { throw new Error("down"); })]) {
      const t = stage({ service: paid, consult });
      void t.s.ask("Could he explain eventual consistency to a toddler?");
      await settle(3000);
      expect(consult).toHaveBeenCalled();
      expect(t.last().text.length).toBeGreaterThan(20);
      expect(t.s.state.status).toBe("ready");
    }
    const t = stage();
    void t.s.ask("Could he explain eventual consistency to a toddler?");
    await settle(3000);
    expect(t.parts.consult).not.toHaveBeenCalled();
  });
  it("are dropped if the visitor has moved on before the answer comes", async () => {
    const consult = vi.fn(() => new Promise<{ text: string; calls: []; next: []; sure: boolean }>((done) => setTimeout(() => done({ text: "Too late.", calls: [], next: [], sure: true }), 1000)));
    const t = stage({ service: paid, consult });
    void t.s.ask("Could he explain eventual consistency to a toddler?");
    await settle(200);
    void t.s.ask("What has he won?");
    await settle(5000);
    expect(t.said()).not.toContain("Too late.");
  });
  it("can go into the jar, already written down, and only when the visitor says so", async () => {
    const write = vi.fn(), t = stage({ write });
    void t.s.ask("What does he eat for breakfast?");
    await settle(3000);
    expect(t.s.state.next[0]).toBe("Write it down for the jar");
    expect(write).not.toHaveBeenCalled(); expect(t.did).toEqual([]); // he only offers it
    void t.s.ask("Write it down for the jar");
    await settle(3000);
    expect(write.mock.calls).toEqual([["What does he eat for breakfast?"]]);
    expect(t.did).toEqual([{ tool: "navigate_to_section", value: "questions" }]);
    void t.s.ask("Take me to the jar"); // that question has been dealt with
    await settle(3000);
    expect(write).toHaveBeenCalledTimes(1); expect(t.did).toHaveLength(2);
  });
  it("are not offered to a jar that is not there", async () => {
    const t = stage({ content: { ...content, sections: content.sections.filter((s) => s.id !== "questions") } });
    void t.s.ask("What does he eat for breakfast?");
    await settle(3000);
    expect(t.last().text).toContain("I do not have that"); expect(t.s.state.next.join()).not.toContain("jar");
  });
  it("come with a word about where they go", () => {
    expect(stage({ service: paid }).last().text).toContain("OpenAI");
    expect(stage().last().text).not.toContain("OpenAI");
  });
});

describe("a tour", () => {
  it("goes through every stop by itself, with time to read each, and ends", async () => {
    const t = stage();
    void t.s.ask("Give me the quick tour");
    await settle(10);
    expect(t.s.state.tour).toMatchObject({ at: 0, total: content.guide.quickTour.length, paused: false });
    expect(t.last().text).toBe(content.guide.quickTour[0].say);
    await settle(6000);
    expect(t.s.state.tour?.at).toBe(0); // still reading
    await settle(120_000);
    expect(t.s.state.tour).toBeNull();
    expect(t.did.map((c) => c.value)).toEqual(content.guide.quickTour.map((s) => s.project ?? s.section));
    expect(t.s.state.next.length).toBeGreaterThan(0);
    expect(t.last().did).toEqual([]); // its progress is already on screen
  });
  it("can be paused, continued, stepped through and ended", async () => {
    const t = stage();
    void t.s.tour("quickTour");
    await settle(500);
    t.s.hush();
    expect(t.s.state.tour).toMatchObject({ at: 0, paused: true });
    await settle(60_000);
    expect(t.s.state.tour?.at).toBe(0);
    void t.s.go(0);
    await settle(10);
    expect(t.s.state.tour?.paused).toBe(false);
    void t.s.step(1);
    void t.s.step(1);
    await settle(10);
    expect(t.s.state.tour?.at).toBe(2);
    void t.s.step(-1);
    await settle(10);
    expect(t.s.state.tour?.at).toBe(1);
    t.s.endTour();
    expect(t.s.state.tour).toBeNull();
    await settle(60_000);
    expect(t.s.state.tour).toBeNull();
  });
  it("waits when a question is asked, and offers to carry on", async () => {
    const t = stage();
    void t.s.tour("quickTour");
    await settle(500);
    void t.s.ask("What has he won?");
    await settle(4000);
    expect(t.s.state.tour).toMatchObject({ at: 0, paused: true });
    expect(t.s.state.next[0]).toBe("Continue the tour");
    void t.s.ask("Continue the tour");
    await settle(10);
    expect(t.s.state.tour?.paused).toBe(false);
  });
  it("passes over anything the owner has since hidden", async () => {
    const less = { ...content, sections: content.sections.filter((s) => s.id !== "achievements"), projects: content.projects.filter((p) => p.id !== "wanderly") };
    const t = stage({ content: less });
    void t.s.tour("quickTour");
    await settle(10);
    expect(t.s.state.tour?.total).toBe(content.guide.quickTour.length - 2);
  });
  it("stops when the window closes", async () => {
    const t = stage();
    void t.s.tour("fullTour");
    await settle(500);
    t.s.leave();
    expect(t.s.state.tour).toBeNull();
    const n = t.did.length;
    await settle(60_000);
    expect(t.did).toHaveLength(n);
  });
});

describe("speaking to him through the browser", () => {
  it("explains where the sound goes before the microphone is touched, and only once", async () => {
    const t = stage();
    t.s.mic();
    expect(t.s.state.consent).toBe("browser");
    expect(t.ear.opened).toBe(0);
    t.s.decline();
    expect(t.s.state.consent).toBeNull();
    t.s.mic();
    expect(t.s.allow()).toEqual(["browser"]);
    expect(t.ear.opened).toBe(1);
    const again = stage({}, { allowed: ["browser"] });
    again.s.mic();
    expect(again.ear.opened).toBe(1);
  });
  it("shows the words as they are heard, asks the question and answers aloud", async () => {
    const t = stage({}, { allowed: ["browser"] });
    t.s.mic();
    expect(t.s.state.status).toBe("listening");
    t.ear.heard("what has");
    expect(t.s.state.heard).toBe("what has");
    t.ear.say("What has he won?");
    await settle(10);
    expect(t.s.state.lines.at(-2)?.text).toBe("What has he won?");
    expect(t.spoken.at(-1)?.loud).toBe(true);
    expect(t.ear.opened).toBe(1);
  });
  it("stays silent if the visitor has turned the sound off", async () => {
    const t = stage({}, { allowed: ["browser"], sound: false });
    t.s.mic();
    t.ear.say("What has he won?");
    await settle(10);
    expect(t.spoken.at(-1)?.loud).toBe(false);
  });
  it("listens again after each answer only when asked to", async () => {
    const t = stage({}, { allowed: ["browser"] });
    t.s.setHandsFree(true);
    t.s.mic();
    t.ear.say("What has he won?");
    await settle(5000);
    expect(t.ear.opened).toBe(2);
    t.s.hush();
    await settle(5000);
    expect(t.ear.opened).toBe(2);
  });
  it.each([["not-allowed", /blocked/], ["audio-capture", /cannot find a microphone/], ["network", /cannot turn speech into text/]])("explains %s and leaves typing open", async (why, text) => {
    const t = stage({}, { allowed: ["browser"] });
    t.s.mic();
    t.ear.fail(new Error(why));
    await settle(10);
    expect(t.s.state.trouble).toMatch(text);
    expect(t.s.state.status).toBe("ready");
  });
  it("says when it heard nothing", async () => {
    const t = stage({}, { allowed: ["browser"] });
    t.s.mic();
    t.ear.say("");
    await settle(10);
    expect(t.s.state.trouble).toContain("did not catch");
  });
});

describe("a live call", () => {
  const paid = { text: true, voice: true };
  function call() {
    const line = { ask: vi.fn(), mute: vi.fn(), end: vi.fn() };
    let on!: LiveEvents, signal!: AbortSignal;
    const connect = vi.fn(async (events: LiveEvents, s: AbortSignal) => { on = events; signal = s; return line; });
    const t = stage({ service: paid, connect }, { allowed: ["live"] });
    return { ...t, line, connect, on: () => on, signal: () => signal };
  }

  it("needs its own agreement, because the sound goes somewhere else", () => {
    const t = stage({ service: paid }, { allowed: ["browser"] });
    t.s.mic();
    expect(t.s.state.consent).toBe("live");
    expect(t.parts.connect).not.toHaveBeenCalled();
  });
  it("writes down both sides, keeps the words in order and drops noises", async () => {
    const t = call();
    t.s.mic();
    await settle();
    expect(t.s.state).toMatchObject({ live: true, status: "listening" });
    t.on().you("a", null);
    t.on().him("b", "Maarg");
    t.on().you("a", "What is Maarg?");
    t.on().him("b", "Maarg is a project.");
    t.on().you("c", null);
    t.on().you("c", "");
    expect(t.said().slice(1)).toEqual(["What is Maarg?", "Maarg is a project."]);
    expect(t.s.state.lines[1].mine).toBe(true);
  });
  it("lets him move the page, but only in allowed ways, and answers him quickly", async () => {
    const t = call();
    t.s.mic();
    await settle();
    let answer = "";
    void t.on().call("show_project", { project_id: "maarg" }).then((r) => { answer = r; });
    await settle(400);
    expect(t.did).toEqual([{ tool: "show_project", value: "maarg" }]);
    expect(answer).toContain("Went to Maarg");
    expect(await t.on().call("delete_project", { project_id: "maarg" })).toContain("not something you can do");
    expect(await t.on().call("show_project", { project_id: "secret" })).toContain("not something you can do");
    expect(await t.on().call("start_quick_tour", {})).toContain(content.guide.quickTour[0].say);
  });
  it("points before it poses: talking does not cut a flight short", async () => {
    const t = call();
    t.s.mic();
    await settle();
    t.moods.length = 0;
    void t.on().call("show_project", { project_id: "maarg" });
    t.on().status("speaking");
    expect(t.moods).not.toContain("speaking");
    await settle(400);
    expect(t.moods).toContain("speaking");
  });
  it("goes on when something is typed, and can be muted", async () => {
    const t = call();
    t.s.mic();
    await settle();
    void t.s.ask("What has he won?");
    expect(t.line.ask).toHaveBeenCalledWith("What has he won?");
    expect(t.line.end).not.toHaveBeenCalled();
    expect(t.signal().aborted).toBe(false);
    t.s.mute();
    expect(t.line.mute).toHaveBeenLastCalledWith(true);
    expect(t.s.state.muted).toBe(true);
    t.s.mute();
    expect(t.line.mute).toHaveBeenLastCalledWith(false);
  });
  it("ends with the button, with the window, or from the other side", async () => {
    for (const end of [(t: ReturnType<typeof call>) => t.s.mic(), (t: ReturnType<typeof call>) => t.s.leave(), (t: ReturnType<typeof call>) => t.on().end("It went quiet.")]) {
      const t = call();
      t.s.mic();
      await settle();
      end(t);
      expect(t.line.end).toHaveBeenCalled();
      expect(t.s.state).toMatchObject({ live: false, status: "ready" });
      expect(t.signal().aborted).toBe(true);
    }
  });
  it("is called off if the visitor changes their mind while it is opening", async () => {
    const line = { ask: vi.fn(), mute: vi.fn(), end: vi.fn() };
    let ready = () => {};
    const connect = vi.fn(() => new Promise<typeof line>((done) => { ready = () => done(line); }));
    const t = stage({ service: paid, connect }, { allowed: ["live"] });
    t.s.mic();
    void t.s.ask("What has he won?");
    ready();
    await settle(10);
    expect(line.end).toHaveBeenCalled();
    expect(t.s.state.live).toBe(false);
    expect(t.last().text).toContain("CONVERGENCE");
  });
  it("falls back to the browser when the service is not there, after asking", async () => {
    const t = stage({ service: paid }, { allowed: ["live"] });
    t.s.mic();
    await settle();
    expect(t.s.state.consent).toBe("browser");
    t.s.allow();
    expect(t.ear.opened).toBe(1);
  });
  it("says plainly when nothing can listen", async () => {
    const t = stage({ service: paid, can: { listen: false, speak: true } }, { allowed: ["live"] });
    expect(t.s.state.mic).toBe(true);
    t.s.mic();
    await settle();
    expect(t.s.state.mic).toBe(false);
    expect(t.s.state.trouble).toContain("type instead");
  });
  it("explains a refused microphone", async () => {
    const t = stage({ service: paid, connect: async () => { throw new DOMException("no", "NotAllowedError"); } }, { allowed: ["live"] });
    t.s.mic();
    await settle();
    expect(t.s.state.trouble).toContain("blocked");
    expect(t.ear.opened).toBe(0);
  });
});
