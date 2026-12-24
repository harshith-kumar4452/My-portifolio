import { beforeEach, describe, expect, it } from "vitest";
import { Pit, spaceFor, type Slot } from "@/components/skills/pit";

const SIZE = { w: 1440, h: 688 };
const ids = Array.from({ length: 36 }, (_, i) => `ball-${i}`);
let pit: Pit;
const run = (seconds: number, watch?: () => void) => { for (let i = 0; i < seconds * 60; i++) { pit.advance(1 / 60); watch?.(); } };
const line = (n: number) => new Map<string, Slot>(ids.slice(0, n).map((id, i) => [id, { x: 130 + i * 138, y: 90 }]));

beforeEach(() => { pit = new Pit(ids, SIZE); });

describe("the skills playground", () => {
  it("fills with balls that stay inside and come to rest", () => {
    run(9);
    const { side, floor, front, back, r } = spaceFor(SIZE);
    const give = r * 0.15; // under a pile, balls press into the walls a little
    for (const { p } of pit.balls) {
      expect(Math.abs(p.x)).toBeLessThan(side - r + give);
      expect(p.y).toBeGreaterThan(floor + r - give);
      expect(p.z).toBeGreaterThan(back + r - give);
      expect(p.z).toBeLessThan(front - r + give);
    }
    expect(pit.resting).toBe(true);
  });

  it("lines a group up on its names, upright, and lets the page rest again", () => {
    run(4);
    pit.call(line(9));
    run(2.5);
    for (const [id, slot] of line(9)) {
      const ball = pit.balls.find((b) => b.id === id)!, at = pit.seen(ball);
      expect(Math.hypot(at.x - slot.x, at.y - slot.y), id).toBeLessThan(4);
      // Turned about the vertical only, by some number of quarter turns.
      expect(Math.hypot(ball.q.x, ball.q.z), id).toBeLessThan(0.06);
    }
    for (const ball of pit.balls.slice(9)) expect(pit.seen(ball).y).toBeGreaterThan(380);
    run(8);
    expect(pit.resting).toBe(true);
  });

  it("lets every group line up, one straight after another", () => {
    run(4);
    for (let first = 0; first < 36; first += 6) {
      const slots = new Map<string, Slot>(ids.slice(first, first + 6).map((id, i) => [id, { x: 130 + ((i * 5) % 6) * 138, y: 90 }]));
      pit.call(slots);
      run(2.2);
      for (const [id, slot] of slots) {
        const at = pit.seen(pit.balls.find((b) => b.id === id)!);
        expect(Math.hypot(at.x - slot.x, at.y - slot.y), id).toBeLessThan(4);
      }
    }
  });

  it("brings a ball dragged out of the line back to its name, past the others", () => {
    run(4); pit.call(line(9)); run(2.5);
    const ball = pit.balls[1];
    for (let i = 0; i < 40; i++) { pit.hold(ball, { x: 268 + i * 24, y: 90 }); run(1 / 60); }
    pit.letGo(); run(2.5);
    for (const [id, slot] of line(9)) {
      const at = pit.seen(pit.balls.find((b) => b.id === id)!);
      expect(Math.hypot(at.x - slot.x, at.y - slot.y), id).toBeLessThan(4);
    }
  });

  it("takes them back into the pile", () => {
    run(4); pit.call(line(9)); run(2.5); pit.call(new Map()); run(4);
    const { front, r } = pit.space;
    for (const { p } of pit.balls) {
      expect(p.z).toBeLessThan(front - r * 0.85);
      expect(p.y).toBeLessThan(0);
    }
  });

  it("lets a ball be picked up and thrown, but not out of the stage", () => {
    run(5);
    const ball = pit.balls[4], from = pit.seen(ball);
    let highest = -Infinity;
    for (let i = 0; i < 12; i++) { pit.hold(ball, { x: from.x, y: from.y - i * 40 }); run(1 / 60); }
    expect(pit.resting).toBe(false);
    pit.letGo();
    run(4, () => { highest = Math.max(highest, ball.p.y); });
    expect(highest).toBeGreaterThan(0);
    expect(highest).toBeLessThan(pit.space.top);
  });

  it("finds the ball under the pointer", () => {
    run(4); pit.call(line(5)); run(2.5);
    expect(pit.pick({ x: 130 + 2 * 138, y: 95 })?.id).toBe("ball-2");
    expect(pit.pick({ x: 700, y: 250 })).toBeNull();
  });

  it("keeps the pile on the floor and the line on its names when the stage grows and shrinks", () => {
    run(5); pit.call(line(6)); run(2.5);
    const pile = pit.balls.slice(6).map((b) => pit.seen(b).y);
    for (const h of [820, 688]) {
      pit.resize({ w: 1440, h }); pit.call(line(6));
      pit.balls.slice(6).forEach((b, i) => expect(Math.abs(pit.seen(b).y - pile[i] - (h - 688)), b.id).toBeLessThan(3));
      run(0.5);
      for (const [id, slot] of line(6)) expect(Math.abs(pit.seen(pit.balls.find((b) => b.id === id)!).y - slot.y), id).toBeLessThan(6);
    }
  });

  it("keeps everything inside when the window changes size", () => {
    run(4); pit.resize({ w: 960, h: 688 }); run(5);
    const { side, r } = pit.space;
    for (const { p } of pit.balls) expect(Math.abs(p.x)).toBeLessThan(side - r * 0.85);
  });
});
