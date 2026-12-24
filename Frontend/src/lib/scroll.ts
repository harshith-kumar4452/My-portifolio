/** One way to scroll to something, whether or not smooth scrolling is running. */
type Scroller = (el: Element) => void;
let smooth: Scroller | null = null;

export const setScroller = (fn: Scroller | null) => { smooth = fn; };

/** Waits until the page has stopped moving, so that heavy work never makes scrolling stutter. */
export const whenStill = (quiet = 140) => new Promise<void>((done) => {
  const finish = () => { removeEventListener("scroll", wait); done(); };
  let timer = setTimeout(finish, quiet);
  const wait = () => { clearTimeout(timer); timer = setTimeout(finish, quiet); };
  addEventListener("scroll", wait, { passive: true });
});

export function scrollToElement(el: Element) {
  if (smooth) smooth(el);
  else el.scrollIntoView({ block: "start" });
}
