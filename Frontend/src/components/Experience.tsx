"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { scrollToElement, setScroller } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger);

/** The one scroll system: Lenis moves the page, and everything that follows the page reads it in the same tick. */
export function Experience() {
  const path = usePathname();
  const bar = useRef<HTMLDivElement>(null), lay = useRef(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Native menu links and guide navigation should both reach the exact
    // destination on a fixed timeline, even when the browser drops frames.
    // Mouse velocity tilts the glass. Touch and keyboard retain steady targets.
    let current: HTMLElement | null = null, last = 0;
    function release() {
      if (!current) return;
      for (const prop of ["translate","--rx","--ry"]) current.style.removeProperty(prop);
      current = null;
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = (e.target as HTMLElement).closest<HTMLElement>("button[data-skill],.btn.solid");
      if (target !== current) release();
      if (!target) return;
      current = target;
      const r = target.getBoundingClientRect(), dt = Math.max(8,e.timeStamp-last);
      last = e.timeStamp;
      const clamp = (n:number) => Math.max(-1, Math.min(n,1));
      const x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5;
      if (target.matches(".btn")) target.style.translate = x*12+"px "+y*8+"px";
      else {
        target.style.setProperty("--rx", -22*clamp(y+e.movementY/dt)+"deg");
        target.style.setProperty("--ry", 26*clamp(x+e.movementX/dt)+"deg");
      }
    };
    addEventListener("pointermove",move,{passive:true});
    document.addEventListener("pointerleave",release);
    const travel = { duration: 0.85, easing: (t: number) => 1 - (1 - t) ** 4 };
    const lenis = new Lenis({ anchors: {
      ...travel,
      onComplete: (scroll) => {
        // Recheck once after a jump. A wrapping skill label or late font can move
        // the destination by a few pixels while the camera is travelling.
        const target = document.getElementById(location.hash.slice(1));
        if (!target?.matches("[data-scene]") || document.querySelector("[data-scroller]")) return;
        const delta = target.getBoundingClientRect().top;
        if (Math.abs(delta) > 1 && Math.abs(delta) < 32) scroll.scrollTo(scrollY + delta, { immediate: true });
      },
    } });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick, false, true); // before the room is drawn
    gsap.ticker.lagSmoothing(0);
    // Lenis measures the way to an element from where it believes the page is, which is one moment late if the browser has just moved it.
    setScroller((to, offset, instant) => lenis.scrollTo(to as HTMLElement | number, {
      offset: typeof to === "number" ? offset : offset + scrollY - lenis.animatedScroll,
      immediate: instant, ...travel,
    }));
    const line = gsap.fromTo(bar.current, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
    return () => {
      removeEventListener("pointermove",move);
      document.removeEventListener("pointerleave",release);
      release();
      line.scrollTrigger?.kill();
      line.kill();
      setScroller(null);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  // Letters arriving late change where things are, so a link to a place on the page is aimed again. A case study that
  // opens over the page has an address of its own, but the page beneath stays where it is, also when it closes.
  useEffect(() => {
    const covered = "covered" in document.documentElement.dataset, same = covered || lay.current;
    lay.current = covered;
    if (same) return;
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      ScrollTrigger.refresh();
      const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target) scrollToElement(target, false, undefined, true);
    });
    return () => { live = false; };
  }, [path]);

  return <div className="progress" ref={bar} aria-hidden />;
}
