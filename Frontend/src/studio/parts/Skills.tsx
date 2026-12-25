"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { hasLogo } from "@/components/TechIcon";
import { GROUPS, type Skill } from "@/lib/content/schema";
import { Area, Choice, Frame, Group, Lines, RowTools, Rows, Text, useField } from "../fields";
import { Picture } from "../files";
import { idFor, insert, keyOf } from "../paths";
import { useStudio } from "../store";

/** Skills that go with this one: chosen from the others, one at a time. */
function Related({ at, own }: { at: string; own: string }) {
  const s = useStudio(), f = useField<string[]>(at), list = f.value ?? [];
  const name = (id: string) => s.draft.skills.find((x) => x.id === id)?.name ?? `${id} (no longer there)`;
  return (
    <Frame {...f}>
      <div className="linked">
        {list.map((id) => <button key={id} type="button" aria-label={`Remove ${name(id)}`} onClick={() => f.set(list.filter((x) => x !== id))}>{name(id)}<X aria-hidden /></button>)}
        <select id={f.id} value="" disabled={list.length >= 6} onChange={(e) => f.set([...list, e.target.value])}>
          <option value="" disabled>Add a skill</option>
          {s.draft.skills.filter((x) => x.id !== own && !list.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
    </Frame>
  );
}

function Adding({ group, onDone }: { group: Skill["group"]; onDone(id: string | null): void }) {
  const s = useStudio(), [name, setName] = useState("");
  const twin = s.draft.skills.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <form className="beside" onSubmit={(e) => {
      e.preventDefault();
      if (twin) return;
      const id = idFor(name, s.draft.skills.map((x) => x.id));
      s.edit((d) => ({ ...d, skills: [...d.skills, { id, name: name.trim(), aliases: [], group, about: "", used: [], related: [] }] }));
      onDone(id);
    }}>
      <input value={name} required maxLength={40} autoFocus aria-label={`New skill in ${group}`} placeholder="Name" onChange={(e) => setName(e.target.value)} />
      <button className="button">Add</button>
      <button type="button" className="link" onClick={() => onDone(null)}>Cancel</button>
      {twin && <p className="bad">{twin.name} is already there, in {twin.group}.</p>}
    </form>
  );
}

export function Skills() {
  const s = useStudio(), all = s.draft.skills, [adding, setAdding] = useState<Skill["group"] | null>(null), [fresh, setFresh] = useState<string | null>(null);
  const projects = s.draft.projects.map((p) => ({ value: p.id, label: p.name || p.id }));
  return (
    <>
      <div className="lead"><p>A skill is shown with the projects it was used in. One without a project says so on the site.</p></div>
      {GROUPS.map((group) => {
        const mine = all.flatMap((k, i) => (k.group === group ? [i] : []));
        const swap = (a: number, b: number) => s.set("skills", all.map((k, i) => (i === a ? all[b] : i === b ? all[a] : k)));
        return (
          <Group key={group} title={group}>
            {mine.length > 0 && (
              <ol className="rows">
                {mine.map((i, n) => {
                  const k = all[i], at = `skills.${i}`, bad = [...s.problems.keys()].some((p) => p.startsWith(`${at}.`));
                  const used = k.used.flatMap((u) => s.draft.projects.find((p) => p.id === u.project)?.name ?? []);
                  const linked = new Set(all.filter((x) => x.related.includes(k.id)).map((x) => x.id));
                  const drop = () => s.remove(k.name || "the skill",
                    (d) => ({ ...d, skills: d.skills.filter((x) => x.id !== k.id).map((x) => (x.related.includes(k.id) ? { ...x, related: x.related.filter((r) => r !== k.id) } : x)) }),
                    (d) => ({ ...d, skills: insert(d.skills, Math.min(i, d.skills.length), k).map((x) => (linked.has(x.id) && !x.related.includes(k.id) ? { ...x, related: [...x.related, k.id] } : x)) }));
                  return (
                    <li key={keyOf(k)} data-changed={s.pending.some((c) => c.page === "skills" && (c.what === k.name || c.what.startsWith(`${k.name}, `))) || undefined}>
                      <details open={fresh === k.id || undefined} data-bad={bad || undefined}>
                        <summary><strong>{k.name || "Unnamed skill"}</strong><span>{used.length ? used.join(", ") : "No project"}</span></summary>
                        <div className="fields">
                          <Text at={`${at}.name`} />
                          <Choice at={`${at}.group`} options={GROUPS.map((value) => ({ value, label: value }))} />
                          <Area at={`${at}.about`} rows={2} />
                          <Rows at={`${at}.used`} add="Add a project" max={8} blank={{ project: "", how: "" }} sub={(u) => u.how}>
                            {(here) => <><Choice at={`${here}.project`} options={projects} /><Area at={`${here}.how`} rows={2} /></>}
                          </Rows>
                          <Related at={`${at}.related`} own={k.id} />
                          <Lines at={`${at}.aliases`} rows={2} />
                          {(!hasLogo(k.name) || k.icon) && <Picture at={`${at}.icon`} optional />}
                        </div>
                      </details>
                      <RowTools name={k.name} i={n} of={mine.length} onMove={(to) => swap(i, mine[to])} onRemove={drop} />
                    </li>
                  );
                })}
              </ol>
            )}
            {adding === group ? <Adding group={group} onDone={(id) => { setAdding(null); setFresh(id); }} />
              : <button type="button" className="button add" onClick={() => setAdding(group)}><Plus aria-hidden />Add a skill</button>}
          </Group>
        );
      })}
    </>
  );
}
