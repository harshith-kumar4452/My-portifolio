import type { Content } from "./content/schema";
import { arrive, deviceOf, remembered, sourceOf, Stay, type Memory } from "./visit";

/**
 * Counting, without knowing who. The page notes that something happened and tells the server every few seconds, and the
 * server adds it to the sums of that day. That is all that is kept: no visitor, no address, no question. What has been
 * counted in this visit is remembered in the browser itself (see visit.ts). Browsers that ask not to be tracked, or that
 * keep nothing, are not counted.
 */
export const EVENTS = [
  "visit", "visitor", "source", "device", "view", "section", "seen", "project", "diagram", "demo", "code", "link", "resume", "download",
  "voice", "guide", "question", "call", "asked", "seconds",
] as const;
export type Event = (typeof EVENTS)[number];
/** What happened, to what, and how often. */
export type Told = [event: Event, subject: string, times: number];
/** So much fits into one message to the server. */
export const MOST = 40;
/** The longest time that one message may tell of, in seconds. */
export const LONGEST = 3600;

const KEY = "hk-visit", WAIT = 8000, PULSE = 10_000;
let on = false, told: Told[] = [], timer: ReturnType<typeof setTimeout> | undefined, stay = new Stay(0), noticed = 0;

/** Whatever goes wrong in here, the page goes on as if nothing had happened, only uncounted. */
function quietly(f: () => void) { try { f(); } catch { on = false; told = []; } }
const memory = () => remembered(localStorage.getItem(KEY));
const remember = (m: Memory) => localStorage.setItem(KEY, JSON.stringify(m));

function send() {
  clearTimeout(timer);
  timer = undefined;
  if (!on) return;
  const seconds = stay.take();
  if (seconds) told.push(["seconds", "", Math.min(seconds, LONGEST)]);
  while (told.length) navigator.sendBeacon("/api/count", JSON.stringify({ events: told.splice(0, MOST) }));
}

export function count(event: Event, subject = "", times = 1) {
  if (!on) return;
  told.push([event, subject, times]);
  timer ??= setTimeout(() => quietly(send), WAIT);
}

/** Counts something once in this visit, however often it happens. */
export function countOnce(event: Event, subject = "") {
  if (!on) return;
  quietly(() => {
    const m = memory() ?? arrive(null, Date.now()).memory, what = subject ? `${event} ${subject}` : event;
    if (m.did.includes(what)) return;
    remember({ ...m, did: [...m.did, what] });
    count(event, subject);
  });
}

/** Somebody is here, which may be the beginning of a visit. */
function here(source: string) {
  const { memory: m, visit, gap } = arrive(memory(), Date.now());
  remember(m);
  if (!visit) return;
  count("visit");
  if (gap) count("visitor", gap);
  count("source", source);
  count("device", deviceOf(matchMedia("(pointer: coarse)").matches, screen.width, screen.height));
}

const LIFE = ["pointermove", "pointerdown", "keydown", "wheel", "touchmove", "scroll"];

/** Starts counting, and returns how to stop. */
export function startCounting() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl || nav.webdriver) return () => {};
  on = true;
  stay = new Stay(performance.now());
  noticed = Date.now();
  quietly(() => here(sourceOf(document.referrer, location.search, location.hostname)));
  const alive = () => {
    stay.touch(performance.now());
    const now = Date.now();
    if (Math.abs(now - noticed) < PULSE) return;
    noticed = now;
    if (on) quietly(() => here("direct")); // after a long rest this is another visit
  };
  const turned = () => {
    if (document.visibilityState === "hidden") { stay.touch(performance.now()); quietly(send); } else { stay.resume(performance.now()); alive(); }
  };
  const gone = () => quietly(send);
  for (const e of LIFE) addEventListener(e, alive, { passive: true, capture: true });
  document.addEventListener("visibilitychange", turned);
  addEventListener("pagehide", gone);
  return () => {
    for (const e of LIFE) removeEventListener(e, alive, { capture: true });
    document.removeEventListener("visibilitychange", turned);
    removeEventListener("pagehide", gone);
    quietly(send);
    on = false;
  };
}

export type Watched = [url: string, event: Event, subject: string];
export const LINKS = ["github", "linkedin", "leetcode", "email"] as const;

/** The links worth counting. The longest address comes first, because a project's code lies below the owner's own page on GitHub. */
export function watched({ profile: p, projects }: Pick<Content, "profile" | "projects">): Watched[] {
  const list: Watched[] = [[p.resume, "resume", ""], [p.github, "link", "github"], [p.linkedin, "link", "linkedin"], [p.leetcode, "link", "leetcode"], [`mailto:${p.email}`, "link", "email"]];
  for (const { id, live, code } of projects) {
    if (live) list.push([live, "demo", id]);
    if (code) list.push([code, "code", id]);
  }
  return list.map(([url, ...rest]): Watched => [url.replace(/\/$/, ""), ...rest]).sort((a, b) => b[0].length - a[0].length);
}

/** Which of them a link leads to, or to something below it. */
export const hit = (links: Watched[], href: string) => links.find(([url]) => href === url || (href.startsWith(url) && /^[/?#]/.test(href.slice(url.length))));
