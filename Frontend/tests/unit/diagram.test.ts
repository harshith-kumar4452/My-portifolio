import { describe, expect, it } from "vitest";
import { BUNDLED } from "@/lib/content/bundled";
import { Content, Plan } from "@/lib/content/schema";
import { draw } from "@/lib/diagram";

const drawn = Content.parse(BUNDLED).projects.flatMap((p) => (p.plan ? [[p.id, p.plan] as const] : []));

/** The points a line passes through, every four pixels. Its corners are cut a little, which changes nothing here. */
function along(d: string) {
  const out: [number, number][] = [];
  let x = 0, y = 0;
  const go = (tx: number, ty: number) => { const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / 4)); for (let i = 1; i <= n; i++) out.push([x + ((tx - x) * i) / n, y + ((ty - y) * i) / n]); x = tx; y = ty; };
  for (const [, kind, rest] of d.matchAll(/([MHVQ])([^MHVQ]*)/g)) {
    const n = rest.trim().split(/ +/).map(Number);
    if (kind === "M") { [x, y] = n; out.push([x, y]); } else if (kind === "H") go(n[0], y); else if (kind === "V") go(x, n[0]); else { go(n[0], n[1]); go(n[2], n[3]); }
  }
  return out;
}

describe.each(drawn)("the drawing of %s", (id, plan) => {
  it("follows its own rules", () => {
    expect(Plan.safeParse(plan).error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? []).toEqual([]);
    expect(plan.flows.length, "requests to follow").toBeGreaterThan(0);
  });

  it.each(["wide", "tall"] as const)("reaches every part and runs through none (%s)", (kind) => {
    const pic = draw(plan, kind), [w, h] = pic.card;
    const within = (x: number, y: number, part: string, by: number) => { const [l, t] = pic.at[part]; return x > l - by && x < l + w + by && y > t - by && y < t + h + by; };
    expect(pic.lines.length).toBe(plan.links.length);
    pic.lines.forEach((line, i) => {
      const { from, to } = plan.links[i], points = along(line.d), first = points[0], last = points[points.length - 1];
      expect(within(...first, from, 0.5), `${from} to ${to} starts there`).toBe(true);
      expect(within(...last, to, 0.5), `${from} to ${to} ends there`).toBe(true);
      for (const p of plan.parts) expect(points.some(([x, y]) => within(x, y, p.id, -1)), `${from} to ${to} through ${p.id}`).toBe(false);
      for (const [x, y] of points) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(pic.w); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(pic.h); }
    });
    const boxes = plan.parts.map((p) => pic.at[p.id]);
    boxes.forEach(([x, y], i) => boxes.slice(i + 1).forEach(([a, b]) => expect(Math.abs(x - a) >= w || Math.abs(y - b) >= h, "parts stand apart").toBe(true)));
  });
});

it("is drawn again only when something moves", () => {
  const [, plan] = drawn[0], first = draw(plan, "wide");
  const reworded = { ...plan, parts: plan.parts.map((p, i) => (i ? p : { ...p, name: "Other", text: "Other" })) };
  expect(draw(reworded, "wide")).toBe(first);
  const moved = { ...plan, parts: plan.parts.map((p, i) => (i ? p : { ...p, at: [5, 6] as [number, number] })) };
  expect(draw(moved, "wide")).not.toBe(first);
});
