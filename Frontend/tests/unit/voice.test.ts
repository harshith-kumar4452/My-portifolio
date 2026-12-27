import { existsSync, readFileSync, statSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bundled } from "@/lib/content/bundled";
import { linesOf, recordingOf, SPEAKERS } from "@/lib/voice/lines";
import { Narrator } from "@/lib/voice/narrator";
import { Player, type Output, type Take } from "@/lib/voice/player";
import { MOUTHS, shapesOf, VOWELS } from "@/lib/voice/sounds";
import { captionsOf, follow, keyOf, loudness, speechAt, stretches, wordsOf, type Line, type Timing } from "@/lib/voice/take";
import real from "./loud.json";

const lines = Object.values(linesOf(bundled));
const timingOf = (speaker: string, text: string): Timing => JSON.parse(readFileSync(`public/voice/${speaker}/${keyOf(text)}.json`, "utf8"));
const takes = Object.keys(SPEAKERS).flatMap((speaker) => lines.map((line) => ({ speaker, line, t: timingOf(speaker, line.text) })));

describe("what he says on the site", () => {
  it("has a line for every place he can be in, and none for a section nobody sees", () => {
    const ids = lines.map((l) => l.id);
    expect(ids).toEqual(["home", "about", "stack", "education", "leadership", "achievements", "work", "questions", "thanks", "contact", "project-maarg", "project-wanderly", "project-agrichain", "project-gensathi", "project-learning-hub"]);
    expect(linesOf({ ...bundled, voice: { ...bundled.voice, on: false } })).toEqual({});
  });
  it("never goes on for long", () => {
    for (const { speaker, line, t } of takes) expect(t.seconds, `${speaker}, ${line.id}`).toBeLessThan(17);
  });
  it("is recorded in every voice, in small files", () => {
    for (const speaker of Object.keys(SPEAKERS)) for (const { id, text } of lines) {
      const file = `public/voice/${speaker}/${keyOf(text)}.mp3`;
      expect(existsSync(file), `${speaker} has not said “${id}” yet: run voice/make.py`).toBe(true);
      expect(statSync(file).size).toBeLessThan(125_000);
      expect(SPEAKERS[speaker].lines[keyOf(text)]).toBeGreaterThan(id === "thanks" ? 1 : 4);
    }
  });
  it("uses the owner's own recording for the wording it was made for, and nothing for one that nobody has said", () => {
    const { text } = lines[0], own = { ...bundled, voice: { ...bundled.voice, own: [{ key: keyOf(text), src: "/files/me.mp3" }] } };
    expect(recordingOf(bundled, text)).toEqual({ src: `/voice/fenrir/${keyOf(text)}.mp3`, timed: true });
    expect(recordingOf(own, text)).toEqual({ src: "/files/me.mp3", timed: false });
    expect(recordingOf(own, `${text} And more.`)).toEqual({ src: null, timed: false });
    expect(recordingOf({ voice: { ...bundled.voice, speaker: "nobody" } }, text)).toEqual({ src: null, timed: false });
  });
  it("counts the same wording as the same, however its quotes and spaces are typed", () => {
    expect(keyOf("I'm  here\n now ")).toBe(keyOf("I’m here now"));
    expect(keyOf("I’m here now")).not.toBe(keyOf("I’m here now."));
  });
});

