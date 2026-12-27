import type { Plan } from "./content/schema";

/**
 * Draws a plan. It puts the parts in their places and finds a way for every line around them, the way an engineer would
 * draw it: straight runs, few turns, few crossings, and never through a part. The page arrives with the finished drawing,
 * so it can be read before any script has run, and without one.
 */

/** Everything sits on a grid with this many pixels between its lines. */
const U = 8;
export type Drawing = {
  w: number; h: number;
  /** How large a part is, and where the top left corner of each one is. */
  card: [number, number]; at: Record<string, [number, number]>;
  /** One for each link, in their order: the line, its arrowhead, and a place for a label. */
  lines: { d: string; tip: string; mid: [number, number] }[];
};
type Box = { x: number; y: number };
type Point = [number, number];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

/** For screens: the parts stand where the plan says. */
function wide(plan: Plan) {
  const cols = [...new Set(plan.parts.map((p) => p.at[0]))].sort((a, b) => a - b), rows = Math.max(...plan.parts.map((p) => p.at[1])) + 1;
  const cw = 21, ch = 9, edge = 3;
  const gx = cols.length > 1 ? clamp(Math.floor((148 - cols.length * cw) / (cols.length - 1)), 10, 24) : 0, gy = rows > 1 ? clamp(Math.floor((72 - rows * ch) / (rows - 1)), 6, 11) : 0;
  return {
    cw, ch, w: 2 * edge + cols.length * cw + (cols.length - 1) * gx, h: 2 * edge + rows * ch + (rows - 1) * gy,
    boxes: plan.parts.map<Box>((p) => ({ x: edge + cols.indexOf(p.at[0]) * (cw + gx), y: edge + p.at[1] * (ch + gy) })), share: 4,
  };
}

/** For phones: two beside each other, in the same order from start to end. */
function tall(plan: Plan) {
  const cw = 19, ch = 8, gx = 6, gy = 5, edge = 3, boxes: Box[] = [];
  let row = -1, was = -1, col = 1;
  for (const [i, p] of [...plan.parts.entries()].sort(([, a], [, b]) => a.at[0] - b.at[0] || a.at[1] - b.at[1])) {
    if (col === 1 || p.at[0] !== was) { row++; col = 0; } else col = 1;
    was = p.at[0]; boxes[i] = { x: edge + col * (cw + gx), y: edge + row * (ch + gy) };
  }
  return { cw, ch, w: 2 * edge + 2 * cw + gx, h: 2 * edge + (row + 1) * ch + row * gy, boxes, share: 0.8 };
}

/** The nearest open places first. */
class Heap {
  private f: number[] = []; private s: number[] = [];
  get size() { return this.f.length; }
  push(f: number, s: number) {
    let i = this.f.length;
    while (i > 0) { const up = (i - 1) >> 1; if (this.f[up] <= f) break; this.f[i] = this.f[up]; this.s[i] = this.s[up]; i = up; }
    this.f[i] = f; this.s[i] = s;
  }
  pop() {
    const top = this.s[0], f = this.f.pop()!, s = this.s.pop()!, n = this.f.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.f[c + 1] < this.f[c]) c++;
        if (this.f[c] >= f) break;
        this.f[i] = this.f[c]; this.s[i] = this.s[c]; i = c;
      }
      this.f[i] = f; this.s[i] = s;
    }
    return top;
  }
}

