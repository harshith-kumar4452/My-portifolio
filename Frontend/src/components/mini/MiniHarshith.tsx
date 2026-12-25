"use client";

import { Eye, EyeOff, Hand, Pause, Play, Volleyball } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { INTRO_DONE } from "@/components/Intro";
import type { Avatar } from "@/lib/content/schema";
import { countOnce } from "@/lib/count";
import type { Director, Side } from "@/lib/mini/director";
import type { Mood } from "@/lib/mini/brain";
import { findSpot, readGrounds, readObstacles } from "@/lib/mini/places";

const PREFS = "hk-mini";
const fetchGuide = () => import("@/components/guide/Guide");
const Guide = dynamic(fetchGuide, { ssr: false });
type Prefs = { hidden: boolean; paused: boolean };

function readPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? "{}");
    return { hidden: p.hidden === true, paused: p.paused === true };
  } catch {
    return { hidden: false, paused: false };
  }
}

/** What this device should be given: the full model, the light one, or a picture. */
function budget(): "full" | "lite" | "still" {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData) return "still";
  if (!document.createElement("canvas").getContext("webgl2")) return "still";
  const modest = matchMedia("(pointer: coarse)").matches || innerWidth < 900 || (nav.deviceMemory ?? 8) <= 4 || nav.hardwareConcurrency <= 4;
  return modest ? "lite" : "full";
}

type Props = {
  avatar: Avatar;
  /** Whether he is on the page at all, and whether he can be asked things. */
  character: boolean;
  guide: boolean;
};

