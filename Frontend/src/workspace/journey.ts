import type { Shot, Station, V3 } from "./plan";

/** One section of the page: where it starts and how tall it is, in page pixels. */
export type Stretch = { top: number; height: number };
/** Between which two scenes the visitor is, how far along, and how far through the scene they are reading. */
export type Place = { from: number; to: number; travel: number; read: number };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Starts and stops gently. */
export const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/**
 * A scene holds still from the moment its section fills the window until its last line has been reached. The stretch
 * between two sections, exactly one window long, is the walk to the next scene. A section hardly taller than the window
 * leaves little time to look around, so the camera drifts less there and never jumps.
 */
export function whereAt(y: number, view: number, page: Stretch[]): Place {
  for (let i = 0; i < page.length; i++) {
    const { top, height } = page[i], room = Math.max(0, height - view), leave = top + room, most = clamp(room / (view * 0.35)), next = page[i + 1];
    if (y <= leave || !next) return { from: i, to: i, travel: 0, read: room ? clamp((y - top) / room) * most : 0 };
    if (y < next.top) return { from: i, to: i + 1, travel: clamp((y - leave) / (next.top - leave)), read: most };
  }
  return { from: 0, to: 0, travel: 0, read: 0 };
}

/** The scene he should be in: the one the visitor is nearer to, with a little reluctance to turn back at once. */
export function sceneAt(p: Place, last: number) {
  if (p.from === p.to) return p.from;
  const line = last === p.to ? 0.36 : last === p.from ? 0.52 : 0.45;
  return p.travel < line ? p.from : p.to;
}

const point = (a: V3, b: V3, t: number, via?: V3): V3 => via
  ? [0, 1, 2].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * (via[i] * 2 - (a[i] + b[i]) / 2) + t * t * b[i]) as unknown as V3
  : [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function between(a: Shot, b: Shot, t: number, via?: V3): Shot {
  return { eye: point(a.eye, b.eye, t, via), at: point(a.at, b.at, t), fov: mix(a.fov, b.fov, t), sx: mix(a.sx, b.sx, t), sy: mix(a.sy, b.sy, t) };
}

/** The framing for this moment. Between a phone and a wide screen it takes something of both. `said` is how far his captions have opened, from 0 to 1. */
export function shotAt(p: Place, stations: Station[], aspect: number, said = 0): Shot {
  const wide = clamp((aspect - 0.85) / 0.45);
  const still = (i: number, read: number) => {
    const s = stations[i], [a, b] = s.tall, [c, d] = s.wide, tall = between(a, b, read);
    return between(s.under ? between(tall, s.under, said) : tall, between(c, d, read), wide);
  };
  if (p.from === p.to) return still(p.from, p.read);
  return between(still(p.from, p.read), still(p.to, 0), ease(p.travel), stations[p.to].via);
}

export const hourAt = (p: Place, stations: Station[]) => mix(stations[p.from].hour, stations[p.to].hour, ease(p.travel));

/** Vertical field of view, widened on narrow screens so that enough of the room stays in the picture. */
export function fovFor(fov: number, aspect: number, least = 27) {
  const across = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) * 180) / Math.PI;
  return across >= least ? fov : Math.min(66, (2 * Math.atan(Math.tan((least * Math.PI) / 360) / aspect) * 180) / Math.PI);
}
