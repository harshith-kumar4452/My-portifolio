import { describe, expect, it } from "vitest";
import { roomResolution } from "@/lib/budget";
import { SECTIONS } from "@/lib/content/schema";
import { ease, fovFor, hourAt, sceneAt, shotAt, whereAt, type Stretch } from "@/workspace/journey";
import { bay, DESK, HOME, HOOKS, PRINTS, ROOM, SCHOOLS, SEAT, SHELF, SPOTS, STATIONS, type Shot, type Station } from "@/workspace/plan";
import { centre, progressOf, SCREEN, slot } from "@/workspace/rail";
import { turnBy, Walker } from "@/workspace/walker";

const VIEW = 900;
/** Three sections: one that is held, one exactly as tall as the window, one long. */
const page: Stretch[] = [{ top: 0, height: 1300 }, { top: 1700, height: 900 }, { top: 3000, height: 2700 }];
const stations: Station[] = [HOME, STATIONS.about, STATIONS.stack];

describe("the way through the page", () => {
  it("holds a scene while its section fills the window", () => {
    expect(whereAt(0, VIEW, page)).toEqual({ from: 0, to: 0, travel: 0, read: 0 });
    expect(whereAt(200, VIEW, page)).toMatchObject({ from: 0, to: 0, read: 0.5 });
    expect(whereAt(400, VIEW, page)).toMatchObject({ from: 0, to: 0, read: 1 });
  });
  it("travels between sections, and arrives when the next one fills the window", () => {
    expect(whereAt(1050, VIEW, page)).toMatchObject({ from: 0, to: 1, travel: 0.5 });
    expect(whereAt(1700, VIEW, page)).toMatchObject({ from: 1, to: 1, travel: 0 });
    expect(whereAt(99999, VIEW, page)).toMatchObject({ from: 2, to: 2, read: 1 });
    expect(whereAt(-80, VIEW, page)).toMatchObject({ from: 0, to: 0, read: 0 });
  });
  it("copes with no sections at all", () => { expect(whereAt(10, VIEW, [])).toEqual({ from: 0, to: 0, travel: 0, read: 0 }); });

  it("never jumps: the camera moves a little for a little scrolling", () => {
    for (const aspect of [0.46, 0.75, 1, 1.6, 2.4]) {
      let last: Shot | null = null;
      for (let y = 0; y < 4800; y += 8) {
        const s = shotAt(whereAt(y, VIEW, page), stations, aspect);
        if (last) for (const k of ["eye", "at"] as const) expect(Math.hypot(...s[k].map((v, i) => v - last![k][i])), `${k} at ${y}`).toBeLessThan(0.13);
        expect(s.fov).toBeGreaterThan(20);
        last = s;
      }
    }
  });
  it("makes room for his captions on a phone, bit by bit, and leaves wide windows alone", () => {
    const { under, tall } = STATIONS.questions, one = [STATIONS.questions], at = { from: 0, to: 0, travel: 0, read: 0 }, x = (aspect: number, said?: number) => shotAt(at, one, aspect, said).eye[0];
    expect(x(0.46)).toBeCloseTo(tall[0].eye[0]);
    expect(x(0.46, 1)).toBeCloseTo(under!.eye[0]);
    expect(x(0.46, 0.5)).toBeCloseTo((under!.eye[0] + tall[0].eye[0]) / 2);
    expect(shotAt(at, one, 1.6, 1)).toEqual(shotAt(at, one, 1.6));
  });
  it("lets evening fall and never turns the clock back", () => {
    let last = 0;
    for (let y = 0; y < 4800; y += 20) { const h = hourAt(whereAt(y, VIEW, page), stations); expect(h).toBeGreaterThanOrEqual(last - 1e-9); last = h; }
  });
  it("does not flicker between two scenes on the line between them", () => {
    const p = { from: 0, to: 1, travel: 0.45, read: 1 };
    expect(sceneAt(p, 0)).toBe(0);
    expect(sceneAt(p, 1)).toBe(1);
    expect(sceneAt({ ...p, travel: 0.6 }, 0)).toBe(1);
    expect(sceneAt({ ...p, travel: 0.3 }, 1)).toBe(0);
  });
  it("starts and stops gently", () => { expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(0.02)).toBeLessThan(0.001); });
  it("keeps enough of the room in a narrow picture", () => {
    expect(fovFor(40, 1.6)).toBe(40);
    expect(fovFor(46, 0.46)).toBeGreaterThan(46);
    expect(fovFor(46, 0.3)).toBeLessThanOrEqual(66);
  });
});

