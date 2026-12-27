"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { getStage } from "@/workspace/bus";
import { scrollToElement, scrollToPlace, timesAsked } from "@/lib/scroll";

/** How many case studies are open. For a moment there are two, when one follows the other. */
let open = 0;
/** What had the focus on the page beneath, to give it back. */
let before: HTMLElement | null = null;
/** Which page lies beneath and how far it was scrolled. The browser remembers that too, but only from before the first one opened. */
let page: { is: Element | null | undefined; at: number } = { is: null, at: 0 };
const remember = () => { page = { is: document.querySelector("main")?.firstElementChild, at: scrollY }; };
/** Keeps the page beneath where it was left. After a step back the browser moves it, a moment after everything else has happened. */
function settle(frames = 20, since = timesAsked()) {
  if (open || timesAsked() !== since || page.is !== document.querySelector("main")?.firstElementChild) return;
  if (Math.abs(scrollY - page.at) > 1) scrollToPlace(page.at, true);
  else if (frames) requestAnimationFrame(() => settle(frames - 1, since));
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const beneath = () => document.querySelectorAll<HTMLElement>("main, .nav, .footer, .skip");

function cover() {
  if (open++) return;
  remember();
  before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.documentElement.dataset.covered = "";
  beneath().forEach((el) => { el.inert = true; });
}

function uncover() {
  open--;
  // The next one may be on its way in the same breath.
  queueMicrotask(() => {
    if (open) return;
    delete document.documentElement.dataset.covered;
    beneath().forEach((el) => { el.inert = false; });
    const stage = getStage();
    if (stage) { stage.covered = false; stage.approach(null); }
    settle();
    if (!document.activeElement || document.activeElement === document.body) before?.focus({ preventScroll: true });
  });
}

/** Leaves a copy behind that fades away, because the real one is gone at once when the visitor goes back. */
function fade(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement, top = el.scrollTop;
  copy.classList.add("gone");
  copy.removeAttribute("data-scroller");
  copy.inert = true;
  document.body.append(copy);
  copy.scrollTop = top;
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-out", fill: "forwards" }).finished.finally(() => copy.remove());
}

/**
 * A case study that opens over the page it was chosen on. That page stays as it is and is there again when this closes.
 * In the room the camera first goes up to the project's screen, until it lies exactly where the picture of the case
 * study is, and then the case study appears around it.
 */
export function Over(study: { id: string; name: string; children: ReactNode }) {
  // On the way to an address that does not exist, Next would leave it open over the page that says so.
  return usePathname() === `/projects/${study.id}` ? <Study {...study} /> : null;
}

function Study({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), router = useRouter();
  const [from] = useState<"room" | "next" | "page">(() => {
    if (open) return "next";
    if (typeof document === "undefined") return "page"; // it is also drawn ahead of time, on the server
    const stage = getStage(), card = document.querySelector(".show-rail > [data-now]");
    return stage && !calm() && stage.scene === "work" && card?.id === `project-${id}` ? "room" : "page";
  });

  useLayoutEffect(() => {
    const el = box.current!, stage = getStage();
    cover();
    // Whoever asked the guide for it goes on talking to him.
    if (!document.activeElement?.closest(".guide")) el.focus({ preventScroll: true });
    let timer = 0;
    if (stage && from === "room") {
      const r = (el.querySelector(".case-shot img") ?? el.querySelector(".case-label"))!.getBoundingClientRect();
      stage.approach(r);
      timer = window.setTimeout(() => { stage.covered = true; el.dataset.there = ""; }, 1500);
    } else if (stage) timer = window.setTimeout(() => { stage.covered = true; }, 500);
    // Going on to another project takes the row of screens along, so that the way back leads to the last one read.
    const screen = from === "next" && stage?.scene === "work" && document.getElementById(`project-${id}`);
    if (screen) { scrollToElement(screen, false, undefined, true); remember(); }
    return () => { clearTimeout(timer); if (!calm()) fade(el); uncover(); };
  }, [from, id]);

  // Together with the page itself, so that no key is lost between seeing it and being able to leave it.
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open], .guide:not([hidden])")) router.back(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [router]);

  return (
    <div className="over" ref={box} role="dialog" aria-label={`${name} case study`} tabIndex={-1} data-from={from} data-scroller data-lenis-prevent>
      {children}
    </div>
  );
}
