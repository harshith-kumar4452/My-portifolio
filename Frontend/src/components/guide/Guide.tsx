"use client";

import {
  ArrowUp, ArrowUpRight, AudioLines, CornerDownRight, Mic, MicOff, Pause, PhoneOff, Play, SkipBack, SkipForward, SlidersHorizontal, Square, Volume2, VolumeX, X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { Content } from "@/lib/content/schema";
import { count, countOnce } from "@/lib/count";
import { connect } from "@/lib/guide/live";
import { Session, type Ear, type Line, type Parts, type Status } from "@/lib/guide/session";
import { canListen, canSpeak, listen, say } from "@/lib/guide/speech";
import { inFront, perform } from "@/lib/guide/stage";
import type { Director } from "@/lib/mini/director";
import { writeDown } from "@/lib/paper";
import { over } from "@/lib/scroll";
import { setFloor } from "@/workspace/bus";

type Props = {
  /** A picture of him, for the corner of the window. */
  face: string;
  director: RefObject<Director | null>;
  /** He has arrived on the page. */
  ready: boolean;
  open: boolean;
  /** Something to ask as soon as the window opens. */
  first: { text: string } | null;
  /** Why he cannot move, if he cannot. */
  absent(): "hidden" | "still" | "off" | undefined;
  /** Buttons for Mini Harshith himself: keep still, hide and so on. */
  controls: ReactNode;
  onClose(): void;
};

const PREFS = "hk-voice";
type Prefs = { sound?: boolean; allowed?: Ear[] };
const readPrefs = (): Prefs => {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? "{}");
    return { sound: typeof p.sound === "boolean" ? p.sound : undefined, allowed: (["browser", "live"] as const).filter((ear) => Array.isArray(p.allowed) && p.allowed.includes(ear)) };
  } catch {
    return {};
  }
};
const savePrefs = (p: Prefs) => {
  try { localStorage.setItem(PREFS, JSON.stringify({ ...readPrefs(), ...p })); } catch {}
};
const SAYS: Record<Status, string> = { ready: "Harshith’s AI guide", listening: "Listening", thinking: "Thinking", speaking: "Speaking" };
const NOTE: Record<Ear, string> = {
  browser: "Your browser turns your speech into text. Some, such as Chrome and Edge, send the sound to their maker to do it. This site does not record or keep it.",
  live: "Your voice goes to OpenAI, which works out what you said and answers. This site does not record or keep it. A call ends by itself after four minutes.",
};

/** Puts a question the rules are unsure of to the language model, on this site's server. Null if it has no good answer. */
const consult: Parts["consult"] = async (question, history, page, signal) => {
  const r = await fetch("/api/guide", {
    method: "POST", headers: { "content-type": "application/json" }, signal,
    body: JSON.stringify({ question, history: history.map((t) => ({ you: t.you.slice(0, 400), him: t.him.slice(0, 1200) })), page }),
  });
  return r.ok ? r.json() : null;
};