describe("the room", () => {
  const all = Object.entries({ home: HOME, ...STATIONS });
  it("has a place for every section", () => { for (const id of SECTIONS) expect(STATIONS[id], id).toBeDefined(); });
  it.each(all)("keeps the camera and him inside it: %s", (_, s) => {
    for (const { eye } of [...s.wide, ...s.tall]) {
      expect(eye[0]).toBeGreaterThan(ROOM.left + 0.3); expect(eye[0]).toBeLessThan(ROOM.right - 0.3);
      expect(eye[1]).toBeGreaterThan(1); expect(eye[1]).toBeLessThan(ROOM.height - 0.5);
      expect(eye[2]).toBeGreaterThan(ROOM.back + 0.8); expect(eye[2]).toBeLessThan(ROOM.front - 0.3);
    }
    for (const m of [s.mark, s.markTall]) if (m) {
      const shelf = Math.abs(m.x - SHELF.x) < SHELF.width / 2 + 0.1 && m.z < SHELF.z + 0.45, desk = Math.abs(m.x - DESK.x) < DESK.width / 2 + 0.2 && m.z < DESK.z + DESK.depth / 2 + 0.2;
      expect(shelf || desk).toBe(false);
      expect(m.x).toBeLessThan(ROOM.right - 0.4);
    }
  });
  it.each(all)("never puts the camera inside him: %s", (_, s) => {
    const stands = (tall: boolean) => (tall && s.markTall) || s.mark || { x: SEAT.x, z: SEAT.z };
    s.wide.forEach(({ eye }) => expect(Math.hypot(eye[0] - stands(false).x, eye[2] - stands(false).z)).toBeGreaterThan(1.4));
    s.tall.forEach(({ eye }) => expect(Math.hypot(eye[0] - stands(true).x, eye[2] - stands(true).z)).toBeGreaterThan(1.4));
  });
  it("hangs everything on a wall or puts it on the desk", () => {
    for (const [, , z] of SCHOOLS) expect(z).toBeCloseTo(ROOM.back, 1);
    for (const [x] of [...HOOKS, ...PRINTS]) expect(x).toBeCloseTo(ROOM.right, 1);
    for (const [x, y, z] of Object.values(SPOTS)) { expect(Math.abs(x - DESK.x)).toBeLessThan(DESK.width / 2); expect(y).toBeGreaterThan(DESK.height); expect(Math.abs(z - DESK.z)).toBeLessThan(DESK.depth / 2); }
    expect(new Set([0, 1, 2, 3, 4, 5].map((i) => bay(i).join())).size).toBe(6);
  });
});

