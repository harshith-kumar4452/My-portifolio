"use client";

import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Content } from "@/lib/content/schema";
import * as actions from "@/lib/studio/actions";
import { Go } from "../Shell";
import { call, useStudio } from "../store";
import { DAY, iso, lasting, NAMES, onDay, RANGES, ranked, scale, spans, stretch, times, today, type Counted, type Range, type Span, type Sums } from "../visits";

const figure = (n: number) => n.toLocaleString("en-IN");
const MEASURES = { visitor: ["Visitors", "visitor"], visit: ["Visits", "visit"], view: ["Pages viewed", "page"] } as const;
type Measure = keyof typeof MEASURES;

function Columns({ list, by, values, measure }: { list: Span[]; by: string; values: number[]; measure: Measure }) {
  const [on, setOn] = useState<number | null>(null), [name, one] = MEASURES[measure];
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
      <div className="plot" tabIndex={0} role="group" aria-label={`${name} by ${by}. The arrow keys read them one by one.`} onKeyDown={step} onBlur={() => setOn(null)}>
        {marks.map((v) => <p key={v} className="mark" aria-hidden style={{ bottom: `${(v / top) * 100}%` }}>{figure(v)}</p>)}
        <div className="columns" aria-hidden onPointerMove={at} onPointerDown={at} onPointerLeave={() => setOn(null)}>
          {values.map((v, i) => (
            <div key={list[i].from} data-on={i === on || undefined} data-minor={((n - 1 - i) / every) % 2 === 1 || undefined}>
              {i === peak && most > 0 && on === null && <b style={{ bottom: `${(v / top) * 100}%` }}>{figure(v)}</b>}
              {v > 0 && <i style={{ height: `${(v / top) * 100}%` }} />}
              {(n - 1 - i) % every === 0 && <span>{list[i].tick}</span>}
            </div>
          ))}
        </div>
        {on !== null && on < n && (
          <p className="tip" role="status" style={{ left: `${((on + 0.5) / n) * 100}%`, bottom: `${(values[on] / top) * 100}%`, translate: `${on / n < 0.2 ? "-1rem" : on / n > 0.8 ? "calc(1rem - 100%)" : "-50%"} -0.6rem` }}>
            <strong>{figure(values[on])} {values[on] === 1 ? one : `${one}s`}</strong> {list[on].name}
          </p>
        )}
      </div>
      <details>
        <summary className="link">Show as a table</summary>
        <table>
          <thead><tr><th scope="col">{by[0].toUpperCase() + by.slice(1)}</th><th scope="col">{name}</th></tr></thead>
          <tbody>{list.map((s, i) => <tr key={s.from}><th scope="row">{s.name}</th><td>{figure(values[i])}</td></tr>).reverse()}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Names with a bar and their number, the longest first. */
function Bars({ title, list, none, children }: { title: string; list: [string, number][]; none: string; children?: ReactNode }) {
  const most = Math.max(...list.map(([, n]) => n), 1);
  return (
    <section>
      <h2>{title}</h2>
      {list.some(([, n]) => n) ? (
        <ol className="bars">
          {list.map(([name, n]) => <li key={name}><span>{name}</span><div>{n > 0 && <i style={{ width: `calc((100% - 3.2rem) * ${n / most})` }} />}<b>{figure(n)}</b></div></li>)}
        </ol>
      ) : <p className="help">{none}</p>}
      {children}
    </section>
  );
}

const STEPS = [["seen", "Seen"], ["project", "Opened"], ["diagram", "Drawing used"], ["demo", "Live site"], ["code", "Code"]] as const;

/** For each project, how far people went with it. */
function Projects({ sums, c }: { sums: Counted; c: Content }) {
  const ids = [...new Set([...c.projects.filter((p) => p.featured && !p.archived).map((p) => p.id), ...sums.subjects.filter(([e]) => STEPS.some(([k]) => k === e)).map(([, id]) => id)])];
  const rows = ids.map((id) => ({ id, name: c.projects.find((p) => p.id === id)?.name ?? id, n: STEPS.map(([event]) => times(sums, event, id)) })).sort((a, b) => b.n[1] - a.n[1] || b.n[0] - a.n[0]);
  return (
    <section>
      <h2>Projects</h2>
      <p className="help">In how many visits each one was seen, opened and tried.</p>
      <div className="across" tabIndex={0} role="group" aria-label="Projects, as a table">
        <table className="steps">
          <thead><tr><th scope="col">Project</th>{STEPS.map(([event, name]) => <th key={event} scope="col">{name}</th>)}</tr></thead>
          <tbody>{rows.map(({ id, name, n }) => <tr key={id}><th scope="row">{name}</th>{n.map((x, i) => <td key={STEPS[i][0]} data-none={!x || undefined}>{figure(x)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

const naming = (c: Content) => {
  const project = (id: string) => c.projects.find((p) => p.id === id)?.name ?? id, section = (id: string) => (id === "home" ? "Opening screen" : (c.sections.find((s) => s.id === id)?.label ?? id));
  return { section, asked: (subject: string) => { const [kind, id] = subject.split("/"); return kind === "project" ? project(id) : kind === "skill" ? (c.skills.find((k) => k.id === id)?.name ?? id) : section(id); } };
};

/** Everybody who was ever here, and whether the site says so. */
function Ever({ sums }: { sums: Counted }) {
  const { site } = useStudio().live, told = site.visitors === "always" || (site.visitors === "hundred" && sums.ever >= 100);
  return (
    <p className="ever">
      <strong>{figure(sums.ever)}</strong>
      <span>
        {sums.ever === 1 ? "visitor" : "visitors"} since {onDay(sums.since!)}. {told ? "The site shows this number at its foot." : site.visitors === "hundred" ? "The site shows this number once there have been 100." : "The site does not show this number."}
        {" "}<Go to="website" at="site.visitors">Change that</Go>
      </span>
    </p>
  );
}

export function Visits() {
  const s = useStudio(), end = today(), [range, setRange] = useState<Range>("month"), [own, setOwn] = useState(() => stretch("month", end)), [measure, setMeasure] = useState<Measure>("visitor");
  const [got, setGot] = useState<{ from: string; to: string; sums: Counted } | null>(null), [failed, setFailed] = useState<string | null>(null), [attempt, setAttempt] = useState(0);
  const [from, to] = range === "own" ? own : stretch(range, end);

  useEffect(() => {
    let wanted = true;
    void call(actions.numbers(spans(from, to).list.map((x) => ({ a: x.from, b: x.to })))).then((r) => { if (!wanted) return; if (r.ok) { setGot({ from, to, sums: r.numbers }); setFailed(null); } else setFailed(r.error); });
    return () => { wanted = false; };
  }, [from, to, attempt]);

  const again = failed && <p className="empty" role="alert">{failed} <button type="button" className="link" onClick={() => setAttempt(attempt + 1)}>Try again</button></p>;
  if (!got) return again || <p className="empty">Adding up.</p>;

  /** Both ends stay in order, and between the first day that could be counted and today. */
  const pick = (which: 0 | 1, day: string) => {
    if (!day) return;
    const x = [iso(Date.parse(end) - 2000 * DAY), day, end].sort()[1];
    setOwn(which === 0 ? [x, x > to ? x : to] : [x < from ? x : from, x]);
  };
  const { sums } = got, { by, list } = spans(got.from, got.to), names = naming(s.draft), days = (Date.parse(got.to) - Date.parse(got.from)) / DAY + 1;
  const now = (k: keyof Sums) => sums.all[k] ?? 0, then = (k: keyof Sums) => sums.before[k] ?? 0, known = then("visit") > 0;
  const each = (of: typeof now) => (of("visit") ? of("seconds") / of("visit") : 0);
  const more = (n: number, was: number) => (n === was ? "The same" : `${figure(Math.abs(n - was))} ${n > was ? "more" : "fewer"}`);
  const longer = Math.round(each(now)) - Math.round(each(then));
  const figures: [name: string, value: string, change: string, note?: string][] = [
    ["Visitors", figure(now("visitor")), more(now("visitor"), then("visitor")), `${figure(now("new"))} new, ${figure(now("visitor") - now("new"))} returning`],
    ...([["Visits", "visit"], ["Pages viewed", "view"]] as const).map(([name, k]): [string, string, string] => [name, figure(now(k)), more(now(k), then(k))]),
    ["Time per visit", lasting(each(now)), longer === 0 ? "The same" : `${lasting(Math.abs(longer))} ${longer > 0 ? "longer" : "shorter"}`],
    ...([["Case studies opened", "project"], ["Résumé opened", "resume"], ["Questions and messages", "kept"]] as const).map(([name, k]): [string, string, string] => [name, figure(now(k)), more(now(k), then(k))]),
  ];

  return (
    <div className="visits" data-stale={got.from !== from || got.to !== to || undefined}>
      {!s.live.site.counting && <p className="aside">Counting is switched off under <Go to="website" at="site.counting">Website</Go>.</p>}
      {sums.since && <Ever sums={sums} />}
      <div className="lead">
        <div className="several" role="group" aria-label="Period">
          {(Object.keys(RANGES) as Range[]).map((k) => <label key={k}><input type="radio" name="range" checked={k === range} onChange={() => { if (k === "own") setOwn([from, to]); setRange(k); }} /><span>{RANGES[k]}</span></label>)}
        </div>
        {range === "own" && (
          <div className="dates">
            <label>From <input type="date" value={own[0]} max={end} onChange={(e) => pick(0, e.target.value)} /></label>
            <label>to <input type="date" value={own[1]} max={end} onChange={(e) => pick(1, e.target.value)} /></label>
          </div>
        )}
      </div>
      {again || (!sums.since ? (
        <p className="empty">Nobody has been counted yet. Counting starts with the first visitor to the published site. Your own visits are left out while you are signed in here.</p>
      ) : (
        <>
          {!Object.values(sums.all).some(Boolean) ? <p className="empty">Nobody came {days === 1 ? "on this day" : "in this time"}.</p> : (
            <>
              <dl className="totals">
                {figures.map(([name, value, change, note]) => <div key={name}><dt>{name}</dt><dd>{value}</dd>{note && <dd className="help">{note}</dd>}{known && <dd className="help">{change}</dd>}</div>)}
              </dl>
              {known && <p className="help">Compared with the {days === 1 ? "day" : `${days} days`} before.</p>}
              {list.length > 1 && (
                <section>
                  <header>
                    <h2>{MEASURES[measure][0]} by {by}</h2>
                    <div className="several" role="group" aria-label="What the chart shows">
                      {(Object.keys(MEASURES) as Measure[]).map((k) => <label key={k}><input type="radio" name="measure" checked={k === measure} onChange={() => setMeasure(k)} /><span>{MEASURES[k][0]}</span></label>)}
                    </div>
                  </header>
                  <Columns list={list} by={by} values={sums.columns.map((c) => c[measure] ?? 0)} measure={measure} />
                  {measure === "visitor" && <p className="help">Somebody who comes on three days is one visitor in the total above, and one on each of these days.</p>}
                </section>
              )}
              <Projects sums={sums} c={s.draft} />
              <div className="pair">
                <Bars title="Where visits came from" list={ranked(sums, "source", NAMES.source)} none="Nothing yet in this time.">
                  <p className="help">Put <code>?from=resume</code> behind the address in your résumé, and those visits are listed here by that name. Any short word works.</p>
                </Bars>
                <Bars title="Parts of the home page that were read" list={ranked(sums, "section", names.section, 11)} none="Nothing yet in this time." />
                <Bars title="Devices" list={ranked(sums, "device", NAMES.device)} none="Nothing yet in this time." />
                <Bars title="Browsers" list={ranked(sums, "browser", NAMES.browser)} none="Nothing yet in this time." />
                <Bars title="Countries" list={ranked(sums, "country", NAMES.country)} none="Known once the site is online with its host. Nothing yet in this time." />
                <Bars title="Links followed" none="None in this time." list={[["Résumé opened", now("resume")], ["Résumé downloaded", now("download")], ["LinkedIn", times(sums, "link", "linkedin")], ["GitHub", times(sums, "link", "github")], ["LeetCode", times(sums, "link", "leetcode")], ["Email", times(sums, "link", "email")]]} />
                <Bars title="Mini Harshith" none="Not used in this time." list={[["His voice was switched on", now("voice")], ["His window was opened", now("guide")], ["Questions to the guide", now("question")], ["Voice calls", now("call")]]} />
                <Bars title="What the guide was asked to show" list={ranked(sums, "asked", names.asked)} none="Nothing yet in this time." />
              </div>
            </>
          )}
        </>
      ))}
      <p className="help">Only totals are kept, without cookies, addresses or what was said. Robots and browsers that ask not to be tracked are left out, so there were a few more. Days follow the clock in Hyderabad. Visitors can read about it under <a href="/privacy" target="_blank">Privacy</a>.</p>
    </div>
  );
}
