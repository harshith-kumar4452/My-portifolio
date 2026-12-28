import { Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { mountClock } from "@/workspace/clock";

it("tracks local time around the spindle, including after a suspended tab resumes", () => {
  const room = new Group(), hour = new Group(), minute = new Group();
  hour.position.set(-0.89, 2.0475, -3.176);
  minute.position.set(-0.89, 2.065, -3.1735);
  const clock = mountClock(room, hour, minute);
  const time = new Date(2026, 11, 27, 15, 15).getTime();
  expect(clock.tick(false, time)).toBe(true);
  expect(hour.parent!.rotation.z).toBeCloseTo(-3.25 * Math.PI / 6);
  const pos = minute.getWorldPosition(new Vector3());
  expect(pos.x).toBeCloseTo(-0.845);
  expect(pos.y).toBeCloseTo(2.02);
  expect(clock.tick(false, time + 500)).toBe(false);
  expect(clock.tick(false, time + 1000)).toBe(true);
  expect(room.children[2].rotation.z).toBeCloseTo(-Math.PI / 30);
  const midnight = new Date(2026, 11, 28).getTime();
  expect(clock.tick(true, midnight)).toBe(true);
  expect(room.children[2].visible).toBe(false);
  expect(hour.parent!.rotation.z).toBeCloseTo(0);
  expect(minute.parent!.rotation.z).toBeCloseTo(0);
  expect(clock.tick(true, midnight + 59000)).toBe(false);
  expect(clock.tick(true, midnight + 60000)).toBe(true);
  expect(minute.parent!.rotation.z).toBeCloseTo(-Math.PI / 30);
  clock.dispose();
});
