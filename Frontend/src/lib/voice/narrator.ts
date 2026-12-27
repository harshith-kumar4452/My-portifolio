import type { Output, Sounding, Take } from "./player";
import { QUIET, type State } from "./state";
import { speechAt, type Line, type Speech } from "./take";

/** How long the page has to be still before he speaks up, in milliseconds. */
const SETTLE = 450;
/** How long a voice takes to fade when it is interrupted, in seconds. */
const FADE = 0.22;
/** A line that was cut this early may be said again on the next visit. */
const HEARD = 2.5;
/** He has been asked and turns to the visitor, but there is no sound yet. */
const READY: Speech = { mouth: {}, beat: 0 };

/**
 * Decides when he speaks. There is one line at a time: a new one always ends the one before it, and only then begins.
 * He knows neither the page nor the character, and the voice itself is an `Output`.
 */
export class Narrator {
  state: State;
  private listeners = new Set<() => void>();
  /** What belongs to the place where the visitor is. */
  private here: Line | null = null;
  private heard = new Set<string>();
  private hushes = new Set<string>();
  /** He was interrupted and goes on when this is over. */
  private waiting: string | null = null;
  private take: Take | null = null;
  private sounding: Sounding | null = null;
  /** Where he is in his line while nothing can be heard, in seconds. */
  private from = 0;
  /** Grows with everything that happens to him, so that something fetched for an earlier line is not used for a later one. */
  private turn = 0;
  private faded = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** He was asked to speak before he knew where the visitor is. */
  private eager = false;

  constructor(private out: Output, start: Partial<State> = {}) {
    this.state = { ...QUIET, ...start };
    out.onhalt = () => this.pause();
    if (this.state.muted) out.mute(true);
  }

  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private set(next: Partial<State>) { this.state = { ...this.state, ...next }; this.listeners.forEach((f) => f()); }

  /** Whether he introduces the scenes by himself. When it is turned on he starts at once. */
  guide(on: boolean) {
    if (!on) { this.stop(); this.eager = false; this.set({ on, line: null }); return; }
    this.set({ on });
    if (this.here) this.say(this.here); else this.eager = true;
  }

  /** Where the visitor is now. What belongs somewhere else ends, and what belongs here begins once they stay. */
  arrive(line: Line | null) {
    if (line?.id === this.here?.id) return;
    this.here = line;
    if (this.state.line?.id !== line?.id) { this.stop(); if (this.state.line) this.set({ line: null }); }
    if (this.eager && line) { this.eager = false; this.say(line); } else this.plan();
  }
  /** The page moves. He waits until it does not. */
  stir() { if (this.timer) this.plan(); }

  private plan() {
    clearTimeout(this.timer);
    this.timer = undefined;
    const { here, state } = this;
    if (!here || !state.on || state.phase !== "quiet" || this.hushes.size || this.heard.has(here.id)) return;
    this.out.expect(here);
    this.timer = setTimeout(() => this.say(here), SETTLE);
  }

  /** Says something now. Whatever he was saying ends first. */
  say(line: Line) {
    this.stop(0.12);
    if (this.hushes.size) return;
    this.set({ timing: null });
    this.start(line, 0);
  }

  /** Every beginning goes through here, also the one after a pause: by then the sound may have gone to sleep. */
  private start(line: Line, from: number) {
    const turn = ++this.turn;
    this.from = from;
    this.set({ phase: "loading", line });
    void this.out.load(line).then((take) => this.calm(turn, () => { this.take = take; this.begin(from); }));
  }

  /** Goes on with it once the last sound has faded, unless something else has happened by then. */
  private calm(turn: number, go: () => void) {
    if (turn !== this.turn) return;
    const wait = this.faded - Date.now();
    if (wait > 0) setTimeout(() => this.calm(turn, go), wait); else go();
  }

  private begin(from: number) {
    const take = this.take!, turn = ++this.turn;
    this.sounding = this.out.play(take, from, () => {
      if (turn !== this.turn) return;
      this.sounding = null;
      this.from = take.timing.seconds;
      this.heard.add(take.line.id);
      this.set({ phase: "quiet" });
    });
    this.set({ phase: "speaking", timing: take.timing, silent: !take.sound });
  }

  private silence(fade: number) {
    this.turn++;
    this.sounding?.stop(fade);
    if (this.sounding) this.faded = Date.now() + fade * 1000;
    this.sounding = null;
  }

  /** Ends what he is saying. */
  stop(fade = FADE) {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.waiting = null;
    const { phase, line } = this.state;
    if (phase === "quiet") return;
    this.from = this.at(); // the captions stay where they are while they fade
    if (line && this.from > HEARD) this.heard.add(line.id);
    this.silence(fade);
    this.set({ phase: "quiet" });
  }
  /** Ends it because the visitor has had enough of it. He does not start it again by himself. */
  skip() { if (this.state.line) this.heard.add(this.state.line.id); this.stop(0.12); }
  replay() { const line = this.state.line ?? this.here; if (line) this.say(line); }

  pause() {
    const { phase } = this.state;
    if (phase === "speaking") {
      // He goes on with the word he was saying, not in the middle of it.
      const now = this.at(), begun = this.take!.timing.words.filter((w) => w / 100 <= now).at(-1);
      this.from = begun === undefined ? 0 : Math.max(0, begun / 100 - 0.04);
    } else if (phase !== "loading") return;
    this.silence(0.08);
    this.set({ phase: "paused" });
  }
  resume() {
    if (this.state.phase !== "paused" || this.hushes.size) return;
    this.waiting = null;
    this.start(this.state.line!, this.from);
  }

  /** Without the sound the captions are all there is, so they come on. */
  mute(muted: boolean) { this.out.mute(muted); this.set({ muted, captions: muted || this.state.captions }); }
  caption(captions: boolean) { this.set({ captions }); }

  /** Something else has the floor, or has given it back. With `keep` he only pauses for it and then goes on. */
  hush(why: string, yes: boolean, keep = false) {
    if (yes === this.hushes.has(why)) return;
    if (yes) {
      this.hushes.add(why);
      if (!keep) this.stop();
      else if (this.state.phase === "speaking" || this.state.phase === "loading") { this.pause(); this.waiting = why; }
      this.turn++; // whatever was about to begin does not
      this.set({ hushed: true });
      return;
    }
    this.hushes.delete(why);
    this.set({ hushed: this.hushes.size > 0 });
    if (this.waiting === why) this.resume(); else this.plan();
  }

  /** How far he is in his line, in seconds. */
  at() { return this.sounding?.at() ?? this.from; }
  /** What his face does right now, or null when he is not speaking. */
  speech(): Speech | null {
    const { phase, timing } = this.state;
    return phase === "loading" ? READY : phase === "speaking" && timing ? speechAt(timing, this.at()) : null;
  }
}
