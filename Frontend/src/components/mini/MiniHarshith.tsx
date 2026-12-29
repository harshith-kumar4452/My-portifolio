"use client";

import { Eye, EyeOff, Hand, Pause, Play, Volleyball } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAttempts } from "@/lib/attempts";
import { budget } from "@/lib/budget";
import type { Avatar } from "@/lib/content/schema";
import { countOnce } from "@/lib/count";
import { hush } from "@/lib/voice/store";
import type { Director, Side } from "@/lib/mini/director";
import type { Mood } from "@/lib/mini/brain";
import { getStage, withStage } from "@/workspace/bus";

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

type Props = {
  avatar: Avatar;
  /** Whether he comes out when his window is opened, and whether he can be asked things. */
  character: boolean;
  guide: boolean;
};

export function MiniHarshith({ avatar, character, guide }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const director = useRef<Director | null>(null);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [ready, setReady] = useState(false);
  const [attempt, again] = useAttempts();
  const [shown, setShown] = useState(false);
  const [mood, setMood] = useState<Mood>("resting");
  const [bubble, setBubble] = useState<{ text: string; side: Side } | null>(null);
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

  // His model is fetched when his window is opened, and he leaves with it.
  const out = open && !hidden;
  useEffect(() => {
    if (!out || !canvas.current || !layer.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const kind = budget();
    if (!kind) return;
    let stopped = false;
    const load = async () => {
      const [{ Director }, { Figure }, { modelFile }] = await Promise.all([import("@/lib/mini/director"), import("@/lib/mini/figure"), import("@/lib/mini/model")]);
      if (stopped) return;
      const ratio = Math.min(devicePixelRatio, kind === "full" ? 1.75 : 1.5);
      const figure = await Figure.load(canvas.current!, modelFile(kind === "lite"), { ratio, look: avatar });
      if (stopped) return figure.dispose();
      figure.onlost = () => { setReady(false); setShown(false); again(); };
      const d = new Director(layer.current!, figure, {
        onMood: setMood,
        onBubble: (text, side) => setBubble(text ? { text, side } : null),
        onShown: setShown,
      }, ratio, avatar);
      d.brain.paused = readPrefs().paused;
      director.current = d;
      setReady(true);
      // He stands on his window, so he waits until it is there. On it he has better things to say than a greeting.
      let patience = 240;
      const arrive = () => {
        if (stopped) return;
        const panel = guide ? document.getElementById("guide") : null;
        if (guide && !panel?.offsetHeight && patience--) return void requestAnimationFrame(arrive);
        if (panel) d.cover(panel);
        void d.enter(guide ? null : avatar.greeting, getStage()?.door);
      };
      arrive();
    };
    void load().catch(() => { if (!stopped) again(); }); // nothing depends on him, so nobody has to be told
    return () => {
      stopped = true;
      director.current?.dispose();
      director.current = null;
      setReady(false);
      setShown(false);
      setBubble(null);
    };
  }, [out, avatar, guide, attempt, again]);

  // He does not tell his story and answer questions at the same time.
  useEffect(() => { if (!open) return; hush("guide", true); return () => hush("guide", false); }, [open]);

  // There is only one of him: while he is out here, his chair in the room is empty.
  useEffect(() => { if (shown) return withStage((room) => { room.away = true; return () => { room.away = false; }; }); }, [shown]);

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
      {out && (
        <div className="mini" aria-hidden>
          <div className="mini-stage" ref={layer} data-ready={ready || undefined} data-shown={shown} data-mood={mood}>
            <canvas ref={canvas} key={attempt} />
            {shown && <div className="mini-touch" onPointerDown={hold} />}
            {bubble && <p className="mini-bubble" data-side={bubble.side}>{bubble.text}</p>}
          </div>
        </div>
      )}
      {guide ? (
        <div className="dock" hidden={open}>
          <button
            type="button" className="dock-face" disabled={prefs === null} ref={dock} aria-expanded={open} aria-controls={met ? "guide" : undefined}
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
          <button type="button" className="dock-face" disabled={prefs === null} ref={dock} aria-expanded={open} aria-controls="mini-more" aria-label="Mini Harshith controls" onClick={() => setOpen(!open)}>
            <Image src={avatar.face} alt="" width={112} height={112} />
          </button>
        </div>
      )}
      {met && <Guide face={avatar.face} director={director} ready={ready} open={open} first={first} absent={absent} onClose={close} controls={controls} />}
    </>
  );
}