/** The guide's window. The conversation itself is in lib/guide/session.ts; this draws it. */
export default function Guide({ face, director, ready, open, first, absent, controls, onClose }: Props) {
  const router = useRouter();
  const panel = useRef<HTMLElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  const [resume, setResume] = useState<string | null>(null);

  // What he knows is fetched the first time he is asked something: the same published content the pages are made from.
  useEffect(() => {
    let live = true, made: Session | undefined;
    fetch("/api/guide").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(({ content, service }: { content: Content; service: { text: boolean; voice: boolean } }) => {
      if (!live) return;
      const mouth = () => director.current?.mouth;
      const reach = { go: (path: string) => (over() ? router.replace(path, { scroll: false }) : router.push(path, { scroll: !path.startsWith("/projects/") })), him: () => director.current, panel: () => panel.current, resume: () => { countOnce("resume"); setResume(content.profile.resume); } };
      made = new Session({
        content, service, can: { listen: canListen(), speak: canSpeak() },
        body: {
          hold: (mood) => director.current?.hold(mood) ?? (() => {}),
          act: (calls, signal) => perform(calls, content, reach, signal),
          front: () => ({ ...inFront(panel.current), absent: absent() }),
          scroll: (way) => (over() ?? window).scrollBy({ top: way * innerHeight * 0.7, behavior: "smooth" }),
        },
        say: (text, loud, signal) => say(text, loud, mouth, signal),
        listen,
        consult,
        connect: (on, signal) => connect(on, mouth, signal),
        close: onClose,
        write: writeDown,
        count,
      }, readPrefs());
      setSession(made);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; made?.leave(); };
  }, [director, router, absent, onClose]);

  // Room for him to stand on, focus in, and focus back out.
  useEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const him = director.current;
    const tell = () => { him?.cover(el); setFloor(innerHeight - el.offsetTop); };
    const size = new ResizeObserver(tell);
    size.observe(el);
    return () => { size.disconnect(); him?.cover(null); setFloor(0); };
  }, [open, ready, director]);

  useEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    // On a touch screen the keyboard would hide the page, so it waits until the field is tapped.
    const typing = matchMedia("(hover: hover) and (pointer: fine)").matches;
    (typing ? (el.querySelector("input") ?? el) : el).focus({ preventScroll: true });
  }, [open, session]);

  // Stays above the on-screen keyboard.
  useEffect(() => {
    const seen = visualViewport, el = panel.current;
    if (!open || !seen || !el) return;
    const fit = () => el.style.setProperty("--keys", `${Math.max(0, innerHeight - seen.height - seen.offsetTop).toFixed(0)}px`);
    seen.addEventListener("resize", fit);
    seen.addEventListener("scroll", fit);
    return () => { seen.removeEventListener("resize", fit); seen.removeEventListener("scroll", fit); el.style.removeProperty("--keys"); };
  }, [open]);

  useEffect(() => {
    if (!session) return;
    if (open) session.back();
    else session.leave();
  }, [open, session]);

  useEffect(() => { if (session && first) void session.ask(first.text); }, [session, first]);

  useEffect(() => {
    if (!open) return;
    const moving = new Set(["PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End", " "]);
    // Whoever scrolls during a tour wants to look around, so it waits for them.
    const look = (e: Event) => {
      const tour = session?.state.tour;
      if (!tour || tour.paused || panel.current?.contains(e.target as Node)) return;
      if (!(e instanceof KeyboardEvent) || moving.has(e.key)) session.hush();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) onClose(); else look(e); };
    addEventListener("wheel", look, { passive: true });
    addEventListener("touchmove", look, { passive: true });
    addEventListener("keydown", key);
    return () => { removeEventListener("wheel", look); removeEventListener("touchmove", look); removeEventListener("keydown", key); };
  }, [open, session, onClose]);

  return (
    <>
      <aside className="guide" id="guide" ref={panel} hidden={!open} tabIndex={-1} aria-label="Mini Harshith, AI guide to this portfolio" data-lenis-prevent>
        {session ? <Talk face={face} session={session} controls={controls} director={director} onClose={onClose} /> : (
          <>
            <Head face={face} status={failed ? "ready" : "thinking"}><button type="button" aria-label="Close the guide" title="Close" onClick={onClose}><X aria-hidden /></button></Head>
            <p className="guide-wait" role="status">{failed ? "I cannot reach my notes right now. The menu and the contact form still work." : "One moment."}</p>
          </>
        )}
      </aside>
      {resume && <Resume href={resume} onClose={() => setResume(null)} />}
    </>
  );
}

function Head({ face, status, title, children }: { face: string; status: Status; title?: string; children: ReactNode }) {
  return (
    <header className="guide-head">
      <div className="guide-who">
        <span className="guide-face" data-status={status}><Image src={face} alt="" width={112} height={112} /></span>
        <p><strong>Mini Harshith</strong><small>{title ?? SAYS[status]}</small></p>
      </div>
      <div className="guide-tools">{children}</div>
    </header>
  );
}

