/** Keyword ranking (BM25). Free, instant and easy to check, which suits a few hundred short passages. */
const K1 = 1.4, B = 0.75;

const stem = (w: string) => {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && (w.endsWith("es") || w.endsWith("ed"))) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
};

/** The words that carry meaning: small letters, no accents, endings trimmed so that "solves" finds "solved". */
export const terms = (text: string, skip: Set<string>) =>
  text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^a-z0-9+#]+/g, " ").split(" ")
    .filter((w) => w.length > 1 && !skip.has(w)).map(stem);

/** share is how many of the question's words were found, from 0 to 1. */
export type Hit<T> = { of: T; score: number; share: number };

export function ranker<T>(items: { of: T; text: string }[], skip: Set<string>) {
  const having = new Map<string, number>();
  const docs = items.map(({ of, text }) => {
    const all = terms(text, skip), counts = new Map<string, number>();
    for (const w of all) counts.set(w, (counts.get(w) ?? 0) + 1);
    for (const w of counts.keys()) having.set(w, (having.get(w) ?? 0) + 1);
    return { of, counts, length: all.length };
  });
  const average = docs.reduce((n, d) => n + d.length, 0) / Math.max(1, docs.length);
  return (question: string, keep: (of: T) => boolean = () => true): Hit<T>[] => {
    const asked = [...new Set(terms(question, skip))];
    return docs.filter((d) => keep(d.of)).flatMap((d) => {
      let score = 0, found = 0;
      for (const t of asked) {
        const n = d.counts.get(t);
        if (!n) continue;
        found++;
        const df = having.get(t)!;
        score += (Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) * n * (K1 + 1)) / (n + K1 * (1 - B + (B * d.length) / average));
      }
      return found ? [{ of: d.of, score, share: found / asked.length }] : [];
    }).sort((a, b) => b.score - a.score);
  };
}
