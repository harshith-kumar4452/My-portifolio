import { softwareRendering } from "@/lib/budget";
import gsap from "gsap";
import { front, over } from "@/lib/scroll";
import { Brain, type Mood, type Pastime } from "./brain";
import { CLIPS, SEAT, SPEED, type ClipName } from "./clips";
import type { FaceName } from "./face";
import { Figure, STAGE } from "./figure";
import { ENERGY, PASTIMES } from "./look";
import { clear, findSpot, readGrounds, readObstacles, readPerches, standing, type Box, type Spot } from "./places";

/** Where he stands, held relative to a piece of the page so he scrolls away with it. */
type Anchor = { el: Element; dx: number; dy: number; left: number; right: number };
type Step = { done: (dt: number) => boolean; resolve: () => void; reject: (e: unknown) => void; signal: AbortSignal };
type Reaction = { clip?: ClipName; at?: string; face: FaceName; mood: Mood; say?: string; times?: number };

export type Side = "right" | "left" | "top";

export type DirectorEvents = {
  onMood(mood: Mood): void;
  onBubble(text: string | null, side: Side): void;
  onShown(shown: boolean): void;
};

/** The owner's settings for how he behaves. */
export type Habits = { size: number; energy: (typeof ENERGY)[number]; pastimes: readonly Pastime[] };
/** Seconds between one pastime and the next. */
const GAPS: Record<Habits["energy"], [number, number]> = { calm: [14, 28], normal: [6, 13], lively: [2.5, 6] };

const NAV = 68;
/** Pixels in one figure unit that still leave all of him on his canvas. */
const TALLEST = (STAGE.h - STAGE.ground) / 1.95;
const STOPPED = Symbol("stopped");
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** What he does the first time a section settles into view. */
const REACTIONS: Record<string, Reaction> = {
  about: { at: ".portrait", face: "happy", mood: "presenting", say: "That’s the real Harshith." },
  leadership: { clip: "thumbs", face: "happy", mood: "presenting" },
  achievements: { clip: "celebrate", face: "joy", mood: "celebrating", times: 2 },
  stack: { clip: "think", face: "thinking", mood: "presenting", times: 1 },
  education: { clip: "present", face: "calm", mood: "presenting", times: 1 },
  contact: { at: ".contact-form", face: "happy", mood: "presenting", say: "This form goes straight to Harshith." },
};

export class Director {
  readonly brain: Brain;
  private anchor: Anchor | null = null;
  private pos = { x: 0, y: 0 };
  private was = { x: 0, y: 0 };
  private scale = 110;
  private styled = 0;
  /** Heights in figure units: how far his feet are off the ground, and the drop while a landing clip fades in. */
  private lift = 0;
  private drop = 0;
  private seat = 0;
  private shown = false;
  private steps = new Set<Step>();
  private task: AbortController | null = null;
  private seen = new Set<string>();
  private pointer = { x: 0, y: 0, at: -99 };
  private glance = { yaw: 0, pitch: 0, at: 0 };
  private watch: Element | null = null;
  private now = 0;
  /** When the visitor last did anything. */
  private active = 0;
  private spare = 0;
  private slow = { frames: 0, time: 0 };
  private ratio: number;
  private settleAt = Infinity;
  private bubbleUntil = 0;
  private off: (() => void)[] = [];
  private panel: Element | null = null;

