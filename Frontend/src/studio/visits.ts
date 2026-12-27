import type { Event } from "@/lib/count";

/** The sums behind the Visits page. */
export const DAY = 864e5;
export const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Days are those of Hyderabad, as in the database, wherever this is opened. */
export const today = () => iso(Date.now() + 5.5 * 36e5);
const say = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" });
const short = say({ day: "numeric", month: "short" }), full = say({ weekday: "long", day: "numeric", month: "long" }), monthly = say({ month: "long", year: "numeric" }), brief = say({ month: "short" }), dated = say({ day: "numeric", month: "long", year: "numeric" });
export const onDay = (day: string) => dated.format(Date.parse(day));

/** How often each thing was counted. "visitor" is how many different people that were, and "new" how many of them had never been here. */
export type Sums = Partial<Record<Event | "new" | "kept" | "browser" | "country", number>>;
export type Counted = {
  all: Sums;
  /** The same for just as many days before. */
  before: Sums;
  /** One for each column of the chart. */
  columns: Sums[];
  /** What exactly was opened, read or used, most often first. */
  subjects: [event: string, subject: string, times: number][];
  /** All visitors there have ever been, and the first day that was counted. */
  ever: number; since: string | null;
};

export const RANGES = { today: "Today", week: "7 days", month: "30 days", quarter: "90 days", year: "12 months", own: "Other dates" };
export type Range = keyof typeof RANGES;

/** The first and the last day of a stretch that ends on a day. */
export function stretch(range: Exclude<Range, "own">, end: string): [from: string, to: string] {
  const last = new Date(end), days = { today: 1, week: 7, month: 30, quarter: 90, year: 0 }[range];
  return [iso(days ? Date.parse(end) - (days - 1) * DAY : Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - 11, 1)), end];
}

export type Span = { from: string; to: string; name: string; tick: string };
/** The columns of the chart: days, weeks or months, so that there are never too many. */
export function spans(from: string, to: string): { by: "day" | "week" | "month"; list: Span[] } {
  const a = Date.parse(from), b = Date.parse(to), days = (b - a) / DAY + 1, list: Span[] = [];
  const between = (x: number, y: number) => (x === y ? full.format(x) : `${short.format(x)} to ${short.format(y)}`);
  if (days <= 45) {
    for (let x = a; x <= b; x += DAY) list.push({ from: iso(x), to: iso(x), name: full.format(x), tick: short.format(x) });
    return { by: "day", list };
  }
  if (days <= 190) {
    // Counted back from the last day. If it does not come out even, the first week is a short one.
    for (let y = b; y >= a; y -= 7 * DAY) { const x = Math.max(a, y - 6 * DAY); list.unshift({ from: iso(x), to: iso(y), name: between(x, y), tick: short.format(x) }); }
    return { by: "week", list };
  }
  for (let x = a; x <= b;) {
    const d = new Date(x), next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1), y = Math.min(b, next - DAY);
    list.push({ from: iso(x), to: iso(y), name: d.getUTCDate() === 1 ? monthly.format(x) : between(x, y), tick: brief.format(x) });
    x = next;
  }
  return { by: "month", list };
}

/** Round numbers for the scale, from nothing to just above the highest. */
export function scale(most: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(most, 1))), step = Math.max(1, [0.5, 1, 2, 5].map((k) => k * size).find((s) => most / s <= 5) ?? size * 5);
  return Array.from({ length: Math.max(1, Math.ceil(most / step)) + 1 }, (_, i) => i * step);
}

/** How often each subject of one kind of event came up, most often first. What does not fit is added up at the end. */
export function ranked({ subjects }: Pick<Counted, "subjects">, event: Event | "browser" | "country", name: (subject: string) => string, most = 8): [string, number][] {
  const sums = new Map<string, number>();
  for (const [e, subject, times] of subjects) if (e === event) sums.set(name(subject), (sums.get(name(subject)) ?? 0) + times);
  const list = [...sums].sort((a, b) => b[1] - a[1]);
  return list.length > most ? [...list.slice(0, most - 1), [`${list.length - most + 1} others`, list.slice(most - 1).reduce((n, [, times]) => n + times, 0)]] : list;
}
export const times = ({ subjects }: Pick<Counted, "subjects">, event: Event, subject: string) => subjects.find(([e, s]) => e === event && s === subject)?.[2] ?? 0;

/** "45 s", "3 min 20 s", "12 min" */
export function lasting(seconds: number) {
  const s = Math.round(seconds), m = Math.floor(s / 60);
  return !m ? `${s} s` : m >= 10 || s % 60 === 0 ? `${Math.round(s / 60)} min` : `${m} min ${s % 60} s`;
}

const SOURCES: Record<string, string> = {
  direct: "Directly, or not known", linkedin: "LinkedIn", github: "GitHub", google: "Google", gmail: "Gmail", bing: "Bing", duckduckgo: "DuckDuckGo", instagram: "Instagram", facebook: "Facebook",
  whatsapp: "WhatsApp", x: "X", youtube: "YouTube", leetcode: "LeetCode", other: "Somewhere else",
};
const DEVICES: Record<string, string> = { phone: "Phones", tablet: "Tablets", computer: "Computers" };
const BROWSERS: Record<string, string> = { chrome: "Chrome", safari: "Safari", edge: "Edge", firefox: "Firefox", samsung: "Samsung Internet", opera: "Opera", other: "Other browsers" };
const countries = new Intl.DisplayNames("en", { type: "region" });
export const NAMES = {
  /** A name without a dot is one that the owner has put behind the address (?from=resume). */
  source: (s: string) => SOURCES[s] ?? (s.includes(".") ? s : `Your link “${s}”`),
  device: (s: string) => DEVICES[s] ?? s, browser: (s: string) => BROWSERS[s] ?? s,
  country: (s: string) => countries.of(s) ?? s,
};
