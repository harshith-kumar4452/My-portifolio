import { follow, loudness, type Line, type Timing } from "./take";

/** A line that is ready to be said. */
export type Take = { line: Line; timing: Timing; sound: AudioBuffer | null };
export type Sounding = { /** How far he is, in seconds. */ at(): number; stop(fade: number): void };

/**
 * Whatever makes the sound. The narrator knows nothing else about a voice, and the character knows even less: only how
 * his mouth stands at a moment (`speechAt`). A live speech service could take this place without either of them noticing.
 */
export interface Output {
  /** Never fails: a line whose sound cannot be had comes without one. */
  load(line: Line): Promise<Take>;
  /** Fetches a line that will probably be next. */
  expect(line: Line): void;
  play(take: Take, from: number, ended: () => void): Sounding;
  mute(yes: boolean): void;
  /** The device has taken the sound away, for a phone call for example. */
  onhalt: (() => void) | null;
}

/** The first sound can take a computer several seconds. After that the captions carry the line alone. */
const PATIENCE = 8000;
/** How long the sound stays awake for the next line. Waking it again takes more than a second on some computers. */
const REST = 45_000;

const silent = (line: Line): Take => ({ line, timing: follow(line.text), sound: null });
const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r; };

/** Plays recordings with the browser's own audio, whose clock is exact enough to move a mouth by. */
export class Player implements Output {
  onhalt: (() => void) | null = null;
  private out: GainNode | null = null;
  private files = new Map<string, Promise<[ArrayBuffer, Timing | null]>>();
  /** The last two, for whoever wants to hear one again. Unpacked they are thirty times as large. */
  private takes: Take[] = [];
  private busy = false;
  /** Until when the last sound can be heard, by the audio's own clock. That one may stand still for a while when a device wakes up. */
  private clear = 0;
  private rest: ReturnType<typeof setTimeout> | undefined;

  constructor(private ctx: AudioContext | null) {
    if (!ctx) return;
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
    ctx.onstatechange = () => { if (this.busy && ctx.state !== "running") this.onhalt?.(); };
  }

  private fetch(src: string, timed: boolean) {
    let file = this.files.get(src);
    if (!file) {
      file = Promise.all([get(src).then((r) => r.arrayBuffer()), timed ? get(src.replace(/\.\w+$/, ".json")).then((r) => r.json() as Promise<Timing>).catch(() => null) : null]);
      file.catch(() => this.files.delete(src)); // so that it can be tried again
      this.files.set(src, file);
    }
    return file;
  }

  private nap() { clearTimeout(this.rest); this.rest = setTimeout(() => void this.ctx?.suspend(), REST); }

  /** Waits until the sound's clock really moves. A device that sleeps says that it is running long before anybody can hear it. */
  private async wake(ctx: AudioContext) {
    const since = ctx.currentTime, late = performance.now() + PATIENCE;
    this.nap();
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    while (ctx.state !== "running" || ctx.currentTime <= since) {
      if (performance.now() > late) throw new Error("This device does not make a sound.");
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  expect({ src, timed }: Line) {
    const { ctx } = this;
    if (!src || !ctx) return;
    if (ctx.state === "suspended") { void ctx.resume().catch(() => {}); this.nap(); }
    if (!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) void this.fetch(src, timed).catch(() => {});
  }

  async load(line: Line): Promise<Take> {
    const { ctx } = this, had = this.takes.find((t) => t.line.src === line.src);
    if (!line.src || !ctx) return silent(line);
    try {
      if (had) { await this.wake(ctx); return had; }
      const [[bytes, timing]] = await Promise.all([this.fetch(line.src, line.timed), this.wake(ctx)]);
      const sound = await ctx.decodeAudioData(bytes.slice(0)); // decoding takes the bytes away
      const take = { line, sound, timing: timing ?? follow(line.text, loudness(sound.getChannelData(0), sound.sampleRate)) };
      this.takes = [take, ...this.takes].slice(0, 2);
      return take;
    } catch (e) {
      console.warn("This line has no sound, so it is shown as text only.", e);
      return silent(line);
    }
  }

  play({ sound, timing }: Take, from: number, ended: () => void): Sounding {
    const { ctx, out } = this, { seconds } = timing;
    if (!sound || !ctx || !out) {
      const since = performance.now() - from * 1000, timer = setTimeout(ended, (seconds - from) * 1000);
      return { at: () => Math.min(seconds, (performance.now() - since) / 1000), stop: () => clearTimeout(timer) };
    }
    clearTimeout(this.rest);
    this.busy = true;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), start = Math.max(ctx.currentTime + 0.03, this.clear);
    source.buffer = sound;
    source.connect(gain).connect(out);
    if (from) { gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + 0.05); }
    source.start(start, from);
    let over = false;
    const finish = () => { over = true; this.busy = false; this.nap(); };
    source.onended = () => { if (!over) { finish(); ended(); } };
    return {
      // What can be heard now left the computer a moment ago, and quite a while ago with wireless headphones.
      at: () => Math.min(seconds, Math.max(from, from + ctx.currentTime - start - (ctx.outputLatency || ctx.baseLatency || 0))),
      stop: (fade) => {
        if (over) return;
        finish();
        const now = ctx.currentTime;
        this.clear = now + fade;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + fade);
        source.stop(now + fade);
      },
    };
  }

  mute(yes: boolean) { if (this.ctx) this.out?.gain.setTargetAtTime(yes ? 0 : 1, this.ctx.currentTime, 0.015); }
}