  constructor(private layer: HTMLElement, private figure: Figure, private events: DirectorEvents, ratio: number, private habits: Habits = { size: 1, energy: "normal", pastimes: PASTIMES }) {
    this.ratio = ratio;
    this.brain = new Brain(Math.random, GAPS[habits.energy], habits.pastimes);
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      addEventListener(type, fn, { passive: true });
      this.off.push(() => removeEventListener(type, fn));
    };
    // A case study that lies over the page scrolls by itself, and that does not bubble.
    const scrolled = (e: Event) => { if (e.target === document || e.target === over()) { this.settleAt = this.now + 0.24; this.active = this.now; } };
    addEventListener("scroll", scrolled, { passive: true, capture: true });
    this.off.push(() => removeEventListener("scroll", scrolled, true));
    on("resize", () => { this.settleAt = this.now + 0.3; });
    on("pointermove", (e) => { this.pointer = { x: e.clientX, y: e.clientY, at: this.now }; this.active = this.now; });
    on("pointerdown", () => { this.active = this.now; });
    on("keydown", () => { this.active = this.now; });
    gsap.ticker.add(this.frame);
    this.off.push(() => gsap.ticker.remove(this.frame));
  }

  dispose() {
    this.task?.abort();
    this.off.forEach((f) => f());
    this.figure.dispose();
  }

  // ------------------------------------------------------------ each frame

  private frame = (_: number, ms: number) => {
    const dt = Math.min(ms / 1000, 1);
    this.now += dt;
    for (const s of [...this.steps]) {
      if (s.signal.aborted) { this.steps.delete(s); s.reject(STOPPED); }
      else if (s.done(dt)) { this.steps.delete(s); s.resolve(); }
    }
    if (this.anchor) {
      const r = this.anchor.el.getBoundingClientRect();
      if (r.width) this.pos = { x: r.left + scrollX + this.anchor.dx, y: r.top + scrollY + this.anchor.dy };
    }
    if (this.now > this.settleAt) { this.settleAt = Infinity; this.settle(); }
    if (this.bubbleUntil && this.now > this.bubbleUntil) { this.bubbleUntil = 0; this.events.onBubble(null, "right"); }
    if (!this.shown) return;

    const y = this.pos.y - (this.drop + this.seat) * this.scale;
    this.layer.style.transform = `translate3d(${(this.pos.x - STAGE.w / 2).toFixed(1)}px, ${(y - STAGE.h + STAGE.ground).toFixed(1)}px, 0)`;
    if (this.scale !== this.styled) {
      this.styled = this.scale;
      this.layer.style.setProperty("--u", `${this.scale.toFixed(1)}px`); // sizes his clickable outline and speech bubble
    }
    const top = y - scrollY;
    if (top < -20 || top - STAGE.h > innerHeight) return; // out of sight, so nothing is drawn

    this.play();
    // At rest he is drawn thirty times a second, which is plenty for breathing.
    this.spare += dt;
    if (softwareRendering() && this.spare < 1 / 8) return;
    if (this.brain.mood === "resting" && this.now - this.pointer.at > 0.6 && this.spare < 1 / 32) return;
    this.aim();
    this.figure.drift = { x: (this.pos.x - this.was.x) / this.scale / this.spare, y: (this.was.y - this.pos.y) / this.scale / this.spare };
    this.was = this.pos;
    this.figure.setScale(this.scale);
    this.figure.update(this.spare);
    this.figure.render(this.lift + this.drop, -this.seat);
    this.measure(this.spare);
    this.spare = 0;
  };

  /** Lowers sharpness, then hides detail work, if this device cannot keep up. */
  private measure(dt: number) {
    if (this.brain.mood === "resting") return;
    this.slow.frames++;
    this.slow.time += dt;
    if (this.slow.frames < 90) return;
    if (this.slow.time / this.slow.frames > 1 / 34 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.35);
      this.figure.setRatio(this.ratio);
    }
    this.slow = { frames: 0, time: 0 };
  }

  private aim() {
    const head = { x: this.pos.x - scrollX, y: this.pos.y - scrollY - (this.seat + 1.42) * this.scale };
    let target: { x: number; y: number } | null = null;
    if (this.watch?.isConnected) {
      const r = this.watch.getBoundingClientRect();
      target = { x: r.left + r.width / 2, y: clamp(r.top + r.height / 2, 0, innerHeight) };
    } else if (this.now - this.pointer.at < 4) target = this.pointer;
    if (target) {
      this.figure.gaze = { yaw: Math.atan2(target.x - head.x, 420), pitch: Math.atan2(target.y - head.y, 520) };
      return;
    }
    if (this.now > this.glance.at) {
      const ahead = Math.random() < 0.45;
      this.glance = { yaw: ahead ? 0 : (Math.random() - 0.5) * 1.1, pitch: ahead ? 0 : (Math.random() - 0.4) * 0.35, at: this.now + 1.6 + Math.random() * 2.6 };
    }
    this.figure.gaze = this.glance;
  }

  // ------------------------------------------------------------ tasks

  private until(signal: AbortSignal, done: Step["done"]) {
    return new Promise<void>((resolve, reject) => {
      if (signal.aborted) reject(STOPPED);
      else this.steps.add({ done, resolve, reject, signal });
    });
  }

  private wait(signal: AbortSignal, seconds: number) {
    let left = seconds;
    return this.until(signal, (dt) => (left -= dt) <= 0);
  }

  private clip(signal: AbortSignal, name: ClipName, times = 1, fade?: number) {
    this.figure.play(name, fade);
    return this.wait(signal, this.figure.seconds(name) * times - 0.1);
  }

  /** Runs one task at a time. A new one replaces the old if the brain agrees. */
  private async run(mood: Mood, script: (signal: AbortSignal) => Promise<void>) {
    if (!this.shown && mood !== "flying" && mood !== "greeting" && mood !== "guiding") return false;
    if (!this.brain.begin(mood)) return false;
    this.task?.abort();
    const task = (this.task = new AbortController());
    this.events.onMood(mood);
    try {
      if (this.seat && this.anchor) this.stand();
      await script(task.signal);
    } catch (e) {
      if (e === STOPPED) return false;
      throw e;
    } finally {
      if (this.task === task) this.rest();
    }
    return true;
  }

  private rest() {
    this.task = null;
    this.brain.rest(this.now);
    this.stand();
    this.watch = null;
    this.figure.heading = 0;
    this.figure.roll = 0;
    this.lift = this.drop = 0;
    this.figure.face("calm");
    this.figure.play("idle", 0.35);
    this.events.onMood("resting");
    this.settleAt = Math.min(this.settleAt, this.now + 0.3); // the page may have moved in the meantime
  }

  private stand() {
    this.seat = 0;
  }

  private pass(mood: Mood) {
    this.brain.pass(mood);
    this.events.onMood(mood);
  }

  // ------------------------------------------------------------ places

  private size(scale = this.scale) {
    return { w: 0.78 * scale, h: 1.86 * scale };
  }

  private idealScale() {
    return (innerWidth < 700 ? 70 : clamp(innerHeight * 0.125, 92, 116)) * this.habits.size;
  }

  private blocked() {
    const extra: Box[] = [{ left: 0, right: innerWidth, top: 0, bottom: NAV }];
    // He may stand on top of the guide's window, but not behind it.
    const panel = this.panel?.getBoundingClientRect();
    if (panel) extra.push({ left: panel.left, right: panel.right, top: panel.top + 10, bottom: panel.bottom });
    const dock = document.querySelector(".dock")?.getBoundingClientRect();
    if (dock?.width) extra.push(dock);
    return readObstacles(extra);
  }

  /** Somewhere that covers nothing. Pointing needs more room, for his arm. */
  private find(near?: { x: number; y: number }, pointing = false): { spot: Spot; scale: number } | null {
    const boxes = this.blocked(), grounds = readGrounds();
    const panel = this.panel?.getBoundingClientRect();
    if (panel) {
      grounds.push({ y: panel.top, left: panel.left, right: panel.right });
      near ??= { x: panel.left + Math.min(110, panel.width * 0.3), y: panel.top }; // above his name
    }
    const from = this.shown ? { x: this.pos.x - scrollX, y: this.pos.y - scrollY } : null;
    for (const shrink of [1, 0.78]) {
      const scale = this.idealScale() * shrink;
      const size = this.size(scale);
      if (pointing) size.w = 1.3 * scale;
      const spot = findSpot({ view: { width: innerWidth, height: innerHeight }, top: NAV, boxes, grounds, size, from, near });
      if (spot) return { spot, scale };
    }
    return null;
  }

  /** Ties a spot on screen to the smallest section that holds it. */
  private tie(spot: Spot, el?: Element): Anchor {
    if (!el && this.panel && Math.abs(this.panel.getBoundingClientRect().top - spot.y) < 1) el = this.panel;
    if (!el) {
      let area = Infinity;
      [...front().querySelectorAll("section, article, header, :scope > div:not(.room, .spots), .stop, .show-stage"), ...(over() ? [] : document.querySelectorAll(".footer"))].forEach((c) => {
        const r = c.getBoundingClientRect();
        const inside = r.left <= spot.x && r.right >= spot.x && r.top <= spot.y - 2 && r.bottom >= spot.y - 2;
        if (inside && r.width * r.height < area) { area = r.width * r.height; el = c; }
      });
      el ??= front();
    }
    const r = el.getBoundingClientRect();
    return { el, dx: spot.x - r.left, dy: spot.y - r.top, left: spot.left - r.left, right: spot.right - r.left };
  }

  /** Called when scrolling stops: stay if he is in nobody's way, otherwise go somewhere that is free. */
  private settle() {
    // What somebody asked him for comes first. A greeting can wait, unless he is being carried.
    const greeting = this.brain.mood === "greeting" && !!this.anchor;
    if (this.brain.helping && !greeting) return;
    const box = standing(this.pos.x - scrollX, this.pos.y - scrollY, this.size());
    const inView = this.shown && box.top > NAV - 4 && box.bottom < innerHeight + 6 && box.left > -6 && box.right < innerWidth + 6;
    const tooBig = this.scale > this.idealScale() * 1.15;
    if (inView && !tooBig && (this.seat > 0 || clear(box, this.blocked()))) return this.react();
    if (this.brain.paused && inView) return;
    const place = this.find();
    if (!place) {
      this.settleAt = this.now + 1; // there may be room for him in a moment, also if nobody scrolls
      return this.vanish();
    }
    if (!inView || greeting) this.brain.release();
    void this.run("flying", async (signal) => {
      await this.travel(signal, this.tie(place.spot), place.scale);
      this.react(true);
    });
  }

  private vanish() {
    if (!this.shown) return;
    this.task?.abort();
    this.shown = false;
    this.events.onBubble(null, "right");
    this.events.onShown(false);
  }

  private appear() {
    if (this.shown) return;
    this.shown = true;
    this.events.onShown(true);
  }

  // ------------------------------------------------------------ getting about

  private async travel(signal: AbortSignal, to: Anchor, scale: number, arrive: "land" | "sit" = "land") {
    const goal = () => {
      const r = to.el.getBoundingClientRect();
      return { x: r.left + scrollX + to.dx, y: r.top + scrollY + to.dy };
    };
    const end = goal();
    const here = { x: this.pos.x - scrollX, y: this.pos.y - scrollY };
    const visible = this.shown && here.x > -60 && here.x < innerWidth + 60 && here.y > 0 && here.y < innerHeight + 260;
    if (!visible) {
      // Swoop in from the side with the longer run-up.
      const side = end.x - scrollX > innerWidth * 0.45 ? -1 : 1;
      this.pos = { x: scrollX + (side < 0 ? -130 : innerWidth + 130), y: scrollY + Math.max(NAV + 150, (end.y - scrollY) * 0.5) };
      this.scale = scale;
    }
    this.appear();

    const from = { ...this.pos }, fromScale = this.scale;
    const dx = end.x - from.x, dist = Math.hypot(dx, end.y - from.y);
    const near = Math.abs(end.y - from.y) < 14 && Math.abs(dx) < 420 && visible;
    this.anchor = null;
    this.figure.face("happy");
    if (near && arrive === "land") {
      // Close by and level: use his legs.
      const gait = Math.abs(dx) > 190 ? "run" : "walk";
      this.pass(gait === "run" ? "running" : "walking");
      const tempo = 1.25, speed = SPEED[gait] * this.scale * tempo, dir = Math.sign(dx) || 1;
      this.figure.heading = dir * 1.2;
      this.figure.play(gait, 0.2, tempo);
      let gone = 0;
      await this.until(signal, (dt) => {
        gone = Math.min(dist, gone + speed * dt);
        const k = dist ? gone / dist : 1;
        this.pos = { x: from.x + dx * k, y: from.y + (end.y - from.y) * k };
        this.scale = fromScale + (scale - fromScale) * k;
        return k >= 1;
      });
    } else {
      this.pass("flying");
      const across = Math.abs(dx) > 130;
      this.figure.heading = across ? Math.sign(dx) * 1.18 : Math.sign(dx) * 0.4;
      this.figure.play(across ? "fly" : "hover", 0.22);
      const seconds = clamp(dist / 640, 0.85, 2.1), over = arrive === "land" ? 0.26 : 0;
      let t = 0;
      await this.until(signal, (dt) => {
        t = Math.min(1, t + dt / seconds);
        const e = ease(t), g = goal();
        const tx = g.x, ty = g.y - over * scale;
        const mx = (from.x + tx) / 2, my = Math.min(from.y, ty) - Math.min(120, dist * 0.16);
        this.pos = {
          x: (1 - e) ** 2 * from.x + 2 * e * (1 - e) * mx + e * e * tx,
          y: (1 - e) ** 2 * from.y + 2 * e * (1 - e) * my + e * e * ty,
        };
        this.scale = fromScale + (scale - fromScale) * e;
        this.lift = 1.2 * Math.min(1, (1 - e) * 5) + over * 0;
        this.figure.roll = across ? -Math.sign(dx) * 0.16 * Math.sin(Math.PI * e) : 0;
        if (t > 0.86) this.figure.heading = 0;
        return t >= 1;
      });
      this.lift = 0;
      this.figure.roll = 0;
      this.anchor = to;
      this.figure.heading = 0;
      if (arrive === "sit") return;
      this.drop = 0.26;
      this.figure.play("land", 0.14);
      let left = this.figure.seconds("land") - 0.1;
      await this.until(signal, (dt) => {
        this.drop = Math.max(0, this.drop - (0.26 * dt) / 0.14);
        return (left -= dt) <= 0;
      });
    }
    this.figure.heading = 0;
    this.anchor = to;
  }

  /** Along the ground he is standing on. */
  private async walk(signal: AbortSignal, to: number, gait: "walk" | "run" | "dribble", tempo = 1.15) {
    const a = this.anchor;
    if (!a) return;
    const goal = clamp(to, a.left, a.right), dir = Math.sign(goal - a.dx);
    if (!dir) return;
    this.figure.heading = dir * (gait === "dribble" ? 1.3 : 1.15);
    this.figure.play(gait, 0.25, tempo);
    const speed = SPEED[gait] * this.scale * tempo;
    await this.until(signal, (dt) => {
      a.dx += dir * speed * dt;
      if ((goal - a.dx) * dir > 0) return false;
      a.dx = goal;
      return true;
    });
  }

  private pointAt(el: Element) {
    const r = el.getBoundingClientRect();
    this.watch = el;
    return r.left + r.width / 2 > this.pos.x - scrollX ? "point_left" : "point_right"; // his left is the visitor's right
  }

  // ------------------------------------------------------------ behaviour

  /** A short, once-only response to the section in front of the visitor. */
  private react(arrived = false) {
    if (this.brain.paused || this.brain.helping || this.panel || document.activeElement?.matches("input, textarea")) return;
    const section = document.elementsFromPoint(innerWidth / 2, innerHeight / 2).map((e) => e.closest("main section[id]")).find(Boolean);
    const id = section?.id;
    if (!section || !id || this.seen.has(id) || !REACTIONS[id]) return;
    const r = REACTIONS[id], el = r.at ? section.querySelector(r.at) : null;
    const go = () => {
      this.seen.add(id);
      void this.run(r.mood, async (signal) => {
        this.figure.face(r.face);
        if (r.say) this.say(r.say, 3.6);
        const clip = r.clip ?? (el ? this.pointAt(el) : "present");
        await this.clip(signal, clip, r.times ?? 1);
      });
    };
    // Straight after a flight the task is still finishing, so wait for it to hand over.
    if (arrived) setTimeout(go, 60);
    else go();
  }

  /** Something to do with a quiet moment. */
  private play() {
    if (this.brain.mood !== "resting" || this.task || !this.anchor || !this.brain.ready(this.now)) return;
    const a = this.anchor;
    const typing = !!document.activeElement?.matches("input, textarea");
    const want = this.brain.next(this.now, {
      room: Math.max(a.dx - a.left, a.right - a.dx),
      perch: this.edges().length > 0,
      // While someone is using his window he pays attention. Left alone for a while, he finds something to do on top of it.
      quiet: ((typing || !!this.panel) && this.now - this.active < 9) || document.documentElement.classList.contains("menu-open"),
      alone: this.now - this.active,
    });
    if (want) void this.pastime(want);
  }

  /** Something to do for fun. Asked for by a visitor, it is not put off by anything else he was doing. */
  pastime(p: Pastime, asked = false) {
    const a = this.anchor;
    if (!a) return Promise.resolve(false);
    const far = a.right - a.dx > a.dx - a.left ? a.right : a.left;
    const some = (min: number, max: number) => min + Math.random() * (max - min);
    return this.run(asked ? "guiding" : Brain.moodOf(p), async (signal) => {
      if (asked) this.pass(Brain.moodOf(p));
      switch (p) {
        case "stroll": {
          const there = a.dx + Math.sign(far - a.dx) * some(110, 320);
          await this.walk(signal, there, "walk");
          break;
        }
        case "juggle":
          this.figure.face("focused");
          await this.clip(signal, "juggle", Math.round(some(3, 5)));
          if (Math.random() < 0.5) await this.cheer(signal, 1);
          break;
        case "dribble": {
          const dir = Math.sign(far - a.dx) || 1;
          this.figure.face("focused");
          await this.walk(signal, a.dx + dir * Math.min(Math.abs(far - a.dx) - 60, 420), "dribble", 1.1);
          this.figure.face("effort");
          await this.clip(signal, "kick", 1, 0.12);
          this.figure.heading = 0;
          await this.cheer(signal, 1);
          break;
        }
        case "dance":
          this.figure.face("joy");
          await this.clip(signal, "dance", 3);
          break;
        case "stretch":
          this.figure.face("effort");
          await this.clip(signal, "stretch");
          break;
        case "jump":
          this.figure.face("joy");
          await this.clip(signal, "jump");
          break;
        case "ponder":
          this.figure.face("thinking");
          await this.clip(signal, "think", 1);
          this.figure.face("happy");
          await this.clip(signal, "thumbs");
          break;
        case "laptop":
        case "read":
          this.sit(p);
          this.figure.face(p === "read" ? "calm" : "focused");
          await this.wait(signal, some(6, 10));
          break;
        case "music":
          this.figure.face("happy");
          await this.clip(signal, "music", 3);
          break;
        case "orbs":
          this.figure.face("focused");
          await this.clip(signal, "orbs", 3);
          await this.cheer(signal, 1);
          break;
        case "watch":
          this.figure.face("curious");
          await this.clip(signal, "watch");
          break;
        case "nap": {
          // Until the visitor is back, or he has slept enough.
          this.sit("sleep");
          this.figure.face("asleep");
          const from = this.now;
          await this.until(signal, () => this.active > from || this.now - from > 40);
          this.stand();
          this.figure.face("surprised");
          this.figure.play("idle", 0.2);
          await this.wait(signal, 0.7);
          this.figure.face("effort");
          await this.clip(signal, "stretch");
          break;
        }
        case "perch":
          await this.perch(signal, some(6, 9));
          break;
        case "explore": {
          const things = [...front().querySelectorAll("h2, h3, .cube, .frame, .graph")].filter((el) => {
            const r = el.getBoundingClientRect();
            return r.top > NAV && r.bottom < innerHeight;
          });
          const thing = things[Math.floor(Math.random() * things.length)];
          if (!thing) break;
          this.figure.face("curious");
          this.watch = thing;
          await this.wait(signal, 1.1);
          await this.clip(signal, this.pointAt(thing), 1);
        }
      }
    });
  }

  private sit(clip: "laptop" | "read" | "sleep") {
    this.seat = SEAT;
    this.figure.play(clip, 0.25);
    this.figure.sitOnCube();
  }

  private async cheer(signal: AbortSignal, times: number) {
    this.pass("celebrating");
    this.figure.face("joy");
    await this.clip(signal, "celebrate", times);
  }

  /** Pictures he could sit on, dangling his legs over the top edge. */
  private edges() {
    return readPerches({ w: this.size().w, h: 1.5 * this.scale }, this.blocked(), NAV);
  }

  /** Flies up to sit on the edge of a picture, then comes back down. */
  private async perch(signal: AbortSignal, seconds: number) {
    const back = this.anchor, scale = this.scale, edges = this.edges();
    const edge = edges[Math.floor(Math.random() * edges.length)];
    if (!edge || !back) return;
    const x = edge.left + Math.random() * (edge.right - edge.left);
    await this.travel(signal, this.tie({ x, y: edge.y, left: edge.left, right: edge.right }, edge.el), scale, "sit");
    this.lift = 9; // no shadow on an edge
    this.figure.play("sit", 0.3);
    this.pass("exploring");
    await this.wait(signal, seconds);
    this.lift = 0;
    const place = this.find();
    await this.travel(signal, place ? this.tie(place.spot) : back, place?.scale ?? scale);
  }

  /** First arrival. He flies out of his room if he is in view there, and comes in from the side if not. */
  enter(greeting: string | null, door: { x: number; y: number; scale: number } | null = null) {
    const place = this.find();
    if (!place) { this.settleAt = this.now + 0.5; return Promise.resolve(false); } // comes in as soon as there is room
    return this.run("greeting", async (signal) => {
      if (door) {
        this.pos = this.was = { x: door.x + scrollX, y: door.y + scrollY };
        this.scale = Math.min(door.scale, TALLEST);
        this.appear();
      }
      await this.travel(signal, this.tie(place.spot), place.scale);
      this.pass("greeting");
      this.settle(); // the page may have been scrolled while he was on his way
      if (signal.aborted) return;
      this.figure.face("happy");
      if (greeting) this.say(greeting, 5, true);
      await this.clip(signal, "wave");
    });
  }

  /** Finishes a flight that was cut short, so that he never stops to talk in mid-air. */
  private async land(signal: AbortSignal) {
    if (this.anchor) return;
    const place = this.find();
    if (place) await this.travel(signal, this.tie(place.spot), place.scale);
  }

  greet(text?: string) {
    return this.run("greeting", async (signal) => {
      await this.land(signal);
      this.pass("greeting");
      this.figure.face("joy");
      if (text) this.say(text, 4);
      await this.clip(signal, "wave");
    });
  }

  /** Speaks in a bubble beside him, where it hides nothing. Small talk is skipped if there is no such place, or if his window is open. */
  say(text: string, seconds: number, must = false) {
    if (this.panel) return;
    const side = this.bubbleSide(text, must);
    if (!side) return;
    this.bubbleUntil = this.now + seconds;
    this.events.onBubble(text, side);
  }

  private bubbleSide(text: string, must: boolean): Side | null {
    const x = this.pos.x - scrollX, foot = this.pos.y - scrollY - this.seat * this.scale;
    const boxes = this.blocked();
    const wide = Math.min(232, 32 + text.length * 8.4), tall = 27 + 21 * Math.ceil((text.length * 8.4) / 200);
    const beside = foot - 1.62 * this.scale, above = foot - 1.86 * this.scale;
    const options: [Side, Box][] = [
      ["right", { left: x + 0.3 * this.scale, right: x + 0.3 * this.scale + wide, top: beside - tall, bottom: beside }],
      ["left", { left: x - 0.3 * this.scale - wide, right: x - 0.3 * this.scale, top: beside - tall, bottom: beside }],
      ["top", { left: x - 88, right: x + 88, top: above - tall - 21, bottom: above }],
    ];
    const onScreen = options.filter(([, b]) => b.left > 6 && b.right < innerWidth - 6 && b.top > NAV);
    const free = onScreen.find(([, b]) => clear(b, boxes, 2)) ?? (must ? onScreen[0] : undefined);
    return free ? free[0] : null;
  }

  hush() {
    this.bubbleUntil = 0;
    this.events.onBubble(null, "right");
  }

  setPaused(paused: boolean) {
    this.brain.paused = paused;
    if (paused && !this.brain.helping) this.task?.abort();
    if (paused && !this.brain.helping) this.rest();
  }

  /** Picked up with the pointer. Returns a function to call as it moves, and one to let go. */
  grab() {
    let drop = () => {};
    const start = this.run("greeting", async (signal) => {
      this.anchor = null;
      this.lift = 1.2;
      this.figure.face("surprised");
      this.figure.play("hover", 0.2);
      let held = true;
      drop = () => { held = false; };
      await this.until(signal, () => !held);
      this.lift = 0;
      const place = this.find({ x: this.pos.x - scrollX, y: this.pos.y - scrollY });
      if (place) await this.travel(signal, this.tie(place.spot), place.scale);
    });
    void start;
    return {
      move: (x: number, y: number) => { if (!this.anchor) this.pos = { x: x + scrollX, y: y + scrollY + this.scale }; },
      drop: () => drop(),
    };
  }

  // ------------------------------------------------------------ working for the guide

  /** The guide's window has opened, changed size or closed. */
  cover(panel: Element | null) {
    if (panel && !this.panel) this.hush();
    this.panel = panel;
    this.settleAt = this.now + 0.12;
  }

  /** Holds one of the helping moods until the returned function is called. */
  hold(mood: "listening" | "thinking" | "speaking") {
    const [clip, face]: [ClipName, FaceName] =
      mood === "listening" ? ["listen", "curious"] : mood === "thinking" ? ["think", "thinking"] : ["talk", "happy"];
    let held = true;
    void this.run(mood, async (signal) => {
      await this.land(signal);
      this.pass(mood);
      this.figure.face(face);
      this.figure.play(clip);
      await this.until(signal, () => !held);
    });
    return () => { held = false; };
  }

  /** Lips. Values are 0 to 1. */
  get mouth() {
    return this.figure.mouth;
  }

  /** Goes and stands by something and points at it. */
  async guideTo(el: Element, seconds = 3) {
    return this.run("guiding", async (signal) => {
      const r = el.getBoundingClientRect();
      const beside = { x: r.left > innerWidth * 0.4 ? r.left - 60 : r.right + 60, y: clamp(r.bottom, NAV + 200, innerHeight - 20) };
      const roomy = this.find(beside, true), place = roomy ?? this.find(beside);
      if (place) {
        const here = { x: this.pos.x - scrollX, y: this.pos.y - scrollY };
        const moved = Math.hypot(here.x - place.spot.x, here.y - place.spot.y) > 90;
        if (moved || !this.shown || !clear(standing(here.x, here.y, this.size()), this.blocked())) await this.travel(signal, this.tie(place.spot), place.scale);
      }
      this.pass("presenting");
      this.figure.face("happy");
      const point = this.pointAt(el);
      await this.clip(signal, roomy ? point : "present", seconds / this.figure.seconds("point_left"));
    });
  }

  act(clip: "wave" | "thumbs" | "celebrate" | "dance" | "jump" | "present" | "clap" | "nod" | "shake") {
    return this.run("guiding", async (signal) => {
      await this.land(signal);
      this.pass(clip === "wave" ? "greeting" : clip === "nod" || clip === "shake" ? "speaking" : "celebrating");
      this.figure.face(clip === "shake" ? "sorry" : clip === "present" || clip === "nod" ? "happy" : "joy");
      await this.clip(signal, clip, clip === "clap" ? 4 : CLIPS[clip].loop ? 2 : 1);
    });
  }

  /** The visitor has moved to another page. */
  relocate() {
    this.task?.abort();
    this.anchor = null;
    this.seen.clear();
    this.rest();
    this.vanish();
    this.settleAt = this.now + 0.9;
  }
}
