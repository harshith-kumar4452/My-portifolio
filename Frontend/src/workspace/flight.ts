import { MathUtils } from "three";
import { SHUT } from "./paper";

/**
 * The way of a sheet from the page into the jar, on one line of time. At 0 it lies on the page, open. At HOVER it is folded
 * and floats over the mouth of the jar, where it waits for as long as it has to. At END it lies on the heap. Everything can
 * run backwards, so a paper can also come out of the jar and open on the page.
 */
export const HOVER = 1.9;
export const FALL = 0.95;
export const END = HOVER + FALL;

const { clamp } = MathUtils;
const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from), 0, 1);
const soft = (t: number) => t * t * (3 - 2 * t);
/** Slow to leave, quick on the way, gentle to arrive. */
const glide = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** The two folds, and how much the air bends the sheet. */
export const folds = (t: number) => ({
  over: SHUT.over * soft(part(t, 0.12, 0.64)),
  across: SHUT.across * soft(part(t, 0.52, 1)),
  bend: -Math.sin(part(t, 0, 1.15) * Math.PI) * 0.45,
});

/** How far it is from the page to the mouth of the jar, from 0 to 1, and how much it still has the colours of the page. */
export const away = (t: number) => glide(part(t, 0.42, HOVER));
export const page = (t: number) => 1 - soft(part(t, 0.25, 0.95));
/** It leans back while it folds, and turns over once on its way. */
export const lean = (t: number) => -0.24 * Math.sin(part(t, 0, 1.05) * Math.PI);
export const spin = (t: number) => Math.PI * 2 * soft(part(t, 0.85, HOVER));

/**
 * The fall: how much of the height is left, from 1 to 0, how far it slips to the side, and how it tips. Paper does not drop.
 * It hesitates, slides one way, then the other, and comes to rest without a bounce.
 */
export function fall(t: number) {
  const s = part(t, HOVER, END), swing = Math.sin(s * Math.PI * 2.6) * Math.sin(s * Math.PI);
  return { height: 1 - s ** 1.7 * (1 + 0.7 * (1 - s)), slip: swing * 0.022 * soft(s), tip: swing * 0.55, rest: soft(part(s, 0.62, 1)) };
}