describe("the mouth in the recordings", () => {
  it("has a moment for every word and every sound, in order", () => {
    for (const { speaker, line, t } of takes) {
      const what = `${speaker}, ${line.id}`;
      expect(t.words.length, what).toBe(wordsOf(line.text).length);
      expect([t.at.length, t.power.length], what).toEqual([t.shapes.length, t.shapes.length]);
      expect([...t.shapes].every((s) => s in MOUTHS), what).toBe(true);
      expect(t.at, what).toEqual([...t.at].sort((a, b) => a - b));
      expect(t.words, what).toEqual([...t.words].sort((a, b) => a - b));
      expect(t.words.at(-1)! / 100, what).toBeLessThan(t.seconds);
      expect(t.beats.length, what).toBeGreaterThan(1);
    }
  });
  it("is shut before he begins, between sentences and at the end", () => {
    for (const { line, t } of takes) {
      const open = (s: number) => Object.values(speechAt(t, s).mouth).reduce((a, b) => a + b, 0);
      expect(open(0)).toBe(0);
      expect(open(t.seconds - 0.1)).toBe(0);
      const words = wordsOf(line.text), ends = words.flatMap((w, i) => (/[.?!]$/.test(w) && w !== "B.S." && i < words.length - 1 ? [t.words[i + 1] / 100] : []));
      for (const next of ends) expect(open(next - 0.12), `${line.id} before ${next}`).toBe(0);
    }
  });
  it("closes the lips for m, b and p, and opens for vowels", () => {
    for (const { line, t } of takes) for (let i = 0; i < t.shapes.length; i++) {
      const { mouth } = speechAt(t, t.at[i] / 100 - 0.05);
      if (t.shapes[i] === "m" && t.at[i + 1] > t.at[i]) expect(mouth.MBP, `${line.id} at ${t.at[i]}`).toBe(1);
    }
    const loud = takes[0].t, i = [...loud.shapes].findIndex((s, n) => s === "a" && loud.power[n] === "9" && loud.at[n + 1] > loud.at[n] + 1);
    expect(speechAt(loud, loud.at[i] / 100 - 0.05).mouth.AA).toBeGreaterThan(0.9);
  });
  it("stresses some words, for a moment each", () => {
    const { t } = takes[0], at = t.beats[1] / 100;
    expect(speechAt(t, at + 0.03).beat).toBeGreaterThan(0.8);
    expect(speechAt(t, at + 0.4).beat).toBe(0);
  });
});

describe("captions", () => {
  it("show every word once, in short pieces, one after the other", () => {
    for (const { line, t } of takes) {
      const list = captionsOf(line.text, t);
      expect(list.map((c) => c.text).join(" ")).toBe(wordsOf(line.text).join(" "));
      let n = 0;
      list.forEach((c, i) => {
        expect(c.first).toBe(n);
        n += wordsOf(c.text).length;
        expect(c.text.length, c.text).toBeLessThanOrEqual(92);
        expect(c.to - c.from, c.text).toBeGreaterThan(0.6);
        if (i) expect(c.from).toBe(list[i - 1].to);
      });
    }
  });
  it("do not break after an abbreviation", () => {
    const text = "A B.S. in Data Science and a B.Tech in Computer Science, both at once, here in Hyderabad and online.";
    expect(captionsOf(text, follow(text)).every((c) => !c.text.endsWith("B.S."))).toBe(true);
  });
});

describe("a recording that comes without timing", () => {
  // How loud four of the recordings really are, in every hundredth of a second, from 0 to 9.
  it("gets word times close to the real ones", () => {
    const off: number[] = [];
    for (const { speaker, line, loud } of real) {
      const { text } = lines.find((l) => l.id === line)!, t = timingOf(speaker, text), guess = follow(text, Float32Array.from(loud, (d) => Number(d) / 9));
      expect(guess.words.length).toBe(t.words.length);
      expect(guess.at).toEqual([...guess.at].sort((a, b) => a - b));
      guess.words.forEach((w, i) => off.push(Math.abs(w - t.words[i]) / 100));
    }
    off.sort((a, b) => a - b);
    expect(off[Math.floor(off.length / 2)]).toBeLessThan(0.12);
    expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(0.32);
  });
  it("works for a line that has no sound at all, and for silence", () => {
    const text = "Hello there. This one has no sound.", t = follow(text);
    expect(t.words.length).toBe(7);
    expect(t.seconds).toBeGreaterThan(1.8);
    expect(t.seconds).toBeLessThan(5);
    expect(follow(text, new Float32Array(300)).words.length).toBe(7);
    expect(follow("Hi", new Float32Array(100).fill(1, 20, 60)).words).toEqual([20]);
  });
  it("measures loudness in hundredths of a second, and finds where somebody speaks", () => {
    const rate = 24_000, x = new Float32Array(rate * 2).map((_, i) => (i > rate * 0.5 && i < rate * 1.2 ? Math.sin(i / 9) * 0.4 : 0)), loud = loudness(x, rate);
    expect(loud.length).toBe(200);
    expect(stretches(loud)).toEqual([[50, 120]]);
  });
  it("knows that English is not spelled as it sounds", () => {
    expect(shapesOf("the ship")).toHaveLength(8);
    expect(shapesOf("map")).toBe("mam");
    expect(shapesOf("made")[3]).toBe(shapesOf("made")[2]);
    expect([...shapesOf("tight")].filter((s) => VOWELS.includes(s)).length).toBeGreaterThan(1);
  });
});

