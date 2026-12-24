/** One way to scroll to something, whether or not smooth scrolling is running. */
type Scroller = (el: Element) => void;
let smooth: Scroller | null = null;

export const setScroller = (fn: Scroller | null) => { smooth = fn; };

export function scrollToElement(el: Element) {
  if (smooth) smooth(el);
  else el.scrollIntoView({ block: "start" });
}
