import { describe, expect, it } from "vitest";
import { clear, findSpot, standing, type Box } from "@/lib/mini/places";
import { seeded } from "@/lib/mini/brain";

const view = { width: 1440, height: 900 };
const size = { w: 86, h: 205 };
const column: Box = { left: 0, right: 900, top: 68, bottom: 900 };

describe("where Mini Harshith may stand", () => {
  it("stands on a ledge beside the text rather than in mid-air", () => {
    const spot = findSpot({ view, top: 68, boxes: [column], grounds: [{ y: 640, left: 0, right: 1440 }], size });
    expect(spot).not.toBeNull();
    expect(spot!.y).toBe(640);
    expect(spot!.x).toBeGreaterThan(900 + size.w / 2);
  });

  it("goes near what he is asked to point at", () => {
    const spot = findSpot({ view, top: 68, boxes: [column], grounds: [], size, near: { x: 1000, y: 400 } });
    expect(Math.hypot(spot!.x - 1000, spot!.y - 400)).toBeLessThan(80);
  });

  it("stays away when the page is full", () => {
    expect(findSpot({ view, top: 68, boxes: [{ left: 0, right: 1440, top: 68, bottom: 900 }], grounds: [], size })).toBeNull();
  });

  it("never covers anything, on two hundred made-up pages", () => {
    const random = seeded(2026);
    for (let n = 0; n < 200; n++) {
      const v = { width: 320 + random() * 1600, height: 560 + random() * 700 };
      const boxes = Array.from({ length: 14 }, () => {
        const left = random() * v.width, top = random() * v.height;
        return { left, top, right: left + 30 + random() * 420, bottom: top + 14 + random() * 160 };
      });
      const grounds = [{ y: random() * v.height, left: 0, right: v.width }];
      const spot = findSpot({ view: v, top: 68, boxes, grounds, size });
      if (!spot) continue;
      const box = standing(spot.x, spot.y, size);
      expect(clear(box, boxes)).toBe(true);
      expect(box.top).toBeGreaterThanOrEqual(68);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(v.width);
      expect(box.bottom).toBeLessThanOrEqual(v.height);
      // He can walk the whole stretch without covering anything either.
      for (let x = spot.left; x <= spot.right; x += 36) expect(clear(standing(x, spot.y, size), boxes)).toBe(true);
    }
  });
});