describe("walking", () => {
  const walk = (w: Walker, seconds: number, each?: (w: Walker, dt: number) => void, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) { w.step(dt); each?.(w, dt); } };

  it("turns the short way round", () => {
    expect(turnBy(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2);
    expect(turnBy(-3, 3)).toBeCloseTo(-(Math.PI * 2 - 6));
    expect(turnBy(0, Math.PI * 4)).toBeCloseTo(0);
  });
  it("arrives where he was sent, facing the right way, and stops", () => {
    const w = new Walker({ x: -2, z: -1.7, yaw: 0.6 });
    w.to({ x: 2, z: -2.2, yaw: -0.45 });
    walk(w, 9);
    expect(w.arrived).toBe(true);
    expect(w.x).toBeCloseTo(2, 1); expect(w.z).toBeCloseTo(-2.2, 1); expect(turnBy(w.yaw, -0.45)).toBeCloseTo(0, 1);
    expect(w.speed).toBeLessThan(0.05);
  });
  it("walks at a person's pace, without jumps, and mostly the way he faces", () => {
    const w = new Walker({ x: -2, z: -1.7, yaw: 0.6 });
    w.to({ x: 2.5, z: -0.4, yaw: -1.2 });
    let last = { x: w.x, z: w.z }, sideways = 0, far = 0;
    walk(w, 9, (now, dt) => {
      const dx = now.x - last.x, dz = now.z - last.z, step = Math.hypot(dx, dz);
      expect(step / dt).toBeLessThan(1.1);
      far += step; sideways += Math.abs(dx * Math.cos(now.yaw) - dz * Math.sin(now.yaw));
      last = { x: now.x, z: now.z };
    });
    expect(far).toBeGreaterThan(4.4);
    expect(sideways / far).toBeLessThan(0.25);
  });
  it("can be sent elsewhere on the way", () => {
    const w = new Walker({ x: 0, z: 0, yaw: 0 });
    w.to({ x: 3, z: 0, yaw: 0 }); walk(w, 1.5);
    const at = w.x;
    w.to({ x: -1, z: 0.5, yaw: 1 });
    expect(w.x).toBe(at);
    walk(w, 8);
    expect(w.x).toBeCloseTo(-1, 1); expect(w.z).toBeCloseTo(0.5, 1);
  });
  it("is let off most of a way nobody sees", () => {
    const w = new Walker({ x: -2, z: -1.7, yaw: 0.6 });
    w.to({ x: 2.5, z: -0.4, yaw: -1.2 });
    w.skip(1.3);
    expect(w.left).toBeCloseTo(1.3);
    walk(w, 4);
    expect(w.arrived).toBe(true);
  });
  it("does not walk to where he already is", () => {
    const w = new Walker({ x: 1, z: 1, yaw: 0 });
    w.to({ x: 1.05, z: 1, yaw: 2 }); walk(w, 2.5);
    expect(w.x).toBe(1); expect(turnBy(w.yaw, 2)).toBeCloseTo(0, 1);
  });
});

describe("the row of projects", () => {
  it("rests at each project, and moves on between them", () => {
    for (const n of [1, 2, 4, 7]) for (let i = 0; i < n; i++) {
      expect(centre(progressOf(i, n), n)).toBeCloseTo(i);
      if (n > 1) { expect(centre(progressOf(i, n) + 0.18 / (n - 1), n)).toBeCloseTo(Math.min(i, n - 1)); expect(centre(progressOf(i, n) - 0.18 / (n - 1), n)).toBeCloseTo(Math.max(0, i)); }
    }
  });
  it("only ever moves forward", () => { let last = -1; for (let p = 0; p <= 1; p += 0.004) { const c = centre(p, 5); expect(c).toBeGreaterThanOrEqual(last); last = c; } });
  it("shows the middle one straight, largest and brightest, with its words", () => {
    expect(slot(0, 0)).toMatchObject({ size: 1, light: 1, words: 1 });
    for (const v of [slot(0, 1).along, slot(0, 1).turn, slot(0, 1).up, slot(0, 1).back]) expect(v).toBeCloseTo(0);
    expect(slot(1, 1).words).toBe(0);
  });
  it("keeps them apart, in order and turned towards the middle", () => {
    let last = -Infinity;
    for (let d = -3; d <= 3; d += 0.05) { const s = slot(d, 0); expect(s.along).toBeGreaterThan(last); last = s.along; expect(Math.sign(s.turn) * Math.sign(d)).not.toBe(1); }
    expect(slot(1, 0).along - slot(0, 0).along).toBeGreaterThan(SCREEN.width);
  });
});

describe("room rendering resolution", () => {
  it("retains high-density detail on a phone under load", () => {
    expect(roomResolution(390, 844, 3, "lite", false)).toEqual({ ceiling: 2, minimum: 1.5 });
  });
  it("bounds desktop framebuffer cost without undersampling normal displays", () => {
    const { ceiling, minimum } = roomResolution(1440, 900, 2, "full", false);
    expect(ceiling * ceiling * 1440 * 900).toBeLessThanOrEqual(4200001);
    expect(ceiling).toBeGreaterThan(minimum);
    expect(roomResolution(1920, 1080, 1, "full", false).ceiling).toBe(1);
  });
  it("preserves a lighter path on software renderers", () => {
    expect(roomResolution(390, 844, 3, "lite", true)).toEqual({ ceiling: 1.5, minimum: 1 });
  });
});
