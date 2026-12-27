import { Quaternion, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { onWriteDown, writeDown } from "@/lib/paper";
import { away, END, fall, folds, HOVER, page, spin } from "@/workspace/flight";
import { MOST } from "@/workspace/jar";
import { crease, heap, sheet, SHUT } from "@/workspace/paper";
import { JAR, PAPER } from "@/workspace/plan";

const box = (over: number, across: number, bend = 0) => {
  const g = sheet(PAPER.w, PAPER.h, 4, 4);
  crease(g, PAPER.w, PAPER.h, over, across, bend);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return { w: max.x - min.x, h: max.y - min.y, d: max.z - min.z, mid: [(max.x + min.x) / 2, (max.y + min.y) / 2] };
};

describe("a sheet of paper", () => {
  it("is as large as it should be when open, and lies flat", () => {
    const b = box(0, 0);
    expect(b.w).toBeCloseTo(PAPER.w, 5); expect(b.h).toBeCloseTo(PAPER.h, 5); expect(b.d).toBeLessThan(0.001);
  });
  it("is a quarter of that once it is folded twice, thin, and still around its middle", () => {
    const b = box(SHUT.over, SHUT.across);
    expect(b.w).toBeGreaterThan(PAPER.w * 0.49); expect(b.w).toBeLessThan(PAPER.w * 0.54);
    expect(b.h).toBeGreaterThan(PAPER.h * 0.49); expect(b.h).toBeLessThan(PAPER.h * 0.54);
    expect(b.d).toBeLessThan(0.04);
    expect(Math.abs(b.mid[0])).toBeLessThan(0.006); expect(Math.abs(b.mid[1])).toBeLessThan(0.006);
  });
  it("keeps its written side inside", () => {
    // The left upper panel stays where it is with its writing towards z. The others come to lie in front of it.
    const g = sheet(PAPER.w, PAPER.h, 2, 2);
    crease(g, PAPER.w, PAPER.h, SHUT.over, SHUT.across);
    const p = g.getAttribute("position"), each = p.count / 4, z = (panel: number) => { let s = 0; for (let i = 0; i < each; i++) s += p.getZ(panel * each + i); return s / each; };
    expect(z(0)).toBeLessThan(z(2)); expect(z(2)).toBeLessThan(z(3)); expect(z(3)).toBeLessThan(z(1));
  });
});

describe("the heap in the jar", () => {
  const w = PAPER.w / 2, h = PAPER.h / 2, inside = JAR.radius - 0.009, all = heap(MOST, w, h, inside);
  const corners = (i: number) => {
    const q = new Quaternion(...all[i].turn), at = new Vector3(...all[i].at);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new Vector3((a * w) / 2, (b * h) / 2, 0).applyQuaternion(q).add(at));
  };
  it("is the same on every visit", () => expect(heap(MOST, w, h, inside)).toEqual(all));
  it("stays inside the glass and above the floor", () => {
    all.forEach((_, i) => corners(i).forEach((c) => { expect(Math.hypot(c.x, c.z)).toBeLessThan(inside + 0.004); expect(c.y).toBeGreaterThan(-0.004); }));
  });
  it("grows, and still leaves room under the mouth when it is full", () => {
    const top = (n: number) => Math.max(...all.slice(0, n).flatMap((_, i) => corners(i).map((c) => c.y)));
    expect(top(7)).toBeGreaterThan(0.012); expect(top(20)).toBeGreaterThan(top(7)); expect(top(MOST)).toBeGreaterThan(top(20));
    expect(top(MOST)).toBeLessThan(JAR.height - 0.06);
  });
  it("lies the way paper lies", () => {
    all.forEach(({ turn }) => { const face = new Vector3(0, 0, 1).applyQuaternion(new Quaternion(...turn)); expect(Math.abs(face.y)).toBeGreaterThan(0.6); });
  });
  it("fits through the mouth", () => expect(Math.hypot(w, h) / 2).toBeLessThan(JAR.neck - 0.0055));
});

describe("the flight", () => {
  const steps = Array.from({ length: 271 }, (_, i) => (i / 270) * END);
  it("begins open on the page and ends folded on the heap", () => {
    [folds(0).over, folds(0).across, folds(0).bend, away(0), page(0), spin(0)].forEach((v, i) => expect(v).toBeCloseTo([0, 0, 0, 0, 1, 0][i]));
    expect(folds(HOVER).over).toBeCloseTo(SHUT.over); expect(folds(HOVER).across).toBeCloseTo(SHUT.across);
    expect(away(HOVER)).toBe(1); expect(page(HOVER)).toBe(0); expect(spin(HOVER)).toBeCloseTo(Math.PI * 2);
    expect(fall(HOVER)).toMatchObject({ height: 1, rest: 0 }); expect(fall(END).height).toBeCloseTo(0); expect(fall(END).rest).toBe(1); expect(fall(END).slip).toBeCloseTo(0);
  });
  it("is folded before it is over the jar", () => { const t = steps.find((s) => folds(s).across >= SHUT.across - 1e-6)!; expect(away(t)).toBeLessThan(0.7); });
  it("never jumps", () => {
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1], b = steps[i];
      expect(Math.abs(away(b) - away(a))).toBeLessThan(0.03); expect(Math.abs(folds(b).over - folds(a).over)).toBeLessThan(0.1);
      expect(Math.abs(fall(b).height - fall(a).height)).toBeLessThan(0.035); expect(Math.abs(fall(b).slip - fall(a).slip)).toBeLessThan(0.002);
    }
  });
  it("only ever goes down when it falls, and not through the glass", () => {
    const falling = steps.filter((t) => t > HOVER);
    falling.forEach((t, i) => { if (i) expect(fall(t).height).toBeLessThanOrEqual(fall(falling[i - 1]).height + 1e-9); expect(Math.abs(fall(t).slip)).toBeLessThan(0.03); });
  });
});

describe("a question that the guide has written down", () => {
  it("waits for the paper, and gets there once", () => {
    const first = vi.fn(), second = vi.fn();
    writeDown("Does he like tea?");
    const off = onWriteDown(first);
    expect(first.mock.calls).toEqual([["Does he like tea?"]]);
    writeDown("Or coffee?");
    expect(first).toHaveBeenLastCalledWith("Or coffee?");
    off();
    onWriteDown(second)();
    expect(second).not.toHaveBeenCalled();
  });
});
