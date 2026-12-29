"use client";

import { useRef, useState, type FormEvent } from "react";
import { answer, PLACES, type Tool } from "@/lib/demos/intent";

const TOOLS: Record<Tool, string> = {
  greeting: "Say hello", tour: "Start the tour", plan: "Plan a trip", book: "Open bookings", "state-facts": "Look up the state", "find-places": "Search the guide",
};
const TRY = ["forts in the desert", "plan 5 days in Kerala from Karnataka", "best time to visit Ladakh", "where can I see tigers", "pizza in New York"];

export default function Intent() {
  const [asked, setAsked] = useState(TRY[0]);
  const field = useRef<HTMLInputElement>(null);
  const { tool, hits, reply } = answer(asked);
  const top = hits[0]?.score || 1;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Include text entered while the rest of the case study was hydrating.
    const value = field.current?.value.trim();
    if (value) setAsked(value);
  };

  return (
    <section className="demo light" id="demo">
      <div className="demo-words">
        <h2>Ask, and see where the answer comes from</h2>
        <p>Wanderly&rsquo;s guide never answers from memory. This is the version that runs when the language model is away: rules pick a tool, keyword ranking searches {PLACES} places from the real guide, and the reply uses only what was found.</p>
        <form onSubmit={submit} className="demo-ask">
          <label htmlFor="ask-jimmy">Ask about a trip in India</label>
          <input id="ask-jimmy" ref={field} defaultValue={TRY[0]} maxLength={120} />
          <button className="btn solid">Ask</button>
        </form>
        <ul className="demo-try">
          {TRY.map((t) => <li key={t}><button type="button" aria-pressed={t === asked} onClick={() => { if (field.current) field.current.value = t; setAsked(t); }}>{t}</button></li>)}
        </ul>
      </div>
      <ol className="demo-trace" aria-live="polite">
        <li><h3>Tool chosen</h3><p>{TOOLS[tool]}</p></li>
        <li>
          <h3>Found in the guide</h3>
          {hits.length === 0 && <p>{tool === "find-places" ? "Nothing that fits." : "Nothing needed."}</p>}
          <ul>
            {hits.map((h) => (
              <li key={h.place}>
                <strong>{h.place}</strong>, {h.state}
                <span>{h.note}</span>
                {h.score > 0 && <i style={{ width: `${((h.score / top) * 100).toFixed(2)}%` }} title={`Match score ${h.score.toFixed(1)}`} />}
              </li>
            ))}
          </ul>
        </li>
        <li><h3>Reply</h3><p>{reply}</p></li>
      </ol>
    </section>
  );
}
