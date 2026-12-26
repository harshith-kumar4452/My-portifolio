/** How the project screens hang around the one in the middle. In metres, so that the room and the flat page agree. */
export const SCREEN = { width: 2, height: 1.25, gap: 2.3 };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export type Slot = { along: number; up: number; back: number; turn: number; size: number; light: number; words: number };

/** `d` is how many screens away from the middle one it is; negative ones have been seen already. */
export function slot(d: number, i: number): Slot {
  const a = Math.abs(d), s = Math.sign(d), near = clamp(a);
  return {
    along: s * (SCREEN.gap * a - 0.1 * a * a),
    // Neighbours hang a little higher or lower in turn, and fall in line when it is theirs.
    up: (i % 2 ? 0.09 : -0.09) * smooth(near),
    back: 0.42 * smooth(near) + 0.3 * Math.max(0, a - 1),
    turn: -s * Math.min(0.95, 0.52 * a),
    size: 1 - 0.12 * smooth(near),
    light: clamp(1 - 0.66 * smooth(near) - 0.5 * Math.max(0, a - 1.25)),
    words: clamp(1 - a * 2.4),
  };
}

/** Which screen is in the middle after so much of the way, with a rest at each one. */
export function centre(progress: number, n: number) {
  const t = clamp(progress) * (n - 1), i = Math.min(n - 2, Math.floor(t));
  return n < 2 ? 0 : i + smooth(clamp((t - i - 0.22) / 0.56));
}

/** How far along the way a screen is in the middle. */
export const progressOf = (i: number, n: number) => (n < 2 ? 0 : i / (n - 1));

/** How far the visitor is through the held part of the gallery, and how far past it. */
export function through(show: Element) {
  const box = show.getBoundingClientRect();
  return { p: clamp(-box.top / Math.max(1, box.height - innerHeight)), past: clamp((innerHeight - box.bottom) / (innerHeight * 0.7)) };
}
