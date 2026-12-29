"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { numbers } from "@/lib/numbers";
import { onWriteDown } from "@/lib/paper";
import { fits, QUESTION, reachable } from "@/lib/rules";
import { scrollToElement, whenStill } from "@/lib/scroll";
import { getNarrator, lineFor } from "@/lib/voice/store";
import { getStage, withStage } from "@/workspace/bus";
import type { Jar } from "@/workspace/jar";
import "./ask.css";

type Answered = { question: string; answer: string };
type Props = {
  email: string;
  /** Whether a question can be kept here. If not, it goes by e-mail, and the visitor is told so before. */
  open: boolean;
  /** Whether the site knows how many questions there have been. */
  counted: boolean;
  guide: boolean;
  /** Questions that already have an answer. They lie in the jar from the start, and anyone may pull one out. */
  answered: Answered[];
};
/** What lies on the page: the sheet to write on, nothing because a paper is on its way, the thanks, or an answered question. */
type Lies = "sheet" | "nothing" | "thanks" | "answer";
type Wrong = { at: "question" | "email" | null; text: string };

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const drawn = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

async function post(question: string, email: string, website: string): Promise<string | null> {
  try {
    const r = await fetch("/api/question", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, email, website }), signal: AbortSignal.timeout(15_000) });
    const answer = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return r.ok && answer.ok ? null : (answer.error ?? "The jar could not be reached.");
  } catch {
    return "The jar could not be reached. Are you online?";
  }
}

