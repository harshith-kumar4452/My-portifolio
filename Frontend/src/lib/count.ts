/**
 * Counting, without knowing who. The browser says that something happened, the server adds one to that day's number,
 * and that is all that is kept: no visitor, no address, no question. Browsers that ask not to be tracked are not counted.
 */
export const EVENTS = ["visit", "project", "diagram", "resume", "guide", "question", "call", "asked"] as const;
export type Event = (typeof EVENTS)[number];

let on = false;
export function startCounting() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  on = nav.doNotTrack !== "1" && !nav.globalPrivacyControl;
}

export function count(event: Event, subject = "") {
  if (on) navigator.sendBeacon("/api/count", JSON.stringify({ event, subject }));
}

/** Counts something once in this visit, however often it happens. */
export function countOnce(event: Event, subject = "") {
  const key = `hk-count-${event}-${subject}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { return; }
  count(event, subject);
}
