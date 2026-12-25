import { PASTIMES as ALL, type Pastime } from "./look";

/**
 * Decides what Mini Harshith does next. No drawing, no page, no network: a small state machine and a
 * scheduler, so ordinary behaviour never costs anything and can be tested on its own.
 */
export const MOODS = [
  "resting", "exploring", "walking", "running", "flying", "football", "celebrating",
  "greeting", "listening", "thinking", "speaking", "guiding", "presenting",
] as const;
export type Mood = (typeof MOODS)[number];

/** A mood can be interrupted by anything of the same rank or higher. Helping a visitor outranks play. */
const RANK: Record<Mood, number> = {
  resting: 0,
  exploring: 1, walking: 1, running: 1, flying: 1, football: 1, celebrating: 1,
  presenting: 2,
  greeting: 3,
  listening: 4, thinking: 4, speaking: 4, guiding: 4,
};

export type { Pastime };
export type Surroundings = {
  /** Empty floor on either side of him, in pixels. */
  room: number;
  /** An edge he could sit on is in view. */
  perch: boolean;
  /** The visitor is typing or has the guide open. */
  quiet: boolean;
  /** Seconds since the visitor last did anything. */
  alone: number;
};

const PASTIMES: Record<Pastime, { mood: Mood; weight: number; room: number; perch?: true; alone?: number }> = {
  stroll: { mood: "walking", weight: 3, room: 160 },
  juggle: { mood: "football", weight: 3, room: 0 },
  dribble: { mood: "football", weight: 3, room: 300 },
  explore: { mood: "exploring", weight: 2, room: 0 },
  perch: { mood: "exploring", weight: 3, room: 0, perch: true },
  laptop: { mood: "exploring", weight: 2, room: 0 },
  read: { mood: "exploring", weight: 2, room: 0 },
  music: { mood: "resting", weight: 2, room: 0 },
  orbs: { mood: "exploring", weight: 1, room: 0 },
  dance: { mood: "celebrating", weight: 1, room: 0 },
  stretch: { mood: "resting", weight: 2, room: 0 },
  jump: { mood: "celebrating", weight: 1, room: 0 },
  ponder: { mood: "thinking", weight: 1, room: 0 },
  watch: { mood: "resting", weight: 1, room: 0 },
  nap: { mood: "resting", weight: 6, room: 0, alone: 50 },
};

/** Small repeatable random source, so a test can replay an afternoon of behaviour. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Brain {
  mood: Mood = "resting";
  paused = false;
  private rank = 0;
  private due = Infinity;
  private recent: Pastime[] = [];

  constructor(private random: () => number = Math.random, private gap: [number, number] = [6, 13], private allowed: readonly Pastime[] = ALL) {}

  /** Whether a new task may take over from the current one. */
  can(mood: Mood) {
    return this.rank === 0 || RANK[mood] >= this.rank;
  }

  /** Starts a task. Its rank holds until rest(), whatever moods it passes through on the way. */
  begin(mood: Mood) {
    if (!this.can(mood)) return false;
    this.mood = mood;
    this.rank = RANK[mood];
    return true;
  }

  /** A change of mood inside the current task, such as flying on the way to guiding. */
  pass(mood: Mood) {
    this.mood = mood;
  }

  rest(now: number) {
    this.mood = "resting";
    this.rank = 0;
    this.due = now + this.gap[0] + this.random() * (this.gap[1] - this.gap[0]);
  }

  /** Lets anything take over, for example because he has scrolled out of sight. */
  release() {
    this.rank = 0;
  }

  get helping() {
    return this.rank >= RANK.greeting;
  }

  /** Free, awake and rested. Cheap, so it can be asked every frame. */
  ready(now: number) {
    return !this.paused && this.rank === 0 && now >= this.due;
  }

  /** The next thing to do for fun, or null if it is not time yet. Does not repeat the last three. */
  next(now: number, around: Surroundings): Pastime | null {
    if (around.quiet || !this.ready(now)) return null;
    const could = this.allowed.filter((p) => {
      const need = PASTIMES[p];
      return around.room >= need.room && (!need.perch || around.perch) && around.alone >= (need.alone ?? 0);
    });
    // With only a few to choose from, he has to come back to one sooner.
    const open = could.filter((p) => !this.recent.slice(0, Math.min(3, could.length - 1)).includes(p));
    if (!open.length) return null;
    let pick = this.random() * open.reduce((sum, p) => sum + PASTIMES[p].weight, 0);
    const chosen = open.find((p) => (pick -= PASTIMES[p].weight) <= 0) ?? open[open.length - 1];
    this.recent = [chosen, ...this.recent].slice(0, 3);
    return chosen;
  }

  static moodOf(p: Pastime) {
    return PASTIMES[p].mood;
  }
}