/** The corners of every line. */
function route(plan: Plan, { cw, ch, w, h, boxes, share }: ReturnType<typeof wide>) {
  const W = w + 1, N = W * (h + 1), index = new Map(plan.parts.map((p, i) => [p.id, i]));
  const ends = plan.links.map((l) => [index.get(l.from)!, index.get(l.to)!] as const);
  const closed = new Uint8Array(N), near = new Float32Array(N);
  for (const b of boxes) for (let y = b.y - 1; y <= b.y + ch + 1; y++) for (let x = b.x - 1; x <= b.x + cw + 1; x++) {
    if (x < 0 || y < 0 || x > w || y > h) continue;
    if (x >= b.x && x <= b.x + cw && y >= b.y && y <= b.y + ch) closed[y * W + x] = 1; else near[y * W + x] = 3;
  }
  // Which lines already pass through a place, along (0) and across (1).
  const along = [Array.from({ length: N }, () => [] as number[]), Array.from({ length: N }, () => [] as number[])];
  const kin = (a: number, b: number) => ends[a][0] === ends[b][0] || ends[a][1] === ends[b][1];
  const dearth = (me: number, at: number, axis: number) => {
    let cost = 0;
    for (const l of along[axis][at]) cost += kin(l, me) ? share : 40;
    for (const l of along[1 - axis][at]) cost += kin(l, me) ? 1 : 7;
    const side = axis === 0 ? W : 1;
    for (const next of [at - side, at + side]) if (next >= 0 && next < N) for (const l of along[axis][next]) if (!kin(l, me)) cost += 1.5;
    return cost;
  };
  /** Where a line may leave or reach a part: near the middle of a side. */
  const ports = (b: Box) => {
    const out: { x: number; y: number; d: number; cost: number }[] = [];
    for (let k = 2; k <= ch - 2; k++) { const cost = Math.abs(k - ch / 2) * 0.8; out.push({ x: b.x + cw, y: b.y + k, d: 0, cost }, { x: b.x, y: b.y + k, d: 2, cost }); }
    for (let k = 4; k <= cw - 4; k++) { const cost = Math.abs(k - cw / 2) * 0.5 + 0.5; out.push({ x: b.x + k, y: b.y + ch, d: 1, cost }, { x: b.x + k, y: b.y, d: 3, cost }); }
    return out;
  };

  const best = new Float64Array(N * 4), from = new Int32Array(N * 4);
  function find(me: number): Point[] {
    const a = boxes[ends[me][0]], b = boxes[ends[me][1]], heap = new Heap();
    const goal = new Map(ports(b).map((p) => [(p.y * W + p.x) * 4 + ((p.d + 2) % 4), p.cost]));
    const far = (x: number, y: number) => Math.max(b.x - x, 0, x - b.x - cw) + Math.max(b.y - y, 0, y - b.y - ch);
    best.fill(Infinity); from.fill(-1);
    for (const p of ports(a)) {
      const s = (p.y * W + p.x) * 4 + p.d, cost = p.cost + dearth(me, p.y * W + p.x, p.d % 2);
      if (cost < best[s]) { best[s] = cost; heap.push(cost + far(p.x, p.y), s); }
    }
    let end = -1, least = Infinity;
    while (heap.size) {
      const s = heap.pop(), g = best[s], d = s & 3, at = s >> 2, x = at % W, y = (at - x) / W;
      if (g + far(x, y) >= least) break;
      const last = goal.get(s);
      if (last !== undefined && g + last < least) { least = g + last; end = s; }
      const inside = closed[at], starting = from[s] < 0;
      if (inside && !starting) continue;
      for (let turn = 0; turn < 4; turn++) {
        if (turn === 2 || (starting && turn)) continue;
        const e = (d + turn) & 3, nx = x + DX[e], ny = y + DY[e];
        if (nx < 1 || ny < 1 || nx >= w || ny >= h) continue;
        const to = ny * W + nx, t = to * 4 + e;
        if (closed[to] && !goal.has(t)) continue;
        // A corner uses both directions of its place.
        const cost = g + 1 + (closed[to] || starting ? 0 : near[to]) + (turn ? 6 + dearth(me, at, e % 2) : 0) + dearth(me, to, e % 2);
        if (cost < best[t]) { best[t] = cost; from[t] = s; heap.push(cost + far(nx, ny), t); }
      }
    }
    const way: Point[] = [];
    for (let s = end; s >= 0; s = from[s]) { const at = s >> 2; way.push([at % W, Math.floor(at / W)]); }
    return way.reverse();
  }
  const mark = (me: number, way: Point[], on: boolean) => way.forEach(([x, y], i) => {
    const at = y * W + x;
    for (const other of [way[i - 1], way[i + 1]]) {
      if (!other) continue;
      const list = along[other[0] === x ? 1 : 0][at], k = list.indexOf(me);
      if (on && k < 0) list.push(me);
      if (!on && k >= 0) list.splice(k, 1);
    }
  });

  const length = (i: number) => { const [a, b] = ends[i].map((k) => boxes[k]); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + (plan.links[i].planned ? 1e4 : 0); };
  const order = ends.map((_, i) => i).sort((i, j) => length(i) - length(j)), ways: Point[][] = [];
  // Once all of them have a way, each may look for a better one.
  for (let round = 0; round < 3; round++) for (const i of order) {
    if (ways[i]) mark(i, ways[i], false);
    ways[i] = find(i); mark(i, ways[i], true);
  }
  return ways.map((way) => way.filter(([x, y], i) => { const a = way[i - 1], b = way[i + 1]; return !a || !b || (a[0] === x) !== (b[0] === x) || (a[1] === y) !== (b[1] === y); }));
}