function Talk({ face, session, controls, director, onClose }: { face: string; session: Session; controls: ReactNode; director: Props["director"]; onClose(): void }) {
  const s = useSyncExternalStore(session.subscribe, session.snapshot);
  const [text, setText] = useState("");
  const [more, setMore] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const listening = s.status === "listening";
  const typing = text.trim() !== "";

  // The newest answer is always in view from its first word, under its question if there is room for both.
  const last = s.lines[s.lines.length - 1];
  useEffect(() => {
    const box = log.current, line = box?.lastElementChild as HTMLElement | null;
    if (!box || !line) return;
    const asked = line.previousElementSibling as HTMLElement | null, margin = 14;
    const both = asked && line.offsetTop + line.offsetHeight - asked.offsetTop + margin <= box.clientHeight;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ top: (both ? asked : line).offsetTop - margin, behavior: smooth ? "smooth" : "instant" });
  }, [last, s.next]);

  // Escape closes the controls before it closes the window.
  useEffect(() => {
    if (!more) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setMore(false); menu.current?.focus(); } };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [more]);

  // He listens while you type.
  useEffect(() => typing ? director.current?.hold("listening") : undefined, [typing, director]);

  const send = (q: string) => { setText(""); setMore(false); void session.ask(q); };
  const sound = () => { session.speakUp(!s.sound); savePrefs({ sound: !s.sound }); };

  return (
    <>
      <Head face={face} status={s.status} title={s.tour ? `Tour, stop ${s.tour.at + 1} of ${s.tour.total}` : s.live ? (s.muted ? "On a call, muted" : s.status === "ready" ? "On a call" : `On a call, ${SAYS[s.status].toLowerCase()}`) : undefined}>
        {canSpeak() && !s.live && (
          <button type="button" aria-pressed={s.sound} aria-label="Speak answers aloud" title={s.sound ? "Voice is on" : "Voice is off"} onClick={sound}>
            {s.sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
          </button>
        )}
        {s.live && <button type="button" aria-pressed={s.muted} aria-label="Mute the microphone" title={s.muted ? "The microphone is off" : "The microphone is on"} onClick={() => session.mute()}><MicOff aria-hidden /></button>}
        {(controls || canListen()) && <button type="button" ref={menu} aria-expanded={more} aria-controls="guide-more" aria-label="Mini Harshith controls" title="Controls" onClick={() => setMore(!more)}><SlidersHorizontal aria-hidden /></button>}
        <button type="button" aria-label="Close the guide" title="Close" onClick={onClose}><X aria-hidden /></button>
      </Head>

      <div className="guide-more" id="guide-more" role="group" aria-label="Mini Harshith controls" hidden={!more}>
        {controls}
        {canListen() && (
          <button type="button" aria-pressed={s.handsFree} onClick={() => session.setHandsFree(!s.handsFree)}>
            <AudioLines size={18} aria-hidden /> {s.handsFree ? "Stop listening after answers" : "Keep listening after answers"}
          </button>
        )}
      </div>

      <div className="guide-log" ref={log} role="log" aria-label="Conversation" tabIndex={0} data-tour={!!s.tour || undefined}>
        {s.lines.map((l) => <Said key={l.id} line={l} again={() => void session.again(l)} />)}
      </div>

      {s.trouble && <p className="guide-trouble" role="alert">{s.trouble}</p>}

      {s.consent && (
        <div className="guide-consent">
          <p>{NOTE[s.consent]}</p>
          <button type="button" className="btn solid" autoFocus onClick={() => savePrefs({ allowed: session.allow() })}>Use the microphone</button>
          <button type="button" className="btn" onClick={() => session.decline()}>Not now</button>
        </div>
      )}

      {s.tour && (
        <div className="guide-tour" role="group" aria-label="Tour">
          <div aria-hidden style={{ "--seconds": `${s.tour.seconds}s` } as CSSProperties} data-paused={s.tour.paused || undefined}>
            {Array.from({ length: s.tour.total }, (_, i) => <i key={i} data-at={i < s.tour!.at ? "done" : i === s.tour!.at ? "now" : undefined} />)}
          </div>
          <button type="button" aria-label="Previous stop" disabled={s.tour.at === 0} onClick={() => void session.step(-1)}><SkipBack aria-hidden /></button>
          <button type="button" aria-label={s.tour.paused ? "Continue the tour" : "Pause the tour"} onClick={() => (s.tour!.paused ? void session.go(s.tour!.at) : session.hush())}>
            {s.tour.paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
          <button type="button" aria-label="Next stop" onClick={() => void session.step(1)}><SkipForward aria-hidden /></button>
          <button type="button" className="end" onClick={() => session.endTour()}>End tour</button>
        </div>
      )}

      {s.next.length > 0 && !s.consent && !listening && (
        <ul className="guide-next" aria-label="You could ask" data-lenis-prevent>
          {s.next.map((q) => <li key={q}><button type="button" onClick={() => send(q)}>{session.short(q)}</button></li>)}
        </ul>
      )}

      <form className="guide-ask" onSubmit={(e) => { e.preventDefault(); if (typing) send(text); }}>
        <input
          type="text" aria-label="Ask Mini Harshith" placeholder={listening ? "Listening" : "Ask about his work"} maxLength={400} enterKeyHint="send" autoComplete="off"
          value={listening ? s.heard : text} readOnly={listening}
          onChange={(e) => { setText(e.target.value); if (s.tour && !s.tour.paused) session.hush(); }}
        />
        {s.mic && (
          <button type="button" className="guide-mic" aria-pressed={listening || s.live} aria-label={s.live ? "End the call" : listening ? "Finish speaking" : "Speak your question"} onClick={() => void session.mic()}>
            {s.live ? <PhoneOff aria-hidden /> : listening ? <Square aria-hidden /> : <Mic aria-hidden />}
          </button>
        )}
        <button type="submit" aria-label="Send" disabled={!typing}><ArrowUp aria-hidden /></button>
      </form>
    </>
  );
}

function Said({ line, again }: { line: Line; again(): void }) {
  if (line.mine) return <p className="line mine"><span className="sr-only">You: </span>{line.text}</p>;
  return (
    <div className="line">
      <p><span className="sr-only">Mini Harshith: </span>{line.text}</p>
      {(line.doing || line.did.length > 0 || line.links.length > 0) && (
        <div className="line-foot">
          {line.did.map((d) => <button key={d} type="button" title="Show me again" onClick={again}><CornerDownRight size={16} aria-hidden />{d}</button>)}
          {line.links.map((l) => /^\/[\w/-]*$/.test(l.href) ? <Link key={l.href} href={l.href}>{l.label}</Link> : (
            <a key={l.href} href={l.href} {...(/^https?:/.test(l.href) && { target: "_blank", rel: "noreferrer" })}>{l.label}<ArrowUpRight size={16} aria-hidden /></a>
          ))}
        </div>
      )}
    </div>
  );
}

function Resume({ href, onClose }: { href: string; onClose(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog className="resume" ref={box} aria-label="Résumé" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} data-lenis-prevent>
      <header>
        <strong>Résumé</strong>
        <a className="btn" href={href} target="_blank" rel="noreferrer">Open in a tab</a>
        <a className="btn" href={href} download>Download</a>
        <button type="button" aria-label="Close the résumé" onClick={() => box.current?.close()}><X aria-hidden /></button>
      </header>
      {navigator.pdfViewerEnabled ? <iframe src={href} title="Harshith’s résumé" /> : <p>This browser cannot show a PDF inside a page. Open it in a tab or download it.</p>}
    </dialog>
  );
}
