"use client";

import { EyeOff, Hand, Pause, Play, Volleyball, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { INTRO_DONE } from "@/components/Intro";
import type { Director, Side } from "@/lib/mini/director";
import type { Mood } from "@/lib/mini/brain";
import { findSpot, readGrounds, readObstacles } from "@/lib/mini/places";

const PREFS = "hk-mini";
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

export function MiniHarshith() {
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
  const path = usePathname();
  const firstPath = useRef(path);
  const hidden = prefs?.hidden ?? true;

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
      const figure = await Figure.load(canvas.current!, `/character/mini-harshith${kind === "lite" ? "-lite" : ""}.glb.gz`, ratio);
      if (stopped) return figure.dispose();
      const d = new Director(layer.current!, figure, {
        onMood: setMood,
        onBubble: (text, side) => setBubble(text ? { text, side } : null),
        onShown: setShown,
      }, ratio);
      d.brain.paused = readPrefs().paused;
      director.current = d;
      setReady(true);
      let greeted = false;
      try { greeted = !!sessionStorage.getItem("hk-met"); sessionStorage.setItem("hk-met", "1"); } catch {}
      void d.enter(greeted ? null : "Hi! I’m Mini Harshith, his portfolio guide.");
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
  }, [hidden]);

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

  // Escape closes the menu wherever focus is.
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);

  // Press to say hello, drag to move him.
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
      else { void d.greet("Hello!"); setOpen(true); }
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
  };

  if (!prefs) return null;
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
          {still && <img className="mini-still" src="/character/mini-harshith.webp" alt="" style={still} />}
        </div>
      )}
      <div className="dock">
        {open && (
          <div className="dock-menu" id="mini-menu" role="group" aria-label="Mini Harshith controls">
            {ready && !hidden && (
              <>
                <button type="button" onClick={() => void director.current?.greet("Hello!")}><Hand size={18} aria-hidden /> Say hello</button>
                <button type="button" onClick={() => void director.current?.pastime("juggle")}><Volleyball size={18} aria-hidden /> Play football</button>
                <button type="button" aria-pressed={prefs.paused} onClick={() => change({ paused: !prefs.paused })}>
                  {prefs.paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />} {prefs.paused ? "Let him move" : "Keep him still"}
                </button>
              </>
            )}
            <button type="button" onClick={() => change({ hidden: !hidden })}>
              <EyeOff size={18} aria-hidden /> {hidden ? "Bring him back" : "Hide him"}
            </button>
          </div>
        )}
        <button type="button" className="dock-face" aria-expanded={open} aria-controls="mini-menu" aria-label={open ? "Close Mini Harshith controls" : "Mini Harshith controls"} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden /> : <Image src="/character/mini-harshith-face.webp" alt="" width={112} height={112} />}
        </button>
      </div>
    </>
  );
}
