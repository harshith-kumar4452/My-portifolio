"use client";

import gsap from "gsap";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Project } from "@/lib/content/schema";
import { placeAt, scrollToPlace } from "@/lib/scroll";
import { getFloor, getStage, setShown, withStage } from "./bus";
import { centre, progressOf, SCREEN, slot, through } from "./rail";

export type Exhibit = Pick<Project, "id" | "name" | "summary" | "live" | "code"> & { tint: string; shot?: Project["shots"][number] };

/**
 * The projects as a row of large screens that slides past while the page is held. The same list is an ordinary one for
 * anyone without motion or JavaScript. With the room behind it, the screens hang on its wall (see screens.ts).
 */
export function Gallery({ title, exhibits }: { title: string; exhibits: Exhibit[] }) {
  const show = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const n = exhibits.length;

  /** Where the page has to be for one of them to be in the middle. */
  const place = useCallback((i: number) => {
    const el = show.current!;
    return el.getBoundingClientRect().top + scrollY + progressOf(Math.min(n - 1, Math.max(0, i)), n) * (el.offsetHeight - innerHeight);
  }, [n]);
  const go = useCallback((i: number) => scrollToPlace(place(i)), [place]);

  useEffect(() => {
    const el = show.current;
    if (!el || !document.documentElement.classList.contains("motion")) return;
    const cards = [...el.querySelectorAll<HTMLElement>(".show-rail > li")], stage = el.firstElementChild as HTMLElement;
    let last = -1;
    const tick = () => {
      const box = el.getBoundingClientRect();
      if (box.bottom < -innerHeight || box.top > innerHeight * 2) return;
      const { p, past } = through(el), c = centre(p, n), now = Math.round(c);
      el.style.setProperty("--p", p.toFixed(4));
      if (now !== last) {
        last = now;
        setActive(now);
        setShown(exhibits[now].id);
        getStage()?.paint(exhibits[now].tint);
        el.style.setProperty("--now", exhibits[now].tint);
      }
      if (el.dataset.in3d !== undefined) return;
      el.style.setProperty("--shown", Math.max(0, 1 - past * 1.6).toFixed(3));
      const metre = Math.min(innerWidth * 0.62, (innerHeight - getFloor()) * 0.8) / SCREEN.width;
      cards.forEach((li, i) => {
        const s = slot(i - c, i);
        li.style.setProperty("--w", `${(SCREEN.width * metre).toFixed(1)}px`);
        li.style.setProperty("--h", `${(SCREEN.height * metre).toFixed(1)}px`);
        li.style.setProperty("--words", s.words.toFixed(3));
        li.style.setProperty("--light", s.light.toFixed(3));
        li.style.setProperty("--slot", `translate3d(${(s.along * metre).toFixed(1)}px, ${(-s.up * metre).toFixed(1)}px, ${(-s.back * metre).toFixed(1)}px) rotateY(${s.turn.toFixed(3)}rad)`);
        li.style.visibility = Math.abs(i - c) < 2.4 ? "" : "hidden";
      });
    };
    gsap.ticker.add(tick);
    const places = cards.map((li, i) => placeAt(li, () => place(i)));
    const undo = withStage((s) => s.paint(exhibits[Math.max(0, last)].tint));
    // Focus can arrive on the server-rendered links before hydration. Handle it
    // here too, and let the browser finish its own focus scroll before centring.
    let focusFrame = 0;
    const focus = () => {
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => {
        const target = document.activeElement;
        if (!target?.matches(":focus-visible")) return;
        const i = cards.findIndex((li) => li.contains(target));
        if (i < 0) return;
        scrollToPlace(place(i), true);
        tick();
      });
    };
    stage.addEventListener("focusin", focus);
    if (stage.contains(document.activeElement)) focus();
    // Dragging or swiping sideways moves the row, and it comes to rest at the nearest screen.
    let from: { x: number; y: number; at: number; on: boolean } | null = null;
    const down = (e: PointerEvent) => { if (e.button === 0) from = { x: e.clientX, y: e.clientY, at: scrollY, on: false }; };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy)) return; from.on = true; stage.dataset.held = ""; stage.setPointerCapture(e.pointerId); }
      scrollToPlace(from.at - dx * ((el.offsetHeight - innerHeight) / (n - 1)) / (innerWidth * 0.5), true);
    };
    const up = () => { if (from?.on) { delete stage.dataset.held; go(Math.round(through(el).p * (n - 1))); addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => removeEventListener("click", stop, true), 60); } from = null; };
    const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    const still = (e: Event) => e.preventDefault();
    stage.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); stage.addEventListener("dragstart", still);
    return () => {
      cancelAnimationFrame(focusFrame);
      gsap.ticker.remove(tick); undo(); places.forEach((f) => f());
      stage.removeEventListener("focusin", focus); stage.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); stage.removeEventListener("dragstart", still);
    };
  }, [exhibits, n, go, place]);

  return (
    <div className="show" ref={show} style={{ "--n": n } as CSSProperties}>
      <div className="show-stage">
        <h2>{title}</h2>
        <ol className="show-rail">
          {exhibits.map((p, i) => (
            <li key={p.id} id={`project-${p.id}`} data-tint={p.tint} data-now={i === active || undefined} style={{ "--tint": p.tint } as CSSProperties}>
              <Link className="show-screen" href={`/projects/${p.id}`} scroll={false} tabIndex={-1} aria-hidden draggable={false}>
                {p.shot ? <Image unoptimized={p.shot.src.startsWith("/work/")} src={p.shot.src} alt="" width={1440} height={900} sizes="(max-width: 900px) 90vw, 44vw" draggable={false} /> : <span>{p.name}</span>}
              </Link>
              <div className="show-words">
                <h3><Link href={`/projects/${p.id}`} scroll={false}>{p.name}</Link></h3>
                <p>{p.summary}</p>
                <div className="links">
                  <Link className="btn solid" href={`/projects/${p.id}`} scroll={false} aria-label={`Read the ${p.name} case study`}>Case study</Link>
                  {p.live && <a className="btn" href={p.live} aria-label={`Live site for ${p.name}`}>Live site <ArrowUpRight size={17} aria-hidden /></a>}
                  {p.code && <a className="btn" href={p.code} aria-label={`${p.name} code on GitHub`}>Code <ArrowUpRight size={17} aria-hidden /></a>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="show-foot" role="group" aria-label="Projects">
          <button type="button" aria-label="Previous project" disabled={active === 0} onClick={() => go(active - 1)}><ArrowLeft size={18} aria-hidden /></button>
          <span aria-hidden>{String(active + 1).padStart(2, "0")}</span>
          <i aria-hidden />
          <span aria-hidden>{String(n).padStart(2, "0")}</span>
          <button type="button" aria-label="Next project" disabled={active === n - 1} onClick={() => go(active + 1)}><ArrowRight size={18} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
