/** One way to scroll to something, whether or not smooth scrolling is running. */
type Scroller = (el: Element, offset: number) => void;
let smooth: Scroller | null = null;

export const setScroller = (fn: Scroller | null) => { smooth = fn; };

/** Waits until the page has stopped moving. Counted in drawn frames, so a slow moment is not mistaken for a still one. */
export const whenStill = (frames = 9) => new Promise<void>((done) => {
  let y = scrollY, still = 0;
  const look = () => {
    still = Math.abs(scrollY - y) < 0.6 ? still + 1 : 0;
    y = scrollY;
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

/** Brings something to the top, or to the middle of whatever is left between the menu and `bottom`. */
export function scrollToElement(el: Element, middle = false, bottom = innerHeight) {
  const spare = middle ? Math.max(0, (bottom - 68 - el.getBoundingClientRect().height) / 2) : 0;
  if (smooth) return smooth(el, -spare - waiting(el));
  el.scrollIntoView({ block: "start", behavior: "instant" });
  if (spare) scrollBy({ top: -spare, behavior: "instant" });
}
