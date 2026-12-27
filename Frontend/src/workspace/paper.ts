import { BufferAttribute, BufferGeometry } from "three";

/**
 * A sheet of paper that folds in half and in half again, and the heap that folded sheets make in a jar.
 * Nothing in here knows the room or the page, so it can be tested with numbers.
 */

/** The part of a sheet's height and width that a folded one still has. */
export const HALF = 0.5;
/** How far the two folds are closed in the end, in radians. Paper springs open a little. */
export const SHUT = { over: Math.PI * 0.962, across: Math.PI * 0.94 };
/** Between two layers, so that they never flicker through each other, in metres. */
const GAP = 0.0007;

const swing = (angle: number) => (1 - Math.cos(angle)) / 2;

/**
 * A sheet of `w` by `h` metres, lying in the plane of x and y with its written side towards z. It is made of four panels
 * that share no points, so the creases stay sharp.
 */
export function sheet(w: number, h: number, nx: number, ny: number) {
  const g = new BufferGeometry(), points = 4 * (nx + 1) * (ny + 1), uv = new Float32Array(points * 2), index: number[] = [];
  let k = 0;
  for (let panel = 0; panel < 4; panel++) {
    const right = panel & 1, low = panel >> 1, first = k;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { uv[k * 2] = (right + i / nx) / 2; uv[k * 2 + 1] = ((low ? 0 : 1) + j / ny) / 2; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = first + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; index.push(a, b, d, a, d, c); }
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(points * 3), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(points * 3), 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index);
  crease(g, w, h, 0, 0);
  return g;
}

/**
 * Folds it: first the lower half up over the writing by `over`, then the right half over to the left by `across`.
 * `bend` curves the sheet about its upright axis, as air does. The middle of what is left stays in the origin.
 */
export function crease(g: BufferGeometry, w: number, h: number, over: number, across: number, bend = 0) {
  const p = g.getAttribute("position") as BufferAttribute, uv = g.getAttribute("uv") as BufferAttribute;
  const co = Math.cos(over), so = Math.sin(over), ca = Math.cos(across), sa = Math.sin(across);
  const cx = -(w / 4) * swing(across), cy = (h / 4) * swing(over);
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    let x = (u - 0.5) * w, y = (v - 0.5) * h, z = 0;
    // Paper is never flat: between two creases it bulges by a hair.
    const belly = Math.sin(((u * 2) % 1) * Math.PI) * Math.sin(((v * 2) % 1) * Math.PI) * 0.002 * swing(over);
    const panel = Math.floor(i / (p.count / 4));
    if (panel >> 1) { z = -y * so + GAP * swing(over) - belly; y = y * co; } else z = belly;
    if (panel & 1) { const lift = z; z = x * sa + lift * ca + GAP * 2.4 * swing(across); x = x * ca - lift * sa; }
    if (bend) z += bend * (x * x * 14 - y * y * 5);
    p.setXYZ(i, x - cx, y - cy, z);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}

/** A paper at rest in the jar: where its middle is, and how it is turned, as a quaternion. */
export type Rest = { at: [number, number, number]; turn: [number, number, number, number] };

/** Numbers that look random and are the same on every visit. */
export function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where folded papers of `w` by `h` metres come to lie when they are dropped into a jar one after the other. Each one finds
 * the lowest of a few places, leans on what lies there, and raises the heap for the next.
 */
export function heap(count: number, w: number, h: number, radius: number, seed = 7): Rest[] {
  const random = dice(seed), n = 44, cell = (radius * 2) / n, top = new Float32Array(n * n);
  const S = 5, thick = 0.0125, room = Math.max(0.004, radius - Math.hypot(w, h) * 0.5);
  const rest: Rest[] = [];
  const height = (x: number, z: number) => {
    const i = Math.floor((x + radius) / cell), j = Math.floor((z + radius) / cell);
    return i < 0 || j < 0 || i >= n || j >= n ? 0 : top[j * n + i];
  };
  for (let k = 0; k < count; k++) {
    let best: { y: number; x: number; z: number; yaw: number; gu: number; gv: number } | null = null;
    for (let t = 0; t < 9; t++) {
      const yaw = random() * Math.PI * 2, r = Math.sqrt(random()) * room, a = random() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      // The plane that lies best on what is under it: its middle, and how it rises along both sides.
      let sum = 0, su = 0, sv = 0, uu = 0;
      const under: [number, number, number][] = [];
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
        const u = (i / (S - 1) - 0.5) * w, v = (j / (S - 1) - 0.5) * h, y = height(x + u * c + v * s, z - u * s + v * c);
        under.push([u, v, y]); sum += y; su += u * y; sv += v * y; uu += u * u;
      }
      const vv = (uu * h * h) / (w * w), steep = (g: number) => Math.min(0.62, Math.max(-0.62, g));
      const gu = steep((su / uu) * 1.15), gv = steep((sv / vv) * 1.15), mean = sum / under.length;
      const y = mean + Math.max(...under.map(([u, v, at]) => at - mean - gu * u - gv * v)) * 0.62; // paper gives way
      if (!best || y < best.y) best = { y, x, z, yaw, gu, gv };
    }
    const { x, y, z, yaw, gu, gv } = best!, c = Math.cos(yaw), s = Math.sin(yaw), half = thick / 2;
    // The heap is higher now where it lies.
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 16; j++) {
      const u = (i / 14 - 0.5) * w, v = (j / 16 - 0.5) * h, px = x + u * c + v * s, pz = z - u * s + v * c;
      const a = Math.floor((px + radius) / cell), b = Math.floor((pz + radius) / cell);
      if (a >= 0 && b >= 0 && a < n && b < n) top[b * n + a] = Math.max(top[b * n + a], y + gu * u + gv * v + thick);
    }
    rest.push({ at: [x, y + half, z], turn: lying(yaw, gu, gv, random() < 0.5) });
  }
  return rest;
}

/** Turns a sheet that faces z so that it lies flat, turned by `yaw`, leaning by the two slopes, on its face or on its back. */
function lying(yaw: number, gu: number, gv: number, over: boolean): Rest["turn"] {
  const c = Math.cos(yaw), s = Math.sin(yaw), size = (v: number[]) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
  const across = size([c, gu, -s]), along = [s, gv, c];
  // The three directions of the sheet in the room: its width, its height and its face.
  const face = size([along[1] * across[2] - along[2] * across[1], along[2] * across[0] - along[0] * across[2], along[0] * across[1] - along[1] * across[0]]).map((a) => (over ? -a : a));
  const up = [face[1] * across[2] - face[2] * across[1], face[2] * across[0] - face[0] * across[2], face[0] * across[1] - face[1] * across[0]];
  const m = [across, up, face], trace = m[0][0] + m[1][1] + m[2][2];
  const at = (row: number, col: number) => m[col][row];
  if (trace > 0) { const q = 0.5 / Math.sqrt(trace + 1); return [(at(2, 1) - at(1, 2)) * q, (at(0, 2) - at(2, 0)) * q, (at(1, 0) - at(0, 1)) * q, 0.25 / q]; }
  const i = at(0, 0) > at(1, 1) && at(0, 0) > at(2, 2) ? 0 : at(1, 1) > at(2, 2) ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3;
  const q = 2 * Math.sqrt(1 + at(i, i) - at(j, j) - at(k, k)), out = [0, 0, 0, (at(k, j) - at(j, k)) / q];
  out[i] = 0.25 * q; out[j] = (at(j, i) + at(i, j)) / q; out[k] = (at(k, i) + at(i, k)) / q;
  return out as Rest["turn"];
}
