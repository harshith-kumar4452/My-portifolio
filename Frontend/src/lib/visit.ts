/**
 * Telling one visitor from another without giving them a number. The browser itself remembers when it was last here and
 * what has been counted in this visit. That stays on the device. The server only hears "new", or how many days ago the
 * last visit was, and from the daily sums of that follows how many different visitors a week or a month had.
 */
export type Memory = { day: string; at: number; did: string[] };

/** After so long without a sign of life, coming back is another visit. */
const REST = 30 * 60_000;
/** Reading without touching anything counts for so long. After that, somebody has probably left the room. */
const STILL = 60_000;

/** Days are those of Hyderabad, as in the database, wherever the visitor is. */
export const dayAt = (t: number) => new Date(t + 5.5 * 36e5).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function remembered(text: string | null): Memory | null {
  try {
    const m = JSON.parse(text ?? "") as Memory;
    return /^\d{4}-\d\d-\d\d$/.test(m.day) && Number.isFinite(m.at) && Array.isArray(m.did) ? { day: m.day, at: m.at, did: m.did.filter((d) => typeof d === "string") } : null;
  } catch { return null; }
}

/**
 * Somebody is here. It is a new visit after half an hour of rest, and only the first visit of a day says how long the
 * last one is ago. So a refresh, a second tab or an evening on the site never makes a second visitor.
 */
export function arrive(last: Memory | null, now: number): { memory: Memory; visit: boolean; gap: string | null } {
  if (last && Math.abs(now - last.at) <= REST) return { memory: { ...last, at: now }, visit: false, gap: null };
  const day = dayAt(now), ago = last ? daysBetween(last.day, day) : 0;
  return { memory: { day: last && ago < 0 ? last.day : day, at: now, did: [] }, visit: true, gap: !last ? "new" : ago > 0 ? String(Math.min(ago, 9999)) : null };
}

/** How long somebody has really been reading. */
export class Stay {
  private sum = 0;
  constructor(private last: number) {}
  /** A sign of life: the time since the last one counts, but not a long absence. */
  touch(now: number) { this.sum += Math.min(STILL, Math.max(0, now - this.last)); this.last = now; }
  /** The page was hidden meanwhile. */
  resume(now: number) { this.last = now; }
  /** Whole seconds that have not been told yet. */
  take() { const n = Math.floor(this.sum / 1000); this.sum -= n * 1000; return n; }
}

const KNOWN: [RegExp, string][] = [
  [/(^|\.)(linkedin\.|lnkd\.in$)/, "linkedin"], [/(^|\.)github\./, "github"], [/^mail\.google\.|\.android\.gm$/, "gmail"], [/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)duckduckgo\./, "duckduckgo"],
  [/(^|\.)instagram\./, "instagram"], [/(^|\.)facebook\./, "facebook"], [/(^|\.)(whatsapp\.|wa\.me$)/, "whatsapp"], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"], [/(^|\.)(youtube\.|youtu\.be$)/, "youtube"], [/(^|\.)leetcode\./, "leetcode"],
];
export const SOURCE = /^[a-z0-9][a-z0-9.-]{1,58}$/;

/** Where somebody came from: a name the owner put behind the address (?from=resume), the site with the link, or neither. */
export function sourceOf(referrer: string, search: string, here: string) {
  const asked = new URLSearchParams(search), name = (asked.get("from") ?? asked.get("utm_source") ?? "").toLowerCase();
  if (SOURCE.test(name)) return name;
  if (!URL.canParse(referrer)) return "direct";
  const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  if (!SOURCE.test(host) || host === here.replace(/^www\./, "")) return "direct";
  return KNOWN.find(([like]) => like.test(host))?.[1] ?? host;
}

export const DEVICES = ["phone", "tablet", "computer"] as const;
export function deviceOf(touch: boolean, w: number, h: number): (typeof DEVICES)[number] {
  return !touch ? "computer" : Math.min(w, h) < 600 ? "phone" : "tablet";
}

export const BROWSERS = ["chrome", "safari", "edge", "firefox", "samsung", "opera", "other"] as const;
export function browserOf(agent: string): (typeof BROWSERS)[number] {
  if (/Edg(e|A|iOS)?\//.test(agent)) return "edge";
  if (/OPR\/|Opera|OPiOS/.test(agent)) return "opera";
  if (/SamsungBrowser/.test(agent)) return "samsung";
  if (/Firefox|FxiOS/.test(agent)) return "firefox";
  if (/Chrome|CriOS/.test(agent)) return "chrome";
  return /Safari/.test(agent) ? "safari" : "other";
}
