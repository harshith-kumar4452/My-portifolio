/** One way to scroll to something, whether or not smooth scrolling is running. */
type Scroller = (to: Element | number, offset: number, instant?: boolean) => void;
let smooth: Scroller | null = null;

export const setScroller = (fn: Scroller | null) => { smooth = fn; };

/** What lies over the page and scrolls by itself, if anything does: a case study that was opened in the room. */
export const over = () => [...document.querySelectorAll<HTMLElement>("[data-scroller]")].at(-1) ?? null;
/** What the visitor is reading. */
export const front = () => over() ?? document.querySelector<HTMLElement>("main")!;

/** Waits until the page has stopped moving. Counted in drawn frames, so a slow moment is not mistaken for a still one. */
export const whenStill = (frames = 9) => new Promise<void>((done) => {
  const at = () => scrollY + (over()?.scrollTop ?? 0);
  let y = at(), still = 0;
  const look = () => {
    still = Math.abs(at() - y) < 0.6 ? still + 1 : 0;
    y = at();
    if (still < frames) requestAnimationFrame(look);
    else done();
  };
  requestAnimationFrame(look);
});

/** Blocks wait a little below their place and slide into it when they are first seen. That distance is not part of the way there. */
function waiting(el: Element) {
  const block = el.closest(".reveal");
  return block ? new DOMMatrixReadOnly(getComputedStyle(block).transform).m42 : 0;
}

/** Things that are held on screen while the page scrolls by say for themselves where the page has to be. */
const places = new WeakMap<Element, () => number>();
export function placeAt(el: Element, y: () => number) {
  places.set(el, y);
  return () => { places.delete(el); };
}

/** How often something has asked for the page to be moved. */
let times = 0;
export const timesAsked = () => times;

/** Goes to a place on the page, given in pixels from its top. */
export function scrollToPlace(y: number, instant = false) {
  times++;
  if (smooth) smooth(y, 0, instant);
  else scrollTo({ top: y, behavior: "instant" });
}

/** The part of the page that scrolls by itself, if something is inside one: a case study that lies over the room. */
const inside = (el: Element) => el.closest<HTMLElement>("[data-scroller]");
const calm = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" as const : "smooth" as const);

/** Moves the page only if something is out of sight. `foot` is what covers the lower end of the window. */
export function reveal(el: Element, foot = 0) {
  const r = el.getBoundingClientRect(), top = 76, bottom = innerHeight - foot;
  if (r.top >= top && r.bottom <= bottom) return;
  const by = (r.top + r.bottom) / 2 - (top + bottom) / 2, box = inside(el);
  if (box) box.scrollBy({ top: by, behavior: calm() });
  else scrollToPlace(scrollY + by);
}

/** Brings something to the top, or to the middle of whatever is left between the menu and `bottom`. If it does not fit there, its heading does. */
export function scrollToElement(el: Element, middle = false, bottom = innerHeight, instant = false) {
  const own = places.get(el);
  if (own) return scrollToPlace(own(), instant);
  times++;
  const box = inside(el);
  if (box) {
    if (middle && el.getBoundingClientRect().height > bottom - 68) el = el.querySelector("h1, h2, h3, h4, strong") ?? el;
    const r = el.getBoundingClientRect();
    return box.scrollBy({ top: r.top - 68 - (middle ? Math.max(0, (bottom - 68 - r.height) / 2) : 0) - waiting(el), behavior: instant ? "instant" : calm() });
  }
  if (middle && el.getBoundingClientRect().height > bottom - 68) el = el.querySelector("h1, h2, h3, h4, strong") ?? el;
  const spare = middle ? Math.max(0, (bottom - 68 - el.getBoundingClientRect().height) / 2) : 0;
  if (smooth) return smooth(el, -spare - waiting(el), instant);
  el.scrollIntoView({ block: "start", behavior: "instant" });
  if (spare) scrollBy({ top: -spare, behavior: "instant" });
}
