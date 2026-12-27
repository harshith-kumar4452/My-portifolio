"use client";

import { useDeferredValue, useMemo, type CSSProperties } from "react";
import { Architecture } from "@/components/case/Architecture";
import { PART_KINDS, type Plan, type Project } from "@/lib/content/schema";
import { draw } from "@/lib/diagram";
import { Area, Choice, Frame, Group, Rows, Switch, Text, useField } from "../fields";
import { Attached } from "../files";
import { idFor, put, without } from "../paths";
import { useStudio } from "../store";

type Part = Plan["parts"][number];
const KIND: Record<(typeof PART_KINDS)[number], string> = { screen: "Something people see", server: "A server", logic: "A piece of logic", ai: "An AI model", data: "Stored data", service: "Someone else’s service" };
const ACROSS = 6, DOWN = 7;
const nothing = { tech: "", text: "", planned: false };
const FIRST: Plan = {
  parts: [{ ...nothing, id: "website", name: "Website", kind: "screen", at: [0, 0] }, { ...nothing, id: "server", name: "Server", kind: "server", at: [1, 0] }, { ...nothing, id: "database", name: "Database", kind: "data", at: [2, 0] }],
  links: [{ from: "website", to: "server", text: "", planned: false }, { from: "server", to: "database", text: "", planned: false }],
  flows: [],
};