/** A voice that only writes down what it was asked to do. */
class Pretend implements Output {
  onhalt: (() => void) | null = null;
  log: { id: string; from: number; begun: number; ended: number }[] = [];
  muted = false;
  slow = 0;
  expected: string[] = [];
  async load(line: Line): Promise<Take> { if (this.slow) await new Promise((r) => setTimeout(r, this.slow)); return { line, timing: follow(line.text), sound: line.src ? ({} as AudioBuffer) : null }; }
  expect(line: Line) { this.expected.push(line.id); }
  mute(yes: boolean) { this.muted = yes; }
  play(take: Take, from: number, ended: () => void) {
    const run = { id: take.line.id, from, begun: Date.now(), ended: Infinity }, stop = (after: number) => { run.ended = Math.min(run.ended, Date.now() + after); };
    this.log.push(run);
    const timer = setTimeout(() => { stop(0); ended(); }, (take.timing.seconds - from) * 1000);
    return { at: () => from + (Date.now() - run.begun) / 1000, stop: (fade: number) => { clearTimeout(timer); stop(fade * 1000); } };
  }
  get said() { return this.log.map((x) => x.id); }
  /** Whether two sounds could ever be heard together. */
  get overlaps() { return this.log.some((a, i) => i > 0 && a.begun < this.log[i - 1].ended); }
}
const line = (id: string, text = "This is one sentence of his. And this is another one, a little longer."): Line => ({ id, text, src: `/voice/x/${id}.mp3`, timed: true });
const [home, about, work] = ["home", "about", "work"].map((id) => line(id));

