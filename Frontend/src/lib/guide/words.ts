import type { Content, Project, Skill } from "@/lib/content/schema";

/** Small letters, no accents, contractions opened up, and no punctuation except inside names such as next.js or c++. */
export const plain = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'")
    .replace(/\bcan't\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/n't\b/g, " not").replace(/\bi'm\b/g, "i am")
    .replace(/\b(what|who|where|how|that|it|he|there|when|which|this)'?s\b(?=\s)/g, (all, w) => (all === "this" ? all : `${w} is`))
    .replace(/'s\b/g, "").replace(/'/g, "")
    .replace(/[^a-z0-9+#.\s]+/g, " ").replace(/\.(?=\s|$)/g, " ").replace(/(\s|^)\.(?=\D)/g, "$1 ").replace(/\s+/g, " ").trim();

const squash = (text: string) => plain(text).replace(/[^a-z0-9+#]/g, "");

export const list = (items: string[], word = "and") =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const count = (n: number) => NUMBERS[n] ?? String(n);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Written shorthand turned into something that reads well aloud. */
export const tidy = (s: string) => s.replace(/\s*[—–]\s*(?=\d)/g, " to ").replace(/ · /g, ", ");
export const howMany = (n: number, thing: string) => `${count(n)} ${thing}${n === 1 ? "" : "s"}`;

/** Letters to change, add, drop or swap to get from one word to the other. Words too different in length are not compared. */
export function distance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, last[j] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

type Name = { key: string; project?: string; skill?: string; tech?: string };
export type Found = { projects: Project[]; skills: Skill[]; /** Technologies a project uses that have no skill of their own. */ techs: string[]; /** The question without the names. */ rest: string };

/** Single letters and everyday words are only names when the words around them say so. */
const ORDINARY: Record<string, RegExp> = {
  c: /\b(in|know|knows|use|uses|used|using|with|learn|write|writes) c\b|\bc (language|programming|code|projects?)\b|^c$/,
  express: /\bexpress( ?js|\.js)\b|\b(in|know|knows|use|uses|used|using|with|is) express\b|^express$/,
  mark: /^(?!.*\bmarks?\b.*\b(exam|score|grade)).*\bmark\b/,
  spirit: /^(?!.*\bteam spirit\b).*\bspirit\b/,
};

/** Finds projects and technologies by name, however they are spelt, spaced or misheard. */
export function finder(c: Content) {
  const names: Name[] = [];
  const add = (texts: string[], what: Omit<Name, "key">) => texts.forEach((t) => names.push({ key: squash(t), ...what }));
  for (const p of c.projects) add([p.name, ...p.aliases], { project: p.id });
  for (const s of c.skills) add([s.name, ...s.aliases], { skill: s.id });
  const known = new Set(names.map((n) => n.key));
  for (const t of new Set(c.projects.flatMap((p) => p.stack))) if (!known.has(squash(t))) add([t], { tech: t });
  const exact = new Map(names.map((n) => [n.key, n]));

  return (question: string): Found => {
    const text = plain(question), words = text.split(" ");
    const taken = words.map(() => false), hits: { at: number; name: Name }[] = [];
    const take = (at: number, n: number, name: Name) => {
      taken.fill(true, at, at + n);
      hits.push({ at, name });
    };
    // Longest first, so "react native" is not read as "react".
    for (let n = Math.min(4, words.length); n > 0; n--) for (let i = 0; i + n <= words.length; i++) {
      if (taken.slice(i, i + n).some(Boolean)) continue;
      const gram = squash(words.slice(i, i + n).join(" ")), name = exact.get(gram);
      if (name && (!Object.hasOwn(ORDINARY, gram) || ORDINARY[gram].test(text))) take(i, n, name);
    }
    // Then near misses. Short names must match exactly: "reach" is not "react".
    for (let n = 2; n > 0; n--) for (let i = 0; i + n <= words.length; i++) {
      if (taken.slice(i, i + n).some(Boolean)) continue;
      const gram = squash(words.slice(i, i + n).join(" "));
      if (gram.length < 5 || Object.hasOwn(ORDINARY, gram)) continue;
      let best: Name | null = null, closest = 3;
      for (const name of names) {
        const allowed = name.key.length >= 8 ? 2 : name.key.length >= (name.project ? 5 : 6) ? 1 : 0;
        if (!allowed || name.key[0] !== gram[0]) continue;
        const d = distance(gram, name.key, allowed);
        if (d <= allowed && d < closest) { best = name; closest = d; }
      }
      if (best) take(i, n, best);
    }
    hits.sort((a, b) => a.at - b.at);
    const ids = (key: "project" | "skill" | "tech") => [...new Set(hits.flatMap((h) => h.name[key] ?? []))];
    return {
      projects: ids("project").map((id) => c.projects.find((p) => p.id === id)!),
      skills: ids("skill").map((id) => c.skills.find((s) => s.id === id)!),
      techs: ids("tech"),
      rest: words.filter((_, i) => !taken[i]).join(" "),
    };
  };
}
