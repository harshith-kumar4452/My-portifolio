import { front, over } from "@/lib/scroll";

/** Finds somewhere to stand that covers nothing. Works in viewport pixels. */
export type Box = { left: number; top: number; right: number; bottom: number };
export type Line = { y: number; left: number; right: number };
/** x and y are where his feet go; left and right are how far he can walk from there. */
export type Spot = { x: number; y: number; left: number; right: number };

const STEP = 36;

export function clear(box: Box, boxes: Box[], pad = 0) {
  return !boxes.some((b) => b.left < box.right + pad && b.right > box.left - pad && b.top < box.bottom + pad && b.bottom > box.top - pad);
}

export function standing(x: number, y: number, size: { w: number; h: number }): Box {
  return { left: x - size.w / 2, right: x + size.w / 2, top: y - size.h, bottom: y };
}

export function findSpot(o: {
  view: { width: number; height: number };
  /** Height taken by the fixed navigation. */
  top: number;
  boxes: Box[];
  /** Visible edges he can stand on. Preferred over thin air. */
  grounds: Line[];
  size: { w: number; h: number };
  from?: { x: number; y: number } | null;
  /** Where he would like to be, for example beside something he is pointing at. */
  near?: { x: number; y: number } | null;
}): Spot | null {
  const { view, size, boxes, grounds } = o;
  const inset = size.w / 2 + 8;
  const highest = o.top + size.h + 6;
  const rows: { y: number; ground?: Line }[] = grounds.filter((g) => g.y >= highest && g.y <= view.height - 4).map((g) => ({ y: g.y, ground: g }));
  for (let y = view.height - 14; y >= highest; y -= STEP) rows.push({ y });

  let best: Spot | null = null;
  let score = Infinity;
  for (const { y, ground } of rows) {
    const free: number[] = [];
    for (let x = inset; x <= view.width - inset; x += STEP) {
      if (ground && (x < ground.left || x > ground.right)) continue;
      if (clear(standing(x, y, size), boxes, 8)) free.push(x);
    }
    for (let i = 0; i < free.length; i++) {
      let a = i, b = i;
      while (a > 0 && free[a] - free[a - 1] <= STEP) a--;
      while (b < free.length - 1 && free[b + 1] - free[b] <= STEP) b++;
      const x = free[i], room = free[b] - free[a];
      const s =
        (view.height - y) * 0.35 - (ground ? 150 : 0) - Math.min(room, 420) * 0.15 +
        (o.near ? Math.hypot(x - o.near.x, y - o.near.y) * 1.1 : (view.width - x) * 0.12) +
        (o.from ? Math.hypot(x - o.from.x, y - o.from.y) * 0.05 : 0);
      if (s < score) {
        score = s;
        best = { x, y, left: free[a], right: free[b] };
      }
    }
  }
  return best;
}

/** What is in front of the visitor, and the foot of the page if nothing lies over it. */
const seenNow = <T extends Element>(selector: string, foot: string) => [...front().querySelectorAll<T & HTMLElement>(selector), ...(over() ? [] : document.querySelectorAll<T & HTMLElement>(foot))];

/** Everything a visitor might want to read or press that is on screen now. Text is measured line by line. */
export function readObstacles(extra: Box[] = []): Box[] {
  const out: Box[] = [...extra];
  const seen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight && r.width > 1 && r.height > 1;
  const range = document.createRange();
  seenNow("h1,h2,h3,p,li,dt,dd,time,strong,small,span,a,button,img,input,textarea,canvas,svg", ".footer :is(p,a)").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!seen(r) || el.closest(".room") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (el.matches("img,input,textarea,button,svg,.btn,canvas")) {
      // The cube is drawn in the middle of a larger canvas.
      const slack = el.closest(".cube") && el.tagName === "CANVAS" ? r.width * 0.16 : 0;
      out.push({ left: r.left + slack, right: r.right - slack, top: r.top, bottom: r.bottom });
    } else if (![...el.children].some((c) => c.matches("p,li,ul,ol,h2,h3,div"))) {
      range.selectNodeContents(el);
      for (const line of range.getClientRects()) if (seen(line)) out.push(line);
    }
  });
  return out;
}

/** Edges worth standing on: where one section meets the next, and drawn rules. */
export function readGrounds(): Line[] {
  const out: Line[] = [];
  seenNow("article, article section, .more li, .flow li", ".footer").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top > 0 && r.top < innerHeight) out.push({ y: r.top, left: r.left, right: r.right });
  });
  return out;
}

/** Pictures whose top edge is in view with room to sit on it. */
export function readPerches(size: { w: number; h: number }, boxes: Box[], top: number): (Line & { el: Element })[] {
  return [...front().querySelectorAll(".frame, .case-shots img")].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < top + size.h || r.top > innerHeight * 0.8 || r.width < size.w * 2) return [];
    const xs: number[] = [];
    for (let x = r.left + size.w; x <= r.right - size.w; x += STEP) if (clear({ ...standing(x, r.top - 4, size) }, boxes, 4)) xs.push(x);
    return xs.length ? [{ el, y: r.top, left: xs[0], right: xs[xs.length - 1] }] : [];
  });
}
