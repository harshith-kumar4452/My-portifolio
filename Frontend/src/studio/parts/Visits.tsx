"use client";

import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Event } from "@/lib/count";
import type { Content } from "@/lib/content/schema";
import * as actions from "@/lib/studio/actions";
import { count, Go } from "../Shell";
import { call, useStudio } from "../store";
import { DAY, iso, RANGES, ranked, scale, spans, today, total, type Range, type Span } from "../visits";

function Columns({ list, by, all }: { list: Span[]; by: string; all: actions.Count[] }) {
  const [on, setOn] = useState<number | null>(null), values = list.map((s) => total(all, "visit", s.from, s.to));
  const most = Math.max(...values), marks = scale(most), top = marks.at(-1)!, n = list.length, every = Math.ceil(n / 6), peak = values.indexOf(most);
  const at = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setOn(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)))); };
  const step = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (on ?? n) - 1, ArrowRight: (on ?? -1) + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setOn(Math.min(n - 1, Math.max(0, to)));
  };
  return (
    <figure className="chart">
      <div className="plot" tabIndex={0} role="group" aria-label={`Visits by ${by}. The arrow keys read them one by one.`} onKeyDown={step} onBlur={() => setOn(null)}>
        {marks.map((v) => <p key={v} className="mark" aria-hidden style={{ bottom: `${(v / top) * 100}%` }}>{v.toLocaleString("en-IN")}</p>)}
        <div className="columns" aria-hidden onPointerMove={at} onPointerDown={at} onPointerLeave={() => setOn(null)}>
          {values.map((v, i) => (
            <div key={list[i].from} data-on={i === on || undefined} data-minor={((n - 1 - i) / every) % 2 === 1 || undefined}>
              {i === peak && most > 0 && on === null && <b style={{ bottom: `${(v / top) * 100}%` }}>{v.toLocaleString("en-IN")}</b>}
              {v > 0 && <i style={{ height: `${(v / top) * 100}%` }} />}
              {(n - 1 - i) % every === 0 && <span>{list[i].tick}</span>}
            </div>
          ))}
        </div>
        {on !== null && (
          <p className="tip" role="status" style={{ left: `${((on + 0.5) / n) * 100}%`, bottom: `${(values[on] / top) * 100}%`, translate: `${on / n < 0.2 ? "-1rem" : on / n > 0.8 ? "calc(1rem - 100%)" : "-50%"} -0.6rem` }}>
            <strong>{count(values[on], "visit")}</strong> {list[on].name}
          </p>
        )}
      </div>
      <details>
        <summary className="link">Show as a table</summary>
        <table>
          <thead><tr><th scope="col">{by[0].toUpperCase() + by.slice(1)}</th><th scope="col">Visits</th></tr></thead>
          <tbody>{list.map((s, i) => <tr key={s.from}><th scope="row">{s.name}</th><td>{values[i].toLocaleString("en-IN")}</td></tr>).reverse()}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Names with a bar and their number, the longest first. */
function Bars({ title, list, none }: { title: string; list: [string, number][]; none: string }) {
  const most = Math.max(...list.map(([, n]) => n), 1);
  return (
    <section>
      <h2>{title}</h2>
      {list.some(([, n]) => n) ? (
        <ol className="bars">
          {list.map(([name, n]) => <li key={name}><span>{name}</span><div>{n > 0 && <i style={{ width: `calc((100% - 3.2rem) * ${n / most})` }} />}<b>{n.toLocaleString("en-IN")}</b></div></li>)}
        </ol>
      ) : <p className="help">{none}</p>}
    </section>
  );
}

const naming = (c: Content) => {
  const project = (id: string) => c.projects.find((p) => p.id === id)?.name ?? id;
  return { project, asked: (subject: string) => { const [kind, id] = subject.split("/"); return kind === "project" ? project(id) : kind === "skill" ? (c.skills.find((k) => k.id === id)?.name ?? id) : (c.sections.find((s) => s.id === id)?.label ?? id); } };
};

export function Visits() {
  const s = useStudio(), [range, setRange] = useState<Range>("month"), [got, setGot] = useState<{ range: Range; end: string; all: actions.Count[] } | null>(null), [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let wanted = true;
    const end = today(), start = Date.parse(spans(range, end)[0].from), length = (Date.parse(end) - start) / DAY + 1;
    void call(actions.counts(iso(start - length * DAY))).then((r) => { if (!wanted) return; if (r.ok) { setGot({ range, end, all: r.counts }); setFailed(null); } else setFailed(r.error); });
    return () => { wanted = false; };
  }, [range]);

  if (failed) return <p className="empty">{failed}</p>;
  if (!got) return <p className="empty">Adding up.</p>;

  const list = spans(got.range, got.end), start = list[0].from, length = (Date.parse(got.end) - Date.parse(start)) / DAY + 1, earlier = iso(Date.parse(start) - length * DAY), dayBefore = iso(Date.parse(start) - DAY);
  const now = got.all.filter((c) => c.day >= start), names = naming(s.draft), by = { week: "day", month: "day", quarter: "week", year: "month" }[got.range];
  const known = total(got.all, "visit", earlier, dayBefore) > 0;
  // Whoever downloads the résumé has usually opened it first, so only the opening is counted at the top.
  const views = got.all.filter((c) => c.event !== "resume" || c.subject === "opened");
  const figures: [string, Event][] = [["Visits", "visit"], ["Case studies opened", "project"], ["Résumé opened", "resume"], ["Guide questions", "question"]];
  const kinds = (event: Event, subjects: Record<string, string>): [string, number][] => Object.entries(subjects).map(([k, name]) => [name, now.reduce((n, c) => (c.event === event && c.subject === k ? n + c.times : n), 0)]);

  return (
    <div className="visits" data-stale={got.range !== range || undefined}>
      {!s.live.site.counting && <p className="aside">Counting is switched off under <Go to="website" at="site.counting">Website</Go>.</p>}
      <div className="lead">
        <div className="several" role="group" aria-label="Period">
          {(Object.keys(RANGES) as Range[]).map((k) => <label key={k}><input type="radio" name="range" checked={k === range} onChange={() => setRange(k)} /><span>{RANGES[k]}</span></label>)}
        </div>
      </div>
      {!got.all.length ? (
        <p className="empty">Nothing has been counted in this time. Counting starts with the first visitor to the published site. Your own visits are left out while you are signed in here.</p>
      ) : (
        <>
          <dl className="totals">
            {figures.map(([name, event]) => {
              const n = total(views, event, start, got.end), more = n - total(views, event, earlier, dayBefore);
              return (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{n.toLocaleString("en-IN")}</dd>
                  {known && <dd className="help">{more === 0 ? "The same" : `${Math.abs(more).toLocaleString("en-IN")} ${more > 0 ? "more" : "fewer"}`}</dd>}
                </div>
              );
            })}
          </dl>
          {known && <p className="help">Compared with the {length} days before.</p>}
          <section><h2>Visits by {by}</h2><Columns list={list} by={by} all={now} /></section>
          <div className="pair">
            <Bars title="Case studies" list={ranked(now, "project", names.project)} none="None opened in this time." />
            <Bars title="What the guide was asked to show" list={ranked(now, "asked", names.asked)} none="Nothing yet in this time." />
            <Bars title="Résumé" list={kinds("resume", { opened: "Opened", downloaded: "Downloaded" })} none="Not opened in this time." />
            <Bars title="Guide" list={[...kinds("guide", { "": "His window was opened" }), ...kinds("question", { "": "Questions" }), ...kinds("call", { "": "Voice calls" })]} none="Not used in this time." />
          </div>
        </>
      )}
      <p className="help">Only totals are kept, without cookies, addresses or what was said. Robots and browsers that ask not to be tracked are left out. Days follow the clock in Hyderabad.</p>
    </div>
  );
}
