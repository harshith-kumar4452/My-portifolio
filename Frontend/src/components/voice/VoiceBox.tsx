"use client";

import { Captions, CaptionsOff, LoaderCircle, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Narrator } from "@/lib/voice/narrator";
import { handOver, lineFor, useVoice } from "@/lib/voice/store";
import { captionsOf, type Timing } from "@/lib/voice/take";
import { onShown, withStage } from "@/workspace/bus";
import { sceneAt, whereAt, type Stretch } from "@/workspace/journey";
import "./voice.css";

type Side = "left" | "right";

/** Which scene or case study the visitor is in. The page itself says so, whether or not there is a 3D room behind it. */
function usePlace(n: Narrator): { id: string; side: Side } {
  const path = usePathname(), study = /^\/projects\/([\w-]+)$/.exec(path)?.[1];
  const [scene, setScene] = useState<{ id: string; side: Side }>({ id: "", side: "left" });
  useEffect(() => {
    const parts = study ? [] : [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    if (!parts.length) { n.arrive(study ? lineFor(`project-${study}`) : null); return; }
    let page: Stretch[] = [], last = -1;
    const look = () => {
      const now = sceneAt(whereAt(scrollY, innerHeight, page), last);
      if (now !== last) {
        last = now;
        const { scene: id = "", side } = parts[now].dataset;
        setScene({ id, side: side === "left" ? "right" : "left" }); // he stands where the words are not
        n.arrive(lineFor(id));
      }
      n.stir();
    };
    const size = new ResizeObserver(() => {
      page = parts.map((el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, height: r.height }; });
      look();
    });
    size.observe(document.body);
    addEventListener("scroll", look, { passive: true });
    return () => { size.disconnect(); removeEventListener("scroll", look); };
  }, [n, path, study]);
  return study ? { id: `project-${study}`, side: "left" } : path === "/" ? scene : { id: "", side: "left" };
}

/** What he is saying, a sentence or so at a time. Each word lights up as he says it. */
function Words({ n, text, timing }: { n: Narrator; text: string; timing: Timing }) {
  // Two lines at a time, also on a narrow screen.
  const pieces = useMemo(() => captionsOf(text, timing, innerWidth < 600 ? 66 : 84), [text, timing]), [at, setAt] = useState(0), box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let frame = 0, last = -2;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = n.at() + 0.05;
      const said = timing.words.findLastIndex((w) => w / 100 <= now);
      if (said === last) return;
      last = said;
      setAt(Math.max(0, pieces.findLastIndex((p) => p.first <= said)));
      box.current?.querySelectorAll<HTMLElement>("[data-word]").forEach((el) => el.toggleAttribute("data-said", Number(el.dataset.word) <= said));
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [n, pieces, timing]);
  const { text: piece, first } = pieces[Math.min(at, pieces.length - 1)];
  return <p ref={box}>{piece.split(" ").map((w, i) => <span key={first + i} data-word={first + i} data-said={i === 0 || undefined}>{w} </span>)}</p>;
}

/** His voice on the page: captions under him, and everything that can be done about it. */
export function VoiceBox({ narrator: n, note, face }: { narrator: Narrator; note?: string; face: string }) {
  const { on, phase, line, timing, silent, muted, captions, hushed } = useVoice(), { id, side } = usePlace(n);
  const panel = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(""), [room, setRoom] = useState(false), main = useRef<HTMLButtonElement>(null);

  // The one in the room moves his mouth to it. He gets the shapes and nothing else.
  useEffect(() => withStage((stage) => {
    stage.speech = () => n.speech();
    setRoom(stage.alive);
    return () => { stage.speech = null; setRoom(false); };
  }), [n]);

  // On the wall he can say something about the project in the middle, for as long as it is there.
  useEffect(() => onShown((project) => {
    setShown(project);
    const now = n.state.line?.id;
    if (id === "work" && now?.startsWith("project-") && now !== `project-${project}`) n.stop();
  }), [n, id]);

  // He waits while nobody is looking, and stops for a video or for somebody who has begun to write.
  useEffect(() => {
    const look = () => n.hush("away", document.hidden, true);
    const video = (e: Event) => { if (e.target instanceof HTMLMediaElement) n.stop(); };
    const write = () => n.skip();
    document.addEventListener("visibilitychange", look);
    document.addEventListener("play", video, true);
    document.addEventListener("input", write);
    return () => { document.removeEventListener("visibilitychange", look); document.removeEventListener("play", video, true); document.removeEventListener("input", write); };
  }, [n]);

  const quiet = phase === "quiet", offer = id === "work" && quiet ? lineFor(`project-${shown}`) : null;
  const open = !hushed && (!quiet || (on && !!lineFor(id)));
  useEffect(() => {
    if (!open || !handOver.due) return;
    handOver.due = false;
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => withStage((stage) => { stage.captions = open; return () => { stage.captions = false; }; }), [open]);
  // While the contact heading crosses the caption area, use the other edge.
  useEffect(() => {
    const el = panel.current, heading = document.querySelector("#contact h2");
    if (!el || !open || id !== "contact" || !heading) return;
    const place = () => {
      const r = heading.getBoundingClientRect();
      el.toggleAttribute("data-below", innerWidth <= 900 && r.bottom > 0 && r.top < 72 + el.offsetHeight);
    };
    const observer = new ResizeObserver(place);
    observer.observe(el);
    place();
    addEventListener("scroll", place, { passive: true });
    return () => {
      observer.disconnect();
      removeEventListener("scroll", place);
      el.removeAttribute("data-below");
    };
  }, [id, open]);
  const [label, Icon, press] = {
    quiet: line ? (["Say it again", RotateCcw, () => n.replay()] as const) : (["Let him talk", Play, () => n.replay()] as const),
    loading: ["Loading his voice", LoaderCircle, () => n.stop()] as const,
    speaking: ["Pause", Pause, () => n.pause()] as const,
    paused: ["Go on", Play, () => n.resume()] as const,
  }[phase];

  return (
    <section ref={panel} className="voice" aria-label="Mini Harshith’s voice" data-open={open || undefined} data-hushed={hushed || undefined} data-side={side} data-place={id} data-phase={phase}>
      {line && timing && (captions || silent) && <div className="voice-words" data-live={!quiet || undefined}><Words n={n} text={line.text} timing={timing} /></div>}
      <div className="voice-bar">
        {!(room && id && !id.startsWith("project-")) && <Image src={face} alt="" width={112} height={112} />}
        <button type="button" className="main" ref={main} aria-label={label} title={label} onClick={press}><Icon aria-hidden /></button>
        {!quiet && <button type="button" aria-label="Skip this" title="Skip this" onClick={() => n.skip()}><SkipForward aria-hidden /></button>}
        {offer?.name && <button type="button" className="offer" onClick={() => n.say(offer)}>Hear about {offer.name}</button>}
        <button type="button" aria-label="Mute" title={muted ? "Turn the sound on" : "Mute"} aria-pressed={muted} onClick={() => n.mute(!muted)}>{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>
        <button type="button" aria-label="Captions" title={captions ? "Hide the captions" : "Show captions"} aria-pressed={captions} onClick={() => n.caption(!captions)}>{captions ? <Captions aria-hidden /> : <CaptionsOff aria-hidden />}</button>
        {on && <button type="button" aria-label="Stop talking" title="Stop talking" onClick={() => n.guide(false)}><X aria-hidden /></button>}
        {note && <small>{silent && !quiet ? "No sound for this one" : note}</small>}
      </div>
    </section>
  );
}
