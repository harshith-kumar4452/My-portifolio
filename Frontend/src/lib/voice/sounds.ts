import type { Mouth } from "@/lib/mini/face";

/**
 * What a mouth does for each kind of sound, by a letter that stands for it. Everything that makes him speak ends up as a
 * row of these letters: recordings, the browser's own voice, and a line that has no sound at all. The script that makes
 * the recordings uses the same letters (see /voice/make.py).
 */
export const MOUTHS: Record<string, Mouth> = {
  _: {}, // silence
  m: { MBP: 1 }, // m b p
  f: { MBP: 0.6, EE: 0.3 }, // f v, the lip under the teeth
  a: { AA: 1.05, Jaw: 0.5 }, // father
  e: { AA: 0.6, EE: 0.45, Jaw: 0.25 }, // bed, cat
  i: { EE: 0.9 }, // see
  // Round lips cover the teeth, which some of MBP does.
  o: { OH: 0.8, AA: 0.25, Jaw: 0.5, MBP: 0.35 }, // more
  u: { OU: 0.75, Jaw: 0.25, MBP: 0.35 }, // blue, w
  x: { AA: 0.4, EE: 0.12, Jaw: 0.1 }, // about
  r: { OU: 0.4, AA: 0.2 }, // red, bird
  l: { AA: 0.34, EE: 0.3 }, // let, the
  t: { EE: 0.45, AA: 0.05 }, // t d n s z, the teeth nearly closed
  c: { OU: 0.5, EE: 0.18 }, // sh ch j
  k: { AA: 0.32, EE: 0.14 }, // k g ng h
};
export const VOWELS = "aeioux";

/** English spelling is no guide to its sounds, but close enough to move a mouth by. Longer pieces come first. */
const SPELLING: [RegExp, string][] = [
  [/^igh/, "aii"], [/^tion/, "cxxt"], [/^eigh/, "eiii"], [/^ough/, "ooou"],
  [/^th/, "ll"], [/^[sc]h/, "cc"], [/^ph/, "ff"], [/^wh/, "uu"], [/^ck/, "kk"], [/^ng/, "kk"], [/^qu/, "ku"], [/^kn/, "tt"], [/^wr/, "rr"], [/^gh/, "kk"],
  [/^e[ea]/, "ii"], [/^ie/, "ii"], [/^oo/, "uu"], [/^o[uw]/, "au"], [/^oa/, "ou"], [/^a[iy]/, "ei"], [/^o[iy]/, "oi"], [/^a[uw]/, "oo"], [/^e[uw]/, "uu"],
  [/^a[rl]/, "ar"], [/^or/, "or"], [/^[eiu]r/, "rr"],
  [/^[mbp]/, "m"], [/^[fv]/, "f"], [/^w/, "u"], [/^r/, "r"], [/^l/, "l"], [/^[tdnszx]/, "t"], [/^j/, "c"], [/^[ckgqh]/, "k"],
  [/^a/, "a"], [/^e/, "e"], [/^[iy]/, "i"], [/^o/, "o"], [/^u/, "x"],
];

/** One mouth for every character of a text, so that a place in the text is also a place in the mouth's movements. */
export function shapesOf(text: string) {
  let out = "";
  for (const [part] of text.toLowerCase().matchAll(/[a-z]+|[^a-z]/g)) {
    if (!/[a-z]/.test(part)) { out += /[\p{L}\p{N}]/u.test(part) ? "e" : "_"; continue; }
    let i = 0;
    while (i < part.length) {
      const rest = part.slice(i);
      // An e at the end of a longer word is silent: the mouth stays as it was.
      if (rest === "e" && /[aeiouy]/.test(part.slice(0, i))) { out += out.at(-1); break; }
      const [, shapes] = SPELLING.find(([r]) => r.test(rest))!;
      out += shapes;
      i += shapes.length;
    }
  }
  return out;
}
