"use client";

import { useEffect, useState, type ReactNode } from "react";
import * as actions from "@/lib/studio/actions";
import { Changes, count, Go, Problems } from "../Shell";
import { call, useStudio } from "../store";
import { onDay, spans, stretch, today, type Counted } from "../visits";

const some = new Intl.ListFormat("en", { type: "conjunction" });
/** The first few by name, and how many more there are. */
const few = (names: string[]) => some.format(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names);

/** How many people have been here: the first thing the owner wants to know. */
function People() {
  const s = useStudio(), [sums, setSums] = useState<Counted | null>(null), [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let wanted = true;
    void call(actions.numbers(spans(...stretch("week", today())).list.map((x) => ({ a: x.from, b: x.to })))).then((r) => { if (wanted) { if (r.ok) setSums(r.numbers); else setFailed(r.error); } });
    return () => { wanted = false; };
  }, []);
  const figures: [string, number | undefined][] = [["Today", sums?.columns.at(-1)?.visitor], ["In the last 7 days", sums?.all.visitor], [sums?.since ? `Since ${onDay(sums.since)}` : "In all", sums?.ever]];
  return (
    <section>
      <h2>Visitors</h2>
      {failed ? <p>{failed}</p> : (
        <dl className="totals" aria-busy={!sums}>{figures.map(([name, n]) => <div key={name}><dt>{name}</dt><dd>{sums ? (n ?? 0).toLocaleString("en-IN") : "–"}</dd></div>)}</dl>
      )}
      <p className="help">{s.live.site.counting ? <>Everybody is counted once, however often they come, and you are left out. <Go to="visits">All numbers</Go></> : <>Counting is switched off under <Go to="website" at="site.counting">Website</Go>.</>}</p>
    </section>
  );
}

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
      <People />
      {s.waiting > 0 && <section><h2>{count(s.waiting, "new message")}</h2><p>From the question jar and the contact form. <Go to="messages">Read {s.waiting === 1 ? "it" : "them"}</Go></p></section>}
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