describe("when he speaks", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const make = () => { const out = new Pretend(), n = new Narrator(out); return { out, n, wait: (ms: number) => vi.advanceTimersByTimeAsync(ms) }; };

  it("says nothing before somebody asks him to", async () => {
    const { out, n, wait } = make();
    n.arrive(home); await wait(3000); n.arrive(about); await wait(3000);
    expect(out.said).toEqual([]);
    expect(out.expected).toEqual([]);
  });
  it("starts at once when he is turned on, also if he only learns afterwards where the visitor is", async () => {
    const a = make(); a.n.arrive(home); a.n.guide(true); await a.wait(1);
    expect(a.out.said).toEqual(["home"]);
    const b = make(); b.n.guide(true); b.n.arrive(about); await b.wait(1);
    expect(b.out.said).toEqual(["about"]);
  });
  it("introduces a scene once the visitor stays there, and only the first time", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(9000);
    expect(n.state.phase).toBe("quiet");
    n.arrive(about); await wait(300); n.stir(); await wait(300); n.stir(); await wait(300);
    expect(out.said).toEqual(["home"]); // the page has not been still yet
    await wait(300);
    expect(out.said).toEqual(["home", "about"]);
    await wait(9000); n.arrive(home); await wait(3000);
    expect(out.said).toEqual(["home", "about"]);
  });
  it("lets go of a line when the visitor goes on, and begins it again only if it had hardly begun", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(1000);
    n.arrive(about); expect(n.state).toMatchObject({ phase: "quiet", line: null });
    n.arrive(home); await wait(500);
    expect(out.said).toEqual(["home", "home"]);
    await wait(3000); n.arrive(about); n.arrive(home); await wait(2000);
    expect(out.said).toEqual(["home", "home"]);
    expect(out.overlaps).toBe(false);
  });
  it("does not start over when a visitor opens the case study he is talking about", async () => {
    const { out, n, wait } = make(), maarg = line("project-maarg");
    n.arrive(work); n.say(maarg); await wait(1000); n.arrive(maarg); await wait(500);
    expect(out.said).toEqual(["project-maarg"]);
    expect(n.state.phase).toBe("speaking");
  });
  it("forgets a line that arrives after the visitor has left", async () => {
    const { out, n, wait } = make();
    out.slow = 800;
    n.arrive(home); n.guide(true); await wait(100); expect(n.state.phase).toBe("loading");
    n.guide(false); await wait(2000);
    expect(out.said).toEqual([]);
  });
  it("goes on after a pause with the word he was saying", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(1500); n.pause();
    expect(n.state.phase).toBe("paused");
    expect(n.speech()).toBeNull();
    await wait(5000); n.resume(); await wait(1);
    const words = follow(home.text).words.map((w) => w / 100), { from } = out.log[1];
    expect(from).toBeLessThan(1.5);
    expect(Math.min(...words.map((w) => Math.abs(w - 0.04 - from)))).toBeLessThan(0.001);
    expect(n.speech()).not.toBeNull();
  });
  it("can be skipped, and asked to say it again", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(400); n.skip(); await wait(3000);
    expect(n.state).toMatchObject({ phase: "quiet", line: { id: "home" } });
    expect(out.said).toEqual(["home"]);
    n.replay(); await wait(200);
    expect(out.said).toEqual(["home", "home"]);
  });
  it("is quiet while the guide is open, and says what is left to say afterwards", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(1000);
    n.hush("guide", true); expect(n.state).toMatchObject({ phase: "quiet", hushed: true });
    n.arrive(about); n.say(work); n.replay(); await wait(4000);
    expect(out.said).toEqual(["home"]);
    n.hush("guide", false); await wait(1000);
    expect(out.said).toEqual(["home", "about"]);
  });
  it("waits while the visitor looks at another tab, unless they had paused him themselves", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(1200);
    n.hush("away", true, true); expect(n.state.phase).toBe("paused"); await wait(60_000);
    n.hush("away", false); await wait(1); expect(n.state.phase).toBe("speaking");
    await wait(300); n.pause(); n.hush("away", true, true); n.hush("away", false);
    expect(n.state.phase).toBe("paused");
    expect(out.overlaps).toBe(false);
  });
  it("shows the captions when the sound is turned off", async () => {
    const { out, n } = make();
    n.caption(false); n.mute(true);
    expect([out.muted, n.state.captions]).toEqual([true, true]);
    n.mute(false); expect(out.muted).toBe(false);
  });
  it("pauses when the device takes the sound away", async () => {
    const { out, n, wait } = make();
    n.arrive(home); n.guide(true); await wait(500); out.onhalt!();
    expect(n.state.phase).toBe("paused");
  });
  it("never lets two lines be heard together, whatever happens in whatever order", async () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
    for (let round = 0; round < 60; round++) {
      const { out, n, wait } = make(), all = [home, about, work, line("project-maarg")];
      out.slow = pick([0, 0, 120, 700]);
      n.guide(true);
      for (let i = 0; i < 40; i++) {
        pick([() => n.arrive(pick([...all, null])), () => n.say(pick(all)), () => n.pause(), () => n.resume(), () => n.skip(), () => n.replay(), () => n.stir(), () => n.guide(random() < 0.7),
          () => n.hush("guide", random() < 0.4), () => n.hush("away", random() < 0.4, true), () => n.mute(random() < 0.5)])();
        await wait(pick([0, 1, 40, 130, 500, 1700]));
        const playing = out.log.filter((x) => x.ended > Date.now()).length;
        expect(playing).toBe(n.state.phase === "speaking" ? 1 : playing);
        expect(playing).toBeLessThan(2);
      }
      expect(out.overlaps).toBe(false);
    }
  });
});

/** A computer whose sound sleeps until it is needed and takes its time to wake up. It says that it is running long before it is. */
class Sleepy {
  state = "suspended"; onstatechange: (() => void) | null = null; destination = {}; outputLatency = 0;
  begun: number[] = []; woken = 0;
  private stood = 0; private since = Infinity;
  constructor(public slow = 3000) {}
  get currentTime() { return this.stood + Math.max(0, Date.now() - this.since) / 1000; }
  async resume() { if (this.state === "running") return; this.woken++; this.since = Date.now() + this.slow; this.state = "running"; }
  async suspend() { this.stood = this.currentTime; this.since = Infinity; this.state = "suspended"; }
  async decodeAudioData() { return { sampleRate: 100, getChannelData: () => new Float32Array(400).fill(0.5) }; }
  createGain() { const gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} }; return { connect: (x: unknown) => x, gain }; }
  createBufferSource() { return { connect: (x: unknown) => x, start: (at: number) => { this.begun.push(at); }, stop() {}, onended: null }; }
}

