import type { Event } from "@/lib/count";
import type { Count } from "@/lib/studio/actions";

/** The sums behind the Visits page. */
export const DAY = 864e5;
export const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Days are those of Hyderabad, as in the database, wherever this is opened. */
export const today = () => iso(Date.now() + 5.5 * 36e5);
const say = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" });
const short = say({ day: "numeric", month: "short" }), full = say({ weekday: "long", day: "numeric", month: "long" }), monthly = say({ month: "long", year: "numeric" }), brief = say({ month: "short" });

export const RANGES = { week: "7 days", month: "30 days", quarter: "13 weeks", year: "12 months" };
export type Range = keyof typeof RANGES;
export type Span = { from: string; to: string; name: string; tick: string };

/** What each column of the chart stands for: a day, a week or a month. */
export function spans(range: Range, end: string): Span[] {
  const last = Date.parse(end);
  if (range === "year") {
    const d = new Date(last), y = d.getUTCFullYear(), m = d.getUTCMonth();
    return Array.from({ length: 12 }, (_, i) => {
      const from = Date.UTC(y, m - 11 + i, 1);
      return { from: iso(from), to: iso(Date.UTC(y, m - 10 + i, 0)), name: monthly.format(from), tick: brief.format(from) };
    });
  }
  const n = { week: 7, month: 30, quarter: 13 }[range], days = range === "quarter" ? 7 : 1;
  return Array.from({ length: n }, (_, i) => {
    const to = last - (n - 1 - i) * days * DAY, from = to - (days - 1) * DAY;
    return { from: iso(from), to: iso(to), name: days > 1 ? `${short.format(from)} to ${short.format(to)}` : full.format(to), tick: short.format(from) };
  });
}

/** Round numbers for the scale, from nothing to just above the highest. */
export function scale(most: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(most, 1))), step = Math.max(1, [0.5, 1, 2, 5].map((k) => k * size).find((s) => most / s <= 5) ?? size * 5);
  return Array.from({ length: Math.max(1, Math.ceil(most / step)) + 1 }, (_, i) => i * step);
}

export const total = (list: Count[], event: Event, from: string, to: string) => list.reduce((n, c) => (c.event === event && c.day >= from && c.day <= to ? n + c.times : n), 0);

/** How often each subject of one kind of event came up, most often first. */
export function ranked(all: Count[], event: Event, name: (subject: string) => string, most = 8): [string, number][] {
  const sums = new Map<string, number>();
  for (const c of all) if (c.event === event) sums.set(name(c.subject), (sums.get(name(c.subject)) ?? 0) + c.times);
  return [...sums].sort((a, b) => b[1] - a[1]).slice(0, most);
}
