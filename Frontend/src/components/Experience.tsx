"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { setScroller } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger);

/** The one scroll system: Lenis moves the page, ScrollTrigger reads it, everything below hangs off that. */
export function Experience() {
  const path = usePathname();
  const cursor = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // Smooth scrolling and the pointer live for the whole visit.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setScroller((el, offset) => lenis.scrollTo(el as HTMLElement, { offset }));

    const ring = cursor.current;
    const cleanups: (() => void)[] = [];
    if (ring && matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const x = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3" });
      const y = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3" });
      let button: HTMLElement | null = null;
      const release = () => {
        if (button) gsap.to(button, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.45)", clearProps: "transform" });
        button = null;
      };
      const move = (e: PointerEvent) => {
        x(e.clientX);
        y(e.clientY);
        const target = e.target instanceof Element ? e.target : null;
        ring.dataset.on = target?.closest(".shot") ? "view" : target?.closest("a, button") ? "link" : "idle";
        // Buttons lean a few pixels towards the pointer.
        const next = target?.closest<HTMLElement>(".btn") ?? null;
        if (next !== button) release();
        button = next;
        if (!button) return;
        const box = button.getBoundingClientRect();
        gsap.to(button, { x: (e.clientX - box.left - box.width / 2) * 0.16, y: (e.clientY - box.top - box.height / 2) * 0.22, duration: 0.3 });
      };
      const hide = () => { ring.dataset.on = "off"; release(); };
      addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", hide);
      cleanups.push(() => {
        removeEventListener("pointermove", move);
        document.documentElement.removeEventListener("pointerleave", hide);
      });
    }
    return () => {
      cleanups.forEach((f) => f());
      setScroller(null);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  // Scroll scenes are rebuilt for each page.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(bar.current, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

      const undo: (() => void)[] = [];
      gsap.utils.toArray<HTMLElement>("main section h2").forEach((h) => {
        const original = h.innerHTML;
        splitWords(h);
        undo.push(() => { h.innerHTML = original; });
        gsap.from(h.querySelectorAll(".word > span"), {
          yPercent: 110, duration: 0.9, ease: "power4.out", stagger: 0.06,
          scrollTrigger: { trigger: h, start: "top 88%", toggleActions: "play none none reverse" },
        });
      });
      gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
        const by = Number(el.dataset.drift);
        gsap.fromTo(el, { y: by }, { y: -by, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
      });
      return () => undo.forEach((f) => f());
    });

    // Maarg's pipeline is told one step at a time while the section is held. Desktop only.
    mm.add("(prefers-reduced-motion: no-preference) and (min-width: 901px) and (min-height: 620px)", () => {
      const story = document.querySelector<HTMLElement>(".maarg-story");
      if (!story) return;
      const steps = Number(story.dataset.steps);
      story.dataset.step = "0";
      ScrollTrigger.create({
        trigger: story, start: "top top", end: `+=${steps * 34}%`, pin: true, anticipatePin: 1,
        onUpdate: (self) => { story.dataset.step = String(Math.min(steps - 1, Math.floor(self.progress * steps))); },
      });
      return () => { delete story.dataset.step; };
    });
    // The held section adds height, so a link from another page must be aimed again once it exists.
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      ScrollTrigger.refresh();
      const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: "instant" });
    });
    return () => {
      live = false;
      mm.revert();
    };
  }, [path]);

  return (
    <>
      <div className="progress" ref={bar} aria-hidden />
      <div className="cursor" ref={cursor} data-on="off" aria-hidden><i /></div>
    </>
  );
}

/** Wraps each word in a clipping span. Nested elements such as <em> keep their styling. */
function splitWords(node: Element) {
  [...node.childNodes].forEach((child) => {
    if (child instanceof Element) return splitWords(child);
    const parts = (child.textContent ?? "").split(/(\s+)/).map((t) => {
      if (!t.trim()) return document.createTextNode(t);
      const word = document.createElement("span");
      word.className = "word";
      word.appendChild(document.createElement("span")).textContent = t;
      return word;
    });
    child.replaceWith(...parts);
  });
}