export function MiniHarshith({ avatar, character, guide }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const director = useRef<Director | null>(null);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const [mood, setMood] = useState<Mood>("resting");
  const [bubble, setBubble] = useState<{ text: string; side: Side } | null>(null);
  const [still, setStill] = useState<{ left: number; top: number; height: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [met, setMet] = useState(false); // his window has been opened at least once, so its code is here
  const [first, setFirst] = useState<{ text: string } | null>(null);
  const dock = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const firstPath = useRef(path);
  const hidden = !character || (prefs?.hidden ?? true);

  // Preferences live in this browser only.
  useEffect(() => { queueMicrotask(() => setPrefs(readPrefs())); }, []);
  const change = useCallback((next: Partial<Prefs>) => {
    setPrefs((p) => {
      const merged = { hidden: false, paused: false, ...p, ...next };
      try { localStorage.setItem(PREFS, JSON.stringify(merged)); } catch {}
      return merged;
    });
  }, []);

  // The model is fetched after the page is usable, and only if he is wanted.
  useEffect(() => {
    if (hidden || !canvas.current || !layer.current) return;
    const kind = budget();
    if (kind === "still") return;
    let stopped = false;
    let idle = 0;
    const load = async () => {
      const [{ Director }, { Figure }] = await Promise.all([import("@/lib/mini/director"), import("@/lib/mini/figure")]);
      if (stopped) return;
      const ratio = Math.min(devicePixelRatio, kind === "full" ? 1.75 : 1.5);
      const figure = await Figure.load(canvas.current!, `/character/mini-harshith${kind === "lite" ? "-lite" : ""}.glb.gz`, { ratio, look: avatar });
      if (stopped) return figure.dispose();
      const d = new Director(layer.current!, figure, {
        onMood: setMood,
        onBubble: (text, side) => setBubble(text ? { text, side } : null),
        onShown: setShown,
      }, ratio, avatar);
      d.brain.paused = readPrefs().paused;
      director.current = d;
      setReady(true);
      let greeted = false;
      try { greeted = !!sessionStorage.getItem("hk-met"); sessionStorage.setItem("hk-met", "1"); } catch {}
      void d.enter(greeted ? null : avatar.greeting);
    };
    const begin = () => {
      const run = () => void load().catch(() => setReady(false)); // no model, no problem: the page does not depend on him
      if ("requestIdleCallback" in window) idle = requestIdleCallback(run, { timeout: 2500 });
      else idle = Number(setTimeout(run, 500)); // Safari
    };
    if (document.documentElement.classList.contains("no-intro") || !document.querySelector(".intro")) begin();
    else addEventListener(INTRO_DONE, begin, { once: true });
    return () => {
      stopped = true;
      removeEventListener(INTRO_DONE, begin);
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle);
      else clearTimeout(idle);
      director.current?.dispose();
      director.current = null;
      setReady(false);
      setShown(false);
      setBubble(null);
    };
  }, [hidden, avatar]);

  // No motion wanted, or no 3D available: a picture of him instead, standing where it hides nothing.
  useEffect(() => {
    if (hidden || budget() !== "still") return;
    const place = () => {
      const hero = document.querySelector(".hero-foot")?.getBoundingClientRect();
      const height = innerWidth < 700 ? 150 : 250;
      const nav = { left: 0, right: innerWidth, top: 0, bottom: 68 };
      const spot = scrollY > innerHeight * 0.5 ? null : findSpot({
        view: { width: innerWidth, height: innerHeight },
        top: 68,
        boxes: readObstacles([nav]),
        grounds: readGrounds(),
        size: { w: height * 0.56, h: height },
        near: hero && { x: innerWidth * 0.57, y: hero.top },
      });
      setStill(spot && { left: spot.x + scrollX, top: spot.y + scrollY, height });
    };
    let wait = window.setTimeout(place, 600);
    const later = () => { clearTimeout(wait); wait = window.setTimeout(place, 250); };
    addEventListener("resize", later);
    return () => {
      clearTimeout(wait);
      removeEventListener("resize", later);
      setStill(null);
    };
  }, [hidden, path]);

  useEffect(() => {
    if (firstPath.current === path) return;
    firstPath.current = path;
    director.current?.relocate();
  }, [path]);

  useEffect(() => { if (prefs) director.current?.setPaused(prefs.paused); }, [prefs]);

  const absent = useCallback(() => (!character ? "off" : director.current ? undefined : readPrefs().hidden ? "hidden" : "still"), [character]);
  const show = useCallback((question?: string) => {
    if (question) setFirst({ text: question });
    countOnce("guide");
    setMet(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => dock.current?.focus({ preventScroll: true }));
  }, []);

  // Without the guide, his button opens his controls instead. Escape or a click elsewhere closes them.
  useEffect(() => {
    if (guide || !open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !dock.current?.parentElement?.contains(e.target as Node)) close(); };
    addEventListener("keydown", away);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", away); removeEventListener("pointerdown", away); };
  }, [guide, open, close]);

  // A link anywhere on the site can put a question to him. Without JavaScript it is an ordinary link.
  useEffect(() => {
    if (!guide) return;
    const ask = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-ask]") : null;
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation(); // before the link's own handling, and before smooth scrolling sees it
      show(link.dataset.ask);
    };
    addEventListener("click", ask, true);
    return () => removeEventListener("click", ask, true);
  }, [guide, show]);

  // Press to talk to him, drag to move him.
  const hold = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = director.current;
    if (!d) return;
    const box = e.currentTarget;
    const start = { x: e.clientX, y: e.clientY };
    let grip: ReturnType<Director["grab"]> | null = null;
    box.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      if (!grip && Math.hypot(m.clientX - start.x, m.clientY - start.y) > 8) grip = d.grab();
      grip?.move(m.clientX, m.clientY);
    };
    const up = () => {
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
      if (grip) grip.drop();
      else { void d.greet(); if (guide) show(); }
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
  };

  if (!prefs) return null;
  const controls = character && (
    <>
      {ready && !hidden && (
        <>
          <button type="button" onClick={() => void director.current?.greet("Hello!")}><Hand size={18} aria-hidden /> Say hello</button>
          <button type="button" onClick={() => void director.current?.pastime("juggle", true)}><Volleyball size={18} aria-hidden /> Play football</button>
          <button type="button" aria-pressed={prefs.paused} onClick={() => change({ paused: !prefs.paused })}>
            {prefs.paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />} {prefs.paused ? "Let him move" : "Keep him still"}
          </button>
        </>
      )}
      <button type="button" onClick={() => change({ hidden: !hidden })}>
        {hidden ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />} {hidden ? "Bring him back" : "Hide him"}
      </button>
    </>
  );
  return (
    <>
      {!hidden && (
        <div className="mini" aria-hidden>
          <div className="mini-stage" ref={layer} data-shown={shown} data-mood={mood}>
            <canvas ref={canvas} />
            {shown && <div className="mini-touch" onPointerDown={hold} />}
            {bubble && <p className="mini-bubble" data-side={bubble.side}>{bubble.text}</p>}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
          {still && <img className="mini-still" src={avatar.still} alt="" style={still} />}
        </div>
      )}
      {guide ? (
        <div className="dock" hidden={open}>
          <button
            type="button" className="dock-face" ref={dock} aria-expanded={open} aria-controls={met ? "guide" : undefined}
            aria-label="Ask me. Opens Mini Harshith, the AI guide to this portfolio"
            onClick={() => show()} onPointerEnter={() => void fetchGuide()} onFocus={() => void fetchGuide()}
          >
            <Image src={avatar.face} alt="" width={112} height={112} />
            <span>Ask me</span>
          </button>
        </div>
      ) : (
        <div className="dock">
          <div className="guide-more" id="mini-more" role="group" aria-label="Mini Harshith controls" hidden={!open}>{controls}</div>
          <button type="button" className="dock-face" ref={dock} aria-expanded={open} aria-controls="mini-more" aria-label="Mini Harshith controls" onClick={() => setOpen(!open)}>
            <Image src={avatar.face} alt="" width={112} height={112} />
          </button>
        </div>
      )}
      {met && <Guide face={avatar.face} director={director} ready={ready} open={open} first={first} absent={absent} onClose={close} controls={controls} />}
    </>
  );
}
