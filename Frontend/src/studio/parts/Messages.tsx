"use client";

import { useEffect, useState } from "react";
import * as actions from "@/lib/studio/actions";
import type { Letter } from "@/lib/studio/actions";
import { insert } from "../paths";
import { count, when } from "../Shell";
import { call, useStudio } from "../store";

const VIEWS = { open: "To answer", done: "Answered", all: "All" };
type View = keyof typeof VIEWS;
/** As many as the database hands over at once. */
const PAGE = 200;
const LONG = 900;

/** Opens the owner's mail app with the visitor's words quoted below. Some mail apps give up on very long addresses. */
export const replyTo = ({ kind, email, body, name }: Pick<Letter, "kind" | "email" | "body" | "name">, me: string) => {
  const quote = (body.length > 600 ? `${body.slice(0, 600)}…` : body).split("\n").map((l) => `> ${l}`).join("\n");
  return `mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(`Your ${kind} to ${me}`)}&body=${encodeURIComponent(`Hello${name ? ` ${name}` : ""},\n\n\n\n${quote}`)}`;
};

function One({ l, fresh, onMark, onRemove }: { l: Letter; fresh: boolean; onMark(state: Letter["state"]): void; onRemove(): void }) {
  const s = useStudio(), [sure, setSure] = useState(false), [whole, setWhole] = useState(false), done = l.state === "answered", facts = s.draft.guide.facts;
  // What one visitor asks, others wonder too: with an answer it becomes a paper in the jar, and the guide knows it.
  const publicly = () => {
    const question = l.body.replace(/\s+/g, " ").trim(), at = facts.findIndex((f) => f.question === question);
    if (at < 0) s.edit((d) => ({ ...d, guide: { ...d.guide, facts: insert(d.guide.facts, d.guide.facts.length, { question, also: [], answer: "" }) } }));
    s.go("guide", `guide.facts.${at < 0 ? facts.length : at}.answer`);
  };
  return (
    <li className="letter" data-new={fresh || undefined} data-done={done || undefined}>
      <header>
        <h3>{l.name || l.email || "Somebody without an address"}{fresh && <span className="sr">, new</span>}</h3>
        <p>{l.kind === "question" ? "A question for the jar" : "From the contact form"}, {when(l.sent_at)}{l.name && l.email && <>, <span className="address">{l.email}</span></>}</p>
      </header>
      <p className="body" data-cut={(l.body.length > LONG && !whole) || undefined}>{l.body}</p>
      {l.body.length > LONG && <button type="button" className="link" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? "Show less" : "Show all of it"}</button>}
      <div className="beside">
        {l.email && <a className="button" href={replyTo(l, s.live.profile.name)}>Reply by email</a>}
        {l.kind === "question" && <button type="button" className="button" onClick={publicly}>Answer it on the site</button>}
        <button type="button" className="button" aria-pressed={done} onClick={() => onMark(done ? "read" : "answered")}>Answered</button>
        {sure ? <p>Delete it for good? <button type="button" className="link danger" onClick={onRemove}>Delete</button> <button type="button" className="link" onClick={() => setSure(false)}>Keep</button></p>
          : <button type="button" className="link danger" onClick={() => setSure(true)}>Delete</button>}
      </div>
    </li>
  );
}

export function Messages() {
  const s = useStudio(), { say, setWaiting } = s;
  const [list, setList] = useState<Letter[] | null>(null), [failed, setFailed] = useState<string | null>(null), [attempt, setAttempt] = useState(0), [more, setMore] = useState(false);
  const [view, setView] = useState<View>("open"), [touched, setTouched] = useState<number[]>([]), [fresh, setFresh] = useState<number[]>([]);

  useEffect(() => {
    let wanted = true;
    void call(actions.letters(null)).then(async (r) => {
      if (!wanted) return;
      if (!r.ok) return setFailed(r.error);
      const unseen = r.letters.filter((l) => l.state === "new").map((l) => l.id);
      setList(r.letters);
      setMore(r.letters.length === PAGE);
      setFresh(unseen);
      if (unseen.length && (await call(actions.seeLetters(unseen[0]))).ok) setWaiting(0);
    });
    return () => { wanted = false; };
  }, [attempt, setWaiting]);

  const older = async () => {
    const r = await call(actions.letters(list!.at(-1)!.id));
    if (!r.ok) return say(r.error, true);
    setList([...list!, ...r.letters]);
    setMore(r.letters.length === PAGE);
  };
  const change = (id: number, state: Letter["state"]) => setList((all) => all!.map((l) => (l.id === id ? { ...l, state } : l)));
  const mark = async (l: Letter, state: Letter["state"]) => {
    change(l.id, state);
    setTouched((all) => [...all, l.id]); // it stays in view until the owner looks at something else, so that it can be taken back
    const r = await call(actions.markLetter(l.id, state));
    if (!r.ok) { change(l.id, l.state); say(r.error, true); }
  };
  const remove = async (l: Letter) => {
    const r = await call(actions.removeLetter(l.id));
    if (!r.ok) return say(r.error, true);
    setList((all) => all!.filter((x) => x.id !== l.id));
    say("Deleted.");
  };

  if (failed) return <p className="empty" role="alert">{failed} <button type="button" className="link" onClick={() => { setFailed(null); setAttempt(attempt + 1); }}>Try again</button></p>;
  if (!list) return <p className="empty" data-coming>One moment.</p>;
  const fits = (v: View) => list.filter((l) => v === "all" || (v === "done") === (l.state === "answered")), open = fits("open").length;
  const shown = list.filter((l) => fits(view).includes(l) || touched.includes(l.id));
  return (
    <div className="letters">
      <div className="lead">
        <p>Questions from the jar and messages from the contact form. Only you can read them.</p>
        {list.length > 0 && (
          <div className="several" role="group" aria-label="Which messages">
            {(Object.keys(VIEWS) as View[]).map((v) => <label key={v}><input type="radio" name="view" checked={v === view} onChange={() => { setView(v); setTouched([]); }} /><span>{VIEWS[v]}{v === "open" && open > 0 && ` ${open}`}</span></label>)}
          </div>
        )}
      </div>
      {shown.length > 0 ? <ul>{shown.map((l) => <One key={l.id} l={l} fresh={fresh.includes(l.id)} onMark={(state) => void mark(l, state)} onRemove={() => void remove(l)} />)}</ul>
        : <p className="empty">{!list.length ? "Nobody has written yet. What visitors drop in the jar or send with the contact form arrives here." : view === "open" ? "Everything is answered." : "Nothing is marked as answered yet."}</p>}
      {more && <button type="button" className="button" onClick={() => void older()}>Older than these {count(list.length, "message")}</button>}
    </div>
  );
}
