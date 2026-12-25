import { ranker } from "@/lib/search";
import { GUIDE } from "./guide";

/**
 * How Wanderly's guide answers without a language model: rules choose a tool, BM25 keyword ranking finds the
 * facts, and the reply is built only from what was found. On the live site Gemini does the first and last part.
 */
export type Tool = "greeting" | "tour" | "plan" | "book" | "state-facts" | "find-places";
export type Hit = { place: string; state: string; note: string; score: number };
export type Answer = { tool: Tool; hits: Hit[]; reply: string };

/** Other words people use for each kind of place. */
const KINDS: Record<string, string> = {
  mountain: "mountain peak hill trek hike climb snow ski summit high altitude cold himalaya",
  beach: "beach sea coast island sand surf swim dive snorkel coral shore",
  wildlife: "wildlife animal safari tiger lion elephant rhino leopard bird forest reserve national park",
  spiritual: "spiritual temple shrine church mosque monastery gurdwara pilgrim prayer holy",
  heritage: "heritage history fort palace ruin monument tomb kingdom ancient old unesco",
  nature: "nature waterfall lake river valley cave desert garden scenery view green",
  city: "city town street shop food cafe nightlife walk urban capital",
  culture: "culture craft festival music dance art market village tradition people",
};
const STOP = new Set("a an and are as at be best can do for from go good has have i in is it me my near of on or place places some somewhere suggest tell that the there to visit want what where which with would you".split(" "));

// A match in the name counts three times and in the state twice.
const rank = ranker(GUIDE.flatMap(({ state, places }) => places.map(([place, kind, note]) => (
  { of: { place, state, note }, text: [place, place, place, state, state, KINDS[kind], note].join(" ") }
))), STOP);
export const PLACES = GUIDE.reduce((n, g) => n + g.places.length, 0);

/** Half the words must match, or one stray word would return a confident wrong answer. */
export const search = (question: string, state?: string): Hit[] =>
  rank(question, (d) => !state || d.state === state).filter((h) => h.share >= 0.5).slice(0, 3).map(({ of, score }) => ({ ...of, score }));

export function answer(question: string): Answer {
  const text = question.toLowerCase();
  const found = GUIDE.map((g) => ({ g, at: text.indexOf(g.state.toLowerCase()) })).filter((f) => f.at >= 0).sort((a, b) => a.at - b.at).map((f) => f.g);
  const first = found[0];
  const known = (g: (typeof GUIDE)[number]) => g.places.slice(0, 3).map(([place, , note]) => ({ place, state: g.state, note, score: 0 }));

  if (/\b(tour|show me around|help me use)\b/.test(text)) return { tool: "tour", hits: [], reply: "Sure, let me show you around." };
  if (/\b(plan|itinerary)\b|\d+\s*-?\s*(day|night)|\bweekend\b|\btrip\b/.test(text)) {
    const to = found.find((g) => !text.includes(`from ${g.state.toLowerCase()}`));
    const days = Math.min(10, Math.max(1, Number(text.match(/(\d+)\s*-?\s*(day|night)/)?.[1]) || (text.includes("weekend") ? 2 : 4)));
    if (!to) return { tool: "plan", hits: [], reply: "Happy to plan it. Tell me which state you want to go to." };
    return { tool: "plan", hits: known(to), reply: `Here is a ${days}-day start for ${to.state}. The best time to go is ${to.season}.` };
  }
  if (/\b(book|booking|tickets?|trains?|flights?|bus|buses|hotels?)\b/.test(text)) return { tool: "book", hits: [], reply: "You can look up trains there. Booking itself happens on the official site." };
  if (first && /\b(when|best time|season|weather|month)\b/.test(text)) return { tool: "state-facts", hits: [], reply: `The best time to visit ${first.state} is ${first.season}.` };
  if (/^\s*(hi|hello|hey|namaste|hola|yo)\b[\s!.,]*$/.test(text)) return { tool: "greeting", hits: [], reply: "Hey traveller! Ask me about a place, or a kind of trip." };

  const hits = search(question, first?.state);
  if (hits.length) return { tool: "find-places", hits, reply: first ? `Here is what my guide has for ${first.state}.` : "Here is what my guide has that fits." };
  if (first) return { tool: "find-places", hits: known(first), reply: `These are the best-known places in ${first.state}.` };
  return { tool: "find-places", hits: [], reply: "I could not find that in my guide. Try a state, or a kind of place like beaches or forts." };
}
