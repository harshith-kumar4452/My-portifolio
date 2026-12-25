import { describe, expect, it } from "vitest";
import { Brain, MOODS, seeded, type Pastime } from "@/lib/mini/brain";

const around = { room: 500, perch: true, quiet: false, alone: 0 };

/** Lets him amuse himself for a while and lists what he chose. */
function afternoon(seed: number, count: number, place = around) {
  const brain = new Brain(seeded(seed));
  const done: Pastime[] = [];
  brain.rest(0);
  for (let t = 0; done.length < count && t < 5000; t += 0.5) {
    const p = brain.next(t, place);
    if (!p) continue;
    done.push(p);
    brain.begin(Brain.moodOf(p));
    brain.rest(t + 3);
  }
  return done;
}

describe("what Mini Harshith does by himself", () => {
  it("covers every mood the brief asks for", () => {
    expect(MOODS).toEqual(expect.arrayContaining([
      "resting", "exploring", "walking", "running", "flying", "football", "celebrating",
      "greeting", "listening", "thinking", "speaking", "guiding", "presenting",
    ]));
  });

  it("varies, without repeating the last three things he did", () => {
    const done = afternoon(7, 60);
    expect(done).toHaveLength(60);
    done.forEach((p, i) => expect(done.slice(Math.max(0, i - 3), i)).not.toContain(p));
    expect(new Set(done).size).toBeGreaterThanOrEqual(9);
  });

  it("can be replayed from the same seed", () => {
    expect(afternoon(42, 20)).toEqual(afternoon(42, 20));
    expect(afternoon(42, 20)).not.toEqual(afternoon(43, 20));
  });

  it("does not run about where there is no room, or sit where there is no ledge", () => {
    const done = afternoon(3, 60, { room: 40, perch: false, quiet: false, alone: 0 });
    for (const p of ["stroll", "dribble", "perch"]) expect(done).not.toContain(p);
  });

  it("naps only once the visitor has been away for a while", () => {
    expect(afternoon(3, 200)).not.toContain("nap");
    expect(afternoon(3, 60, { ...around, alone: 90 })).toContain("nap");
  });

  it("keeps to what the owner allows, even if that is one thing or nothing", () => {
    const only = (allowed: Pastime[]) => {
      const brain = new Brain(seeded(5), [6, 13], allowed);
      const done = new Set<Pastime>();
      brain.rest(0);
      for (let t = 0; t < 600; t += 0.5) {
        const p = brain.next(t, around);
        if (p) { done.add(p); brain.begin(Brain.moodOf(p)); brain.rest(t + 3); }
      }
      return [...done].sort();
    };
    expect(only(["read"])).toEqual(["read"]);
    expect(only(["dance", "read"])).toEqual(["dance", "read"]);
    expect(only([])).toEqual([]);
  });

  it("waits a few seconds between activities", () => {
    const brain = new Brain(seeded(1), [6, 13]);
    brain.rest(100);
    expect(brain.next(105.9, around)).toBeNull();
    expect(brain.next(113, around)).not.toBeNull();
  });

  it("does nothing while paused, or while the visitor is typing or talking to the guide", () => {
    const brain = new Brain(seeded(1));
    brain.rest(0);
    expect(brain.next(60, { ...around, quiet: true })).toBeNull();
    brain.paused = true;
    expect(brain.next(60, around)).toBeNull();
    brain.paused = false;
    expect(brain.next(60, around)).not.toBeNull();
  });
});

describe("who may interrupt whom", () => {
  it("lets a visitor interrupt play, but not the other way round", () => {
    const brain = new Brain(seeded(1));
    expect(brain.begin("football")).toBe(true);
    expect(brain.begin("greeting")).toBe(true);
    expect(brain.begin("football")).toBe(false);
    expect(brain.begin("listening")).toBe(true);
    expect(brain.begin("greeting")).toBe(false);
    expect(brain.begin("speaking")).toBe(true);
    expect(brain.mood).toBe("speaking");
  });

  it("keeps the priority of a task while he flies to it", () => {
    const brain = new Brain(seeded(1));
    brain.begin("guiding");
    brain.pass("flying");
    expect(brain.helping).toBe(true);
    expect(brain.begin("celebrating")).toBe(false);
    brain.rest(0);
    expect(brain.begin("celebrating")).toBe(true);
  });
});