/** A sheet of paper to write a question on. Sent off, it folds itself and drops into the jar in the room behind the page. */
export function Ask({ email, open, counted, guide, answered }: Props) {
  const [lies, setLies] = useState<Lies>("sheet"), [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Wrong | null>(null);
  const [text, setText] = useState(""), [from, setFrom] = useState(""), [others, setOthers] = useState(0), [mine, setMine] = useState(0), [turn, setTurn] = useState(-1);
  const box = useRef<HTMLDivElement>(null), form = useRef<HTMLFormElement>(null), sheet = useRef<HTMLDivElement>(null), answer = useRef<HTMLElement>(null), thanks = useRef<HTMLDivElement>(null);
  const out = answered.length ? answered[Math.max(0, turn) % answered.length] : null;
  const mail = `mailto:${email}?subject=${encodeURIComponent("A question for you")}&body=${encodeURIComponent(text.trim())}`;

  const all = others + mine, inside = answered.length + all;
  useEffect(() => withStage((s) => s.papers(inside)), [inside]);
  // The guide writes down what he could not answer. Nothing the visitor has begun is lost by it.
  useEffect(() => onWriteDown((q) => {
    setText((t) => (!t.trim() || t.includes(q) || lies === "thanks" ? q : `${t.trimEnd()}\n${q}`).slice(0, QUESTION[1]));
    setLies((now) => (now === "nothing" ? now : "sheet"));
    setWrong(null);
  }), [lies]);
  useEffect(() => { if (counted) void numbers().then((n) => setOthers(n?.questions ?? 0)); }, [counted]);

  /** The room, if a paper can fly in it now. On a phone the jar is above the words, so the page goes there first. */
  const jar = async (): Promise<Jar | null> => {
    const scene = box.current!.closest<HTMLElement>(".scene")!;
    if (!getStage()?.flies) return null;
    if (innerWidth <= 900) { (document.activeElement as HTMLElement | null)?.blur(); scrollToElement(scene); await whenStill(); }
    scene.toggleAttribute("data-clear", true); // the shade behind the words would lie over the paper
    await pause(180);
    const stage = getStage();
    return stage?.flies ? stage.jar : null;
  };
  const shade = () => box.current?.closest(".scene")?.removeAttribute("data-clear");
  /** Shows something on the page at once, and takes the flying paper away behind it. */
  const show = async (what: Lies, room: Jar | null) => { flushSync(() => setLies(what)); await drawn(); room?.finish(); shade(); };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const question = text.trim(), back = from.trim();
    const stop = (at: Wrong["at"], why: string) => { setWrong({ at, text: why }); if (at) form.current?.querySelector<HTMLElement>(`[name=${at}]`)?.focus(); };
    if (!fits(question, QUESTION)) return stop("question", "Write your question on the paper first.");
    if (back && !reachable(back)) return stop("email", "This e-mail address is not complete. Correct it, or leave it empty.");
    setBusy(true); setWrong(null);
    const sent = open ? post(question, back, new FormData(form.current!).get("website") as string) : Promise.resolve(null);
    const room = await jar();
    const up = room?.lift(sheet.current!);
    if (up) await drawn(); // now it lies exactly on top of its likeness
    setLies("nothing");
    await (up ?? pause(500));
    shade();
    const problem = await sent;
    if (problem) {
      await room?.back();
      await show("sheet", room);
      stop(null, problem);
    } else {
      await room?.drop();
      getStage()?.thumbs();
      const voice = getNarrator(), thank = lineFor("thanks");
      if (voice?.state.on && thank) voice.say(thank);
      flushSync(() => { setMine((n) => n + 1); setLies("thanks"); });
      thanks.current?.focus({ preventScroll: true });
      if (!open) location.href = mail;
    }
    setBusy(false);
  };

  const pull = async () => {
    if (busy) return;
    setBusy(true); setWrong(null);
    flushSync(() => { setTurn((n) => n + 1); setLies("nothing"); });
    const room = await jar();
    await room?.pull(answer.current!, turn + 1);
    await show("answer", room);
    answer.current?.focus({ preventScroll: true });
    setBusy(false);
  };
  const put = async () => {
    if (busy) return;
    setBusy(true);
    const room = await jar(), down = room?.put(answer.current!);
    if (down) await drawn();
    setLies("nothing");
    await down;
    shade();
    setLies("sheet");
    setBusy(false);
  };
  const again = () => {
    // Finish the focus handoff in this click. A deferred callback could move
    // focus out of the contact form after the visitor has already moved on.
    flushSync(() => { setText(""); setLies("sheet"); });
    form.current?.querySelector("textarea")?.focus({ preventScroll: true });
  };

  return (
    <div className="ask" data-lies={lies} ref={box}>
      <form ref={form} action="/api/question" method="post" onSubmit={send} noValidate inert={lies !== "sheet"}>
        <div className="sheet" ref={sheet}>
          <label htmlFor="ask-question">Your question</label>
          <div className="lines" data-rows>
            <textarea id="ask-question" name="question" rows={4} required minLength={QUESTION[0]} maxLength={QUESTION[1]} value={text} aria-invalid={wrong?.at === "question" || undefined} aria-describedby="ask-wrong" onChange={(e) => { setText(e.target.value); setWrong(null); }} />
            <p aria-hidden>{text}{"\u200b"}</p>
          </div>
          <label htmlFor="ask-email">E-mail, if you want an answer</label>
          <div className="lines" data-rows>
            <input id="ask-email" name="email" type="email" maxLength={200} autoComplete="email" value={from} aria-invalid={wrong?.at === "email" || undefined} aria-describedby="ask-wrong" onChange={(e) => { setFrom(e.target.value); setWrong(null); }} />
            <p aria-hidden>{from}</p>
          </div>
        </div>
        <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <p className="err" id="ask-wrong" role="alert">{wrong && <>{wrong.text}{wrong.at === null && <> Your question is still on the paper. <a href={mail}>Send it by e-mail</a></>}</>}</p>
        <div className="links">
          <button className="btn solid" aria-disabled={busy}>Drop it in the jar</button>
          {out && <button className="btn" type="button" aria-disabled={busy} onClick={pull}>Pull one out</button>}
        </div>
        <p className="hint">{open ? "Only I can read yours." : "Your mail app opens with it, so you can see what you send."}{out && " The ones in there already have an answer."}{all > 0 && ` ${all === 1 ? "One question" : `${all} questions`} so far.`}</p>
      </form>

      {out && (
        <div className="read" inert={lies !== "answer"}>
          <article className="sheet" ref={answer} tabIndex={-1}>
            <h3>{out.question}</h3>
            <p>{out.answer}</p>
            <p className="by">Answered by Mini Harshith</p>
          </article>
          <div className="links">
            <button className="btn solid" type="button" onClick={put}>Put it back</button>
            {guide && <button className="btn" type="button" data-ask="">Ask him something else</button>}
          </div>
        </div>
      )}

      <div className="thanks" ref={thanks} tabIndex={-1} inert={lies !== "thanks"} role="status">
        {lies === "thanks" && (open
          ? <><p className="lead">It’s in the jar. Thank you!</p><p>{from.trim() ? "I read every one, and I’ll write back to you." : "I read every one."}</p></>
          : <><p className="lead">Your mail app has it now.</p><p>Press send there, and it reaches me.</p></>)}
        {lies === "thanks" && <button className="btn" type="button" onClick={again}>Write another one</button>}
      </div>
    </div>
  );
}