describe("the sound itself", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
  const words = follow(home.text);
  const speaker = (slow?: number) => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith(".json") ? Response.json(words) : new Response("sound"))));
    const ctx = new Sleepy(slow), n = new Narrator(new Player(ctx as unknown as AudioContext));
    return { ctx, n, wait: (ms: number) => vi.advanceTimersByTimeAsync(ms) };
  };
  it("is waited for: he only turns to the visitor until it can really be heard", async () => {
    const { ctx, n, wait } = speaker(3000);
    n.arrive(home); n.guide(true); await wait(2900);
    expect(n.state.phase).toBe("loading");
    expect(n.speech()).toEqual({ mouth: {}, beat: 0 });
    expect(ctx.begun).toEqual([]);
    await wait(200);
    expect(n.state).toMatchObject({ phase: "speaking", silent: false });
    await wait(1000);
    expect(n.at()).toBeGreaterThan(0.9);
  });
  it("is woken again after a long pause, and goes on where he was", async () => {
    const { ctx, n, wait } = speaker(1600);
    n.arrive(home); n.guide(true); await wait(4000); n.pause();
    const at = n.at();
    expect(at).toBeGreaterThan(1.5);
    await wait(60_000);
    expect(ctx.state).toBe("suspended");
    n.resume(); await wait(500);
    expect(n.state.phase).toBe("loading");
    expect(n.at()).toBe(at); // the captions do not jump meanwhile
    await wait(1500);
    expect(n.state).toMatchObject({ phase: "speaking", silent: false });
    await wait(500);
    expect(n.at()).toBeGreaterThan(at + 0.4);
  });
  it("stays awake for a while between two lines, and then goes to sleep", async () => {
    const { ctx, n, wait } = speaker(1600);
    n.arrive(home); n.guide(true); await wait(3000); n.arrive(null); await wait(20_000);
    expect(ctx.state).toBe("running");
    n.arrive(about); await wait(600);
    expect(n.state.phase).toBe("speaking"); // at once, because it did not have to be woken
    n.guide(false); await wait(50_000);
    expect(ctx.state).toBe("suspended");
  });
  it("does not leave the visitor waiting on a device that never makes a sound", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { n, wait } = speaker(Infinity);
    n.arrive(home); n.guide(true); await wait(9000);
    expect(n.state).toMatchObject({ phase: "speaking", silent: true });
    await wait(1000);
    expect(n.at()).toBeGreaterThan(0.9);
  });
  it("goes on with captions alone when a recording cannot be fetched", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const take = await new Player(new Sleepy(0) as unknown as AudioContext).load(home);
    expect(take.sound).toBeNull();
    expect(take.timing.words.length).toBe(wordsOf(home.text).length);
  });
  it("waits for the last sound to fade by the audio's own clock, also while that stands still", () => {
    const begun: number[] = [], ramp = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} };
    const node = () => ({ connect: (x: unknown) => x, gain: ramp }), source = () => ({ connect: (x: unknown) => x, start: (at: number) => begun.push(at), stop() {} });
    const clock = { state: "running", currentTime: 0, createGain: node, createBufferSource: source, destination: {}, suspend: async () => {} };
    const p = new Player(clock as unknown as AudioContext), take = { line: home, sound: {}, timing: { seconds: 5, words: [], at: [], shapes: "", beats: [] } } as unknown as Take;
    p.play(take, 0, () => {}).stop(0.22);
    p.play(take, 0, () => {}).stop(0.1);
    clock.currentTime = 9;
    p.play(take, 0, () => {});
    expect(begun[1]).toBeGreaterThanOrEqual(0.22);
    expect(begun[2]).toBeCloseTo(9.03);
  });
  it("does without a sound where the browser has none", async () => {
    const p = new Player(null), take = await p.load(home);
    expect(take.sound).toBeNull();
    p.mute(true);
    const run = p.play(take, 1, () => {});
    expect(run.at()).toBeGreaterThanOrEqual(1);
    run.stop(0);
  });
});
