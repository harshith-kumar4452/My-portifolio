"use client";

import { ACCENTS, type Accent } from "@/lib/content/schema";
import { Choice, Frame, Group, RowTools, Switch, Text, useField } from "../fields";
import { move } from "../paths";
import { Go } from "../Shell";
import { useStudio } from "../store";

function Colour() {
  const f = useField<Accent>("site.accent");
  return (
    <Frame {...f} group>
      <div className="swatches">
        {(Object.keys(ACCENTS) as Accent[]).map((name) => (
          <label key={name} style={{ background: ACCENTS[name] }}><input type="radio" name="accent" checked={f.value === name} onChange={() => f.set(name)} /><span>{name[0].toUpperCase() + name.slice(1)}</span></label>
        ))}
      </div>
    </Frame>
  );
}

export function Website() {
  const s = useStudio(), list = s.draft.sections;
  return (
    <>
      <Group title="Sections of the home page" text="In the order they appear, after the opening screen." where="/">
        <ol className="rows" id="f-sections" tabIndex={-1}>
          {list.map((x, i) => (
            <li key={x.id} data-off={!x.shown || undefined} data-changed={s.pending.some((c) => c.page === "website" && c.what.startsWith(`${x.label}, `)) || undefined}>
              <details data-bad={[...s.problems.keys()].some((p) => p.startsWith(`sections.${i}.`)) || undefined}>
                <summary><strong>{x.label}</strong><span>{x.shown ? (x.menu ? "" : "Not in the menu") : "Hidden"}</span></summary>
                <div className="fields">
                  <Switch at={`sections.${i}.shown`} />
                  <Switch at={`sections.${i}.menu`} />
                  <Text at={`sections.${i}.label`} />
                  {x.id !== "about" && <><Text at={`sections.${i}.title`} /><Text at={`sections.${i}.accent`} optional /></>}
                </div>
              </details>
              <RowTools name={x.label} i={i} of={list.length} onMove={(to) => s.set("sections", move(list, i, to))} />
            </li>
          ))}
        </ol>
      </Group>
      <Group title="Look" where="/">
        <Colour />
      </Group>
      <Group title="Mini Harshith" text={<>His words are under <Go to="guide">Guide</Go>.</>}>
        <Switch at="site.character" />
        <Switch at="site.guide" />
      </Group>
      <Group title="Visits" text={<>The totals are under <Go to="visits">Visits</Go>.</>}>
        <Switch at="site.counting" />
        <Choice at="site.visitors" options={[{ value: "hundred", label: "Once there have been 100" }, { value: "always", label: "From the first one on" }, { value: "never", label: "Never" }]} />
      </Group>
      <Group title="Contact details" text={<>The public email address and links are under <Go to="profile" at="profile.email">Profile</Go>.</>}>{null}</Group>
    </>
  );
}
