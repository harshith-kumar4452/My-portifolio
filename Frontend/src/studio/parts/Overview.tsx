"use client";

import type { ReactNode } from "react";
import { Changes, count, Go, Problems } from "../Shell";
import { useStudio } from "../store";

const some = new Intl.ListFormat("en", { type: "conjunction" });
/** The first few by name, and how many more there are. */
const few = (names: string[]) => some.format(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names);

export function Overview() {
  const s = useStudio(), { draft } = s;
  const alone = draft.skills.filter((k) => !k.used.length), bare = draft.projects.filter((p) => p.featured && !p.archived && !p.shots.length);
  const ideas: [string, ReactNode][] = [];
  if (alone.length) ideas.push(["alone", <><Go to="skills">{few(alone.map((k) => k.name))}</Go> {alone.length === 1 ? "has" : "have"} no project behind {alone.length === 1 ? "it" : "them"}. The site says so. Link one, or take {alone.length === 1 ? "it" : "them"} out.</>]);
  if (bare.length) ideas.push(["bare", <>{bare.map((p, i) => <span key={p.id}>{i > 0 && " and "}<Go to={`projects/${p.id}`} at={`projects.${draft.projects.indexOf(p)}.shots`}>{p.name}</Go></span>)} {bare.length === 1 ? "is" : "are"} featured without a screenshot.</>]);
  if (!draft.certifications.length) ideas.push(["certifications", <>There are no <Go to="achievements" at="certifications">certifications</Go>, so that section stays hidden.</>]);
  if (!draft.experience.length) ideas.push(["experience", <>There is no <Go to="profile" at="experience">work experience</Go>, so that section stays hidden.</>]);
  if (!s.start.key) ideas.push(["key", <>Mini Harshith answers by his own rules. With an OpenAI key on the server he can also handle questions he does not recognise, and speak live. See <Go to="guide" at="guide.service.text">Guide</Go>.</>]);

  return (
    <div className="overview">
      <section>
        <h2>{s.pending.length ? `${count(s.pending.length, "change")} waiting to be published` : "Nothing is waiting to be published"}</h2>
        {s.pending.length ? (
          <>
            <Changes list={s.pending} />
            <button type="button" className="button danger" disabled={!!s.busy} onClick={() => void s.discard()}>Discard the draft</button>
          </>
        ) : <p>Change anything, on any page. It is only a draft until you publish, and this list shows what is different.</p>}
      </section>
      {s.problems.size > 0 && <section><h2>To fix before publishing</h2><Problems /></section>}
      {ideas.length > 0 && <section><h2>Worth a look</h2><ul className="ideas">{ideas.map(([key, idea]) => <li key={key}>{idea}</li>)}</ul></section>}
    </div>
  );
}
