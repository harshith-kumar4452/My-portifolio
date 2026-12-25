"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Lifts its children in when they reach the screen. */
export function Reveal({ children, className = "", delay = 0, id }: { children: ReactNode; className?: string; delay?: number; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return; // also show anything already scrolled past
      el.classList.add("in");
      io.disconnect();
    }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} id={id} className={`reveal ${className}`} style={{ "--delay": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

/** Drifts its child slightly against the scroll. */
export function Parallax({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const progress = (box.top + box.height / 2 - innerHeight / 2) / innerHeight;
      el.style.setProperty("--shift", `${(Math.max(-1, Math.min(1, progress)) * -28).toFixed(1)}px`);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={ref} className={`parallax ${className}`}>{children}</div>;
}
