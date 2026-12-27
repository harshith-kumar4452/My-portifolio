import type { Mouth } from "@/lib/mini/face";
import { MOUTHS, shapesOf, VOWELS } from "./sounds";

/**
 * When everything in a spoken line happens. It says nothing about who speaks it: the recordings that come with the site
 * bring it along, and for any other recording it is worked out from the sound and the text (see `follow`).
 */
export type Timing = {
  seconds: number;
  /** When each word of the text begins, in hundredths of a second. */
  words: number[];
  /** The shapes of the mouth (see sounds.ts), when each begins, and how strong it is, from 0 to 9. */
  shapes: string;
  at: number[];
  power: string;
  /** When he stresses something. */
  beats: number[];
};
/** A line as the page knows it. Without `src` nobody has recorded it, and he says it without a sound. */
export type Line = { id: string; text: string; src: string | null; /** The recording has a file with its timing next to it. */ timed: boolean; /** The project it is about. */ name?: string };

/** Every wording has its own recordings, so that nobody can hear something else than what the captions say. */
export function keyOf(text: string) {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim())) h = Math.imul(h ^ byte, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

export const wordsOf = (text: string) => text.trim().split(/\s+/);

const indexAt = (times: number[], t: number) => {
  let lo = 0, hi = times.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] <= t) lo = mid + 1; else hi = mid; }
  return lo - 1;
};

/** The mouth's own muscles are a little ahead of the sound, and his face takes a moment to follow. */
const AHEAD = 0.055;
const CLOSED: Required<Mouth> = { AA: 0, EE: 0, OH: 0, OU: 0, MBP: 0, Jaw: 0 };

export type Speech = { mouth: Mouth; /** How much he is stressing something, from 0 to 1. */ beat: number };

/** What his face does at one moment of a line. */
export function speechAt(t: Timing, seconds: number): Speech {
  const now = (seconds + AHEAD) * 100, i = indexAt(t.at, now), shape = t.shapes[i] ?? "_", power = Number(t.power[i] ?? 0) / 9, k = indexAt(t.beats, now);
  const mouth: Mouth = { ...CLOSED };
  // Lips meet completely for an m however quiet it is, but a vowel is as wide as it is loud.
  for (const [name, w] of Object.entries(MOUTHS[shape] ?? {})) mouth[name as keyof Mouth] = w * (VOWELS.includes(shape) && name !== "MBP" ? 0.4 + 0.65 * power : 1);
  const since = k < 0 ? 9 : (now - t.beats[k]) / 100;
  return { mouth, beat: since < 0.09 ? since / 0.09 : Math.max(0, 1 - (since - 0.09) / 0.34) };
}

export type Caption = { text: string; /** Which word of the line it starts with. */ first: number; from: number; to: number };

/** The line in pieces that are short enough to read while he speaks: sentences, and long ones at a pause. */
export function captionsOf(text: string, t: Timing, most = 84): Caption[] {
  const words = wordsOf(text), out: { first: number; last: number }[] = [];
  let first = 0;
  const size = (a: number, b: number) => words.slice(a, b + 1).join(" ").length;
  words.forEach((w, i) => {
    const ends = /[.!?]["”’)]?$/.test(w) && !/^([A-Z]\.)+$/.test(w), rest = size(i + 1, words.length - 1);
    const next = words.slice(i + 1).findIndex((x) => /[.!?,;:]$/.test(x));
    // A comma ends a piece if the next one would not fit, and a word does if there is no comma in reach.
    const full = (/[,;:]$/.test(w) && size(first, i + 1 + Math.max(0, next)) > most) || size(first, i + 1) > most;
    if (i < words.length - 1 && ((ends && (size(first, i) > 22 || rest > most)) || full)) { out.push({ first, last: i }); first = i + 1; }
  });
  out.push({ first, last: words.length - 1 });
  return out.map(({ first: a, last: b }, i) => ({
    text: words.slice(a, b + 1).join(" "),
    first: a,
    from: (t.words[a] ?? 0) / 100,
    to: i + 1 < out.length ? (t.words[out[i + 1].first] ?? 0) / 100 : t.seconds,
  }));
}

// ------------------------------------------------------------ recordings that come without timing

const STEP = 0.01;

/** How loud a recording is in every hundredth of a second, where 1 is loud speech. */
export function loudness(samples: Float32Array, rate: number) {
  const n = Math.round(rate * STEP), out = new Float32Array(Math.floor(samples.length / n));
  for (let i = 0; i < out.length; i++) { let sum = 0; for (let k = i * n; k < (i + 1) * n; k++) sum += samples[k] * samples[k]; out[i] = Math.sqrt(sum / n); }
  const loud = [...out].sort((a, b) => a - b)[Math.floor(out.length * 0.92)] || 1;
  return out.map((v) => Math.min(1, v / loud));
}

/** The stretches in which somebody speaks, with short gaps closed. */
export function stretches(loud: Float32Array, gap = 0.2, least = 0.07): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < loud.length; i++) {
    if (loud[i] < 0.09) continue;
    const last = out.at(-1);
    if (last && i - last[1] <= gap / STEP) last[1] = i + 1; else out.push([i, i + 1]);
  }
  return out.filter(([a, b]) => b - a >= least / STEP);
}

