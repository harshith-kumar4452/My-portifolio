"use client";

import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { scrollToElement } from "@/lib/scroll";

type Props = { chapters: { id: string; label: string }[]; name: string; live?: string; code?: string; over: boolean };

/** The way back, the chapters of a case study with the present one marked, and the project itself. */
export function CaseBar({ chapters, name, live, code, over }: Props) {
  const bar = useRef<HTMLElement>(null), router = useRouter(), [now, setNow] = useState("");
  const [back] = useState(() => (over && typeof document !== "undefined" && document.querySelector(".room") ? "Back to the room" : "Back"));

  useEffect(() => {
    const article = bar.current!.closest("article")!, root = article.closest("[data-scroller]");
    const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) setNow(e.target.id); }), { root, rootMargin: "-32% 0px -66% 0px" });
    article.querySelectorAll(":is(section, header)").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, []);

  // The present chapter stays in sight when they do not all fit.
  useEffect(() => {
    const row = bar.current!.querySelector("ol")!, at = row.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    row.scrollTo({ left: at ? at.offsetLeft - (row.clientWidth - at.offsetWidth) / 2 : 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [now]);

  const go = (e: React.MouseEvent, id: string) => {
    const el = bar.current!.closest("article")!.querySelector<HTMLElement>(`#${id}`);
    if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
    scrollToElement(el);
  };
  return (
    <nav className="case-bar" ref={bar} aria-label={`${name} case study`}>
      {over
        ? <button type="button" className="back" onClick={() => router.back()}><ArrowLeft size={18} aria-hidden /><span>{back}</span></button>
        : <Link className="back" href="/projects"><ArrowLeft size={18} aria-hidden /><span>All projects</span></Link>}
      <ol>{chapters.map((x) => <li key={x.id}><a href={`#${x.id}`} aria-current={now === x.id ? "true" : undefined} onClick={(e) => go(e, x.id)}>{x.label}</a></li>)}</ol>
      <p>
        {live && <a href={live} aria-label={`Open ${name} live`}>Live <ArrowUpRight size={16} aria-hidden /></a>}
        {code && <a href={code} aria-label={`${name} code on GitHub`}>Code <ArrowUpRight size={16} aria-hidden /></a>}
      </p>
    </nav>
  );
}