/** What can be drawn of a plan that is still being written. */
function sane(plan: Plan): Plan | null {
  const ids = new Set(plan.parts.map((p) => p.id)), places = new Set(plan.parts.map((p) => p.at.join()));
  if (!plan.parts.length || ids.size < plan.parts.length || places.size < plan.parts.length) return null;
  const links = plan.links.filter((l) => l.from !== l.to && ids.has(l.from) && ids.has(l.to)), joined = (a: string, b: string) => links.some((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
  return { ...plan, links, flows: plan.flows.filter((f) => f.steps.length && f.steps.every((s) => joined(s.from, s.to))) };
}

/** The drawing as visitors see it. */
function Preview({ p }: { p: Project }) {
  // Typing goes first. A new arrangement takes a moment to draw.
  const now = useDeferredValue(p.plan), plan = useMemo(() => now && sane(now), [now]);
  if (!plan) return <p className="help">Two parts are in the same place, so there is nothing to draw.</p>;
  return (
    <div className="stage" style={{ "--tint": p.colour ?? "#b8651b" } as CSSProperties}>
      <Architecture key={JSON.stringify([plan.parts.map((x) => x.id), plan.links.length, plan.flows.map((f) => f.steps.length)])} name={p.name} plan={plan} wide={draw(plan, "wide")} tall={draw(plan, "tall")} code={p.code} />
    </div>
  );
}

/** Where a part stands: all places, with the names of the parts that are there. */
function Place({ at, parts, i }: { at: string; parts: Part[]; i: number }) {
  const f = useField<Part["at"]>(at), who = new Map(parts.map((p, n) => [p.at.join(), n]));
  return (
    <Frame {...f} group>
      <div className="places">
        {Array.from({ length: ACROSS * DOWN }, (_, n) => {
          const x = n % ACROSS, y = Math.floor(n / ACROSS), taken = who.get(`${x},${y}`), here = taken === i, name = taken === undefined ? "" : parts[taken].name;
          return (
            <button
              key={n} type="button" aria-pressed={here} disabled={taken !== undefined && !here}
              aria-label={`Column ${x + 1}, row ${y + 1}, ${here ? "this part" : taken === undefined ? "free" : name || "taken"}`} onClick={() => f.set([x, y])}
            >{name}</button>
          );
        })}
      </div>
    </Frame>
  );
}

/** One step of a request: along which connection, and in which direction. */
function Way({ at, plan, name }: { at: string; plan: Plan; name(id: string): string }) {
  const s = useStudio(), from = useField<string>(`${at}.from`), to = useField<string>(`${at}.to`), now = from.value && to.value ? `${from.value} ${to.value}` : "";
  const ways = plan.links.filter((l) => l.from && l.to).flatMap((l) => [[l.from, l.to], [l.to, l.from]]), problem = from.problem ?? to.problem;
  return (
    <Frame {...to} changed={from.changed || to.changed} problem={problem}>
      <select
        id={to.id} value={now} aria-invalid={!!problem || undefined} aria-describedby={`${to.id}-help`}
        onChange={(e) => { const [a, b] = e.target.value.split(" "); s.edit((d) => put(put(d, `${at}.from`, a), `${at}.to`, b)); }}
      >
        {!now && <option value="" disabled>Choose one</option>}
        {now && !ways.some((w) => w.join(" ") === now) && <option value={now}>{name(from.value!)} to {name(to.value!)} (no longer connected)</option>}
        {ways.map(([a, b]) => <option key={`${a} ${b}`} value={`${a} ${b}`}>{name(a)} to {name(b)}</option>)}
      </select>
    </Frame>
  );
}

/** The architecture of a project, as a drawing that visitors can explore. */
export function Drawing({ at: project, p, where }: { at: string; p: Project; where?: string }) {
  const s = useStudio(), at = `${project}.plan`, f = useField<Plan>(at), plan = f.value;
  const parts = plan?.parts ?? [], name = (id: string) => parts.find((x) => x.id === id)?.name || "a part that is gone", options = parts.map((x) => ({ value: x.id, label: x.name || "Part without a name" }));
  const free = () => { for (let n = 0; n < ACROSS * DOWN; n++) { const x = Math.floor(n / DOWN), y = n % DOWN; if (!parts.some((q) => q.at[0] === x && q.at[1] === y)) return [x, y] as Part["at"]; } return [0, 0] as Part["at"]; };
  return (
    <Group wide title="Architecture" text="A drawing that visitors can explore: they press a part to read about it, or follow a request on its way. Draw only what is in the code." where={where}>
      {!plan && <div><button type="button" className="button" onClick={() => f.set(structuredClone(FIRST))}>Start a drawing</button></div>}
      {plan && (
        <>
          {f.problem && <p className="bad">{f.problem}</p>}
          <Preview p={p} />
          <div className="fields narrow">
            <Rows
              at={`${at}.parts`} add="Add a part" max={24} blank={{ ...nothing, id: idFor("part", parts.map((x) => x.id)), name: "", kind: "logic" as const, at: free() }}
              sub={(x) => (x.planned ? `${x.tech}, not connected yet` : x.tech)}
              // Its connections go with it.
              whole={{ at, without: (i) => ({ ...plan, parts: without(parts, i), links: plan.links.filter((l) => l.from !== parts[i].id && l.to !== parts[i].id) }) }}
            >
              {(here, _, i) => (
                <>
                  <Text at={`${here}.name`} />
                  <Choice at={`${here}.kind`} options={PART_KINDS.map((k) => ({ value: k, label: KIND[k] }))} />
                  <Text at={`${here}.tech`} />
                  <Area at={`${here}.text`} />
                  <Text at={`${here}.file`} optional />
                  <Place at={`${here}.at`} parts={parts} i={i} />
                  <Switch at={`${here}.planned`} />
                </>
              )}
            </Rows>
            <Rows at={`${at}.links`} add="Add a connection" max={40} blank={{ from: "", to: "", text: "", planned: false }} called={(l) => (l.from && l.to ? `${name(l.from)} to ${name(l.to)}` : "")} sub={(l) => l.text}>
              {(here) => <><Choice at={`${here}.from`} options={options} /><Choice at={`${here}.to`} options={options} /><Text at={`${here}.text`} /><Switch at={`${here}.planned`} /></>}
            </Rows>
            <Rows at={`${at}.flows`} add="Add a request to follow" max={4} blank={{ name: "", steps: [] as Plan["flows"][number]["steps"] }} sub={(x) => `${x.steps.length} steps`}>
              {(here) => (
                <>
                  <Text at={`${here}.name`} />
                  <Rows at={`${here}.steps`} add="Add a step" max={14} blank={{ from: "", to: "", text: "" }} called={(x) => (x.from && x.to ? `${name(x.from)} to ${name(x.to)}` : "")} sub={(x) => x.text}>
                    {(step) => <><Way at={step} plan={plan} name={name} /><Area at={`${step}.text`} rows={2} /></>}
                  </Rows>
                </>
              )}
            </Rows>
            <div><button type="button" className="link danger" onClick={() => s.remove("the drawing", (d) => put(d, at, undefined), (d) => put(d, at, plan))}>Remove the drawing</button></div>
          </div>
        </>
      )}
      <div className="fields narrow"><Attached at={`${project}.diagram`} kind="picture"><Text at={`${project}.diagram.alt`} /></Attached></div>
    </Group>
  );
}