/** A line with round corners. */
function line(corners: Point[]) {
  const p = corners.map(([x, y]) => [x * U, y * U] as Point), n = (v: number) => String(Math.round(v * 10) / 10);
  if (p.length < 2) return { d: "", tip: "", mid: [0, 0] as Point };
  let d = `M${p[0].map(n).join(" ")}`, mid: Point = [0, 0], longest = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [x, y] = p[i], size = Math.abs(x - ax) + Math.abs(y - ay), dx = Math.sign(x - ax), dy = Math.sign(y - ay);
    if (size + (dy ? 0 : 20) > longest) { longest = size + (dy ? 0 : 20); mid = [(x + ax) / 2, (y + ay) / 2]; }
    const next = p[i + 1];
    if (!next) { d += dx ? `H${n(x)}` : `V${n(y)}`; break; }
    const after = Math.abs(next[0] - x) + Math.abs(next[1] - y), r = Math.min(10, size / 2, after / 2), ex = Math.sign(next[0] - x), ey = Math.sign(next[1] - y);
    d += `${dx ? `H${n(x - dx * r)}` : `V${n(y - dy * r)}`}Q${n(x)} ${n(y)} ${n(x + ex * r)} ${n(y + ey * r)}`;
  }
  const [ax, ay] = p[p.length - 2], [x, y] = p[p.length - 1], dx = Math.sign(x - ax), dy = Math.sign(y - ay);
  return { d, tip: `M${n(x)} ${n(y)}L${n(x - dx * 8 - dy * 4.5)} ${n(y - dy * 8 - dx * 4.5)}L${n(x - dx * 8 + dy * 4.5)} ${n(y - dy * 8 + dx * 4.5)}Z`, mid };
}

/** Finding the ways takes a tenth of a second, so a drawing is kept for as long as nothing moves. Its words may change. */
const drawn = new Map<string, Drawing>();
export function draw(plan: Plan, kind: "wide" | "tall"): Drawing {
  const key = JSON.stringify([kind, plan.parts.map((p) => [p.id, p.at]), plan.links.map((l) => [l.from, l.to, l.planned])]), known = drawn.get(key);
  if (known) return known;
  const place = (kind === "wide" ? wide : tall)(plan);
  const made: Drawing = {
    w: place.w * U, h: place.h * U, card: [place.cw * U, place.ch * U],
    at: Object.fromEntries(plan.parts.map((p, i) => [p.id, [place.boxes[i].x * U, place.boxes[i].y * U]])), lines: route(plan, place).map(line),
  };
  if (drawn.size > 80) drawn.delete(drawn.keys().next().value!);
  drawn.set(key, made);
  return made;
}