const WEIGHT: Record<string, number> = { a: 1.35, e: 1.15, i: 1.05, o: 1.35, u: 1.15, x: 0.8, m: 0.85, f: 0.9, c: 1, r: 0.8, l: 0.7, t: 0.75, k: 0.75 };
const SPELLED = 2;

/**
 * Finds out when each word is said, from the text and how loud the recording is. The words are spread over the stretches
 * of speech so that pauses fall between words, best where the text has a comma or a full stop. Without a recording the
 * line gets the pace of somebody who is not in a hurry.
 */
export function follow(text: string, loud?: Float32Array): Timing {
  const words = wordsOf(text), rows = words.map((w) => shapesOf(w).replace(/_/g, "")), plain = rows.map((r) => [...r].reduce((sum, s) => sum + (WEIGHT[s] ?? 0.8), 0) || 1);
  // Figures and letters that are spelled out, as in CSI or 2K25, take longer to say than to write.
  const lasts = plain.map((w, i) => w + SPELLED * (words[i].match(/\d|[A-Z](?=[A-Z.\d])|(?<=[A-Z.\d])[A-Z]/g) ?? []).length), before = [0];
  lasts.forEach((w, i) => before.push(before[i] + w));
  const pause = words.map((w) => (/[.!?]$/.test(w) ? 2 : /[,;:]$/.test(w) ? 1 : 0));
  let spans = loud ? stretches(loud) : [];
  if (!spans.length) {
    // One stretch for every piece between two pauses.
    let at = 5, first = 0;
    spans = [];
    pause.forEach((p, i) => { if (!p && i < words.length - 1) return; const long = Math.round((before[i + 1] - before[first]) * 7.4); spans.push([at, at + long]); at += long + (p === 2 ? 42 : 20); first = i + 1; });
  }
  // More stretches than words cannot all hold a word: the shortest gaps are closed first.
  while (spans.length > words.length) { let k = 1; for (let i = 2; i < spans.length; i++) if (spans[i][0] - spans[i - 1][1] < spans[k][0] - spans[k - 1][1]) k = i; spans.splice(k - 1, 2, [spans[k - 1][0], spans[k][1]]); }

  const n = words.length, s = spans.length, total = before[n], speech = spans.reduce((sum, [a, b]) => sum + b - a, 0);
  // cost[j][i]: the best way to say the first i words in the first j stretches.
  const cost = Array.from({ length: s + 1 }, () => new Float64Array(n + 1).fill(Infinity)), from = cost.map(() => new Int32Array(n + 1));
  cost[0][0] = 0;
  for (let j = 1; j <= s; j++) {
    const long = spans[j - 1][1] - spans[j - 1][0];
    for (let i = j; i <= n - (s - j); i++) for (let k = j - 1; k < i; k++) {
      const due = ((before[i] - before[k]) / total) * speech, off = (due - long) / Math.sqrt(long * 14 + 200), at = cost[j - 1][k] + off * off + (i === n || pause[i - 1] ? 0 : 2.2);
      if (at < cost[j][i]) { cost[j][i] = at; from[j][i] = k; }
    }
  }
  const starts: number[] = Array(n), shapes: string[] = [], at: number[] = [], power: number[] = [], beats: number[] = [];
  const cuts = [n];
  for (let j = s, i = n; j > 0; j--) { i = from[j][i]; cuts.unshift(i); }
  const put = (shape: string, when: number, p: number) => { shapes.push(shape); at.push(Math.round(when)); power.push(p); };
  if (spans[0][0] > 0) put("_", 0, 0);
  spans.forEach(([a, b], j) => {
    const first = cuts[j], last = cuts[j + 1], unit = (b - a) / (before[last] - before[first]);
    let t = a;
    for (let i = first; i < last; i++) {
      starts[i] = Math.round(t);
      for (const [run] of rows[i].matchAll(/(.)\1*/g)) {
        const long = [...run].reduce((sum, x) => sum + (WEIGHT[x] ?? 0.8), 0) * unit * (lasts[i] / plain[i]), part = loud?.subarray(Math.floor(t), Math.max(Math.floor(t) + 1, Math.ceil(t + long)));
        const p = part?.length ? part.reduce((m, v) => Math.max(m, v), 0) : 0.6;
        put(run[0], t, p);
        if (VOWELS.includes(run[0]) && rows[i].length > 3 && p > 0.45 && t - (beats.at(-1) ?? -99) > 70) beats.push(Math.round(t));
        t += long;
      }
    }
    put("_", b, 0);
  });
  return { seconds: loud ? loud.length * STEP : (spans.at(-1)![1] + 25) / 100, words: starts, shapes: shapes.join(""), at, power: power.map((p) => Math.round(Math.min(1, p) * 9)).join(""), beats };
}
