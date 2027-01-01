"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { DEMOS, LAYERS, type Content, type Project as P } from "@/lib/content/schema";
import { Area, Choice, Hue, Group, Lines, RowTools, Rows, Switch, Text } from "../fields";
import { Attached, Dialog, Picture, Thumb } from "../files";
import { idFor, move, without } from "../paths";
import { Go } from "../Shell";
import { useStudio } from "../store";
import { Drawing } from "./Drawing";
import { GitHubReview } from "./GitHubReview";

/** Takes a project out, and everything elsewhere that points to it. */
const drop = (d: Content, id: string): Content => {
  const stops = (list: Content["guide"]["quickTour"]) => list.filter((t) => t.project !== id);
  return {
    ...d, projects: d.projects.filter((p) => p.id !== id), skills: d.skills.map((s) => (s.used.some((u) => u.project === id) ? { ...s, used: s.used.filter((u) => u.project !== id) } : s)),
    guide: { ...d.guide, quickTour: stops(d.guide.quickTour), fullTour: stops(d.guide.fullTour) },
  };
};

function useDrop() {
  const s = useStudio(), was = s.draft;
  return (p: P) => s.remove(p.name || "the new project", (d) => drop(d, p.id), (d) => ({ ...d, projects: was.projects, skills: was.skills, guide: { ...d.guide, quickTour: was.guide.quickTour, fullTour: was.guide.fullTour } }));
}

function Add({ onClose }: { onClose(): void }) {
  const s = useStudio(), [name, setName] = useState("");
  const id = idFor(name, s.draft.projects.map((p) => p.id));
  return (
    <Dialog title="Add a project" onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const made: P = { id, name: name.trim(), aliases: [], summary: "", tags: [], stack: [], featured: false, archived: false, background: [], built: [], own: [], team: [], features: [], steps: [], decisions: [], challenges: [], results: [], next: [], shots: [] };
        s.edit((d) => ({ ...d, projects: [...d.projects, made] }));
        onClose();
        s.go(`projects/${id}`, `projects.${s.draft.projects.length}.summary`);
      }}>
        <div className="field">
          <label htmlFor="new-name">Name</label>
          <input id="new-name" value={name} required maxLength={60} onChange={(e) => setName(e.target.value)} />
          <p className="help">{name.trim() ? `Its address will end in /projects/${id}` : "Nobody sees it until you publish."}</p>
        </div>
        <button className="button main">Add project</button>
      </form>
    </Dialog>
  );
}

export function Projects() {
  const s = useStudio(), take = useDrop(), [adding, setAdding] = useState(false), [editingLinks, setEditingLinks] = useState(false), [githubReview, setGithubReview] = useState(false), list = s.draft.projects;
  return (
    <>
      <div className="lead">
        <p>{githubReview ? "Review new repositories and suggested project updates." : editingLinks ? "Update repository and live-site links in one place. Save and publish when ready." : "The site shows them in this order. Featured projects appear on the wall. Standalone case studies appear under Also built."}</p>
        <div className="buttons">
          {!githubReview && <button type="button" className="button" onClick={() => setEditingLinks(v => !v)}>{editingLinks ? "Back to projects" : "Edit project links"}</button>}
          {!editingLinks && <button type="button" className="button" onClick={() => setGithubReview(v => !v)}>{githubReview ? "Back to projects" : "Review GitHub updates"}</button>}
          {!editingLinks && !githubReview && <button type="button" className="button" onClick={() => setAdding(true)}><Plus aria-hidden />Add a project</button>}
        </div>
      </div>
      {githubReview ? <GitHubReview /> : editingLinks ? <ProjectLinks /> : <ol className="rows projects">
        {list.map((p, i) => (
          <li key={p.id} data-changed={s.pending.some((c) => c.page === "projects" && (c.what === p.name || c.what.startsWith(`${p.name}, `))) || undefined} data-off={p.archived || undefined}>
            <Go to={`projects/${p.id}`} className="project">
              <Thumb src={p.shots[0]?.src} />
              <span><strong>{p.name || "New project"}</strong><span>{p.summary || "No summary yet"}</span></span>
              <em>{p.archived ? "Archived" : p.featured ? "Featured" : p.standalone ? "Standalone" : "In the list"}</em>
            </Go>
            <RowTools name={p.name} i={i} of={list.length} onMove={(to) => s.set("projects", move(list, i, to))} onRemove={() => take(p)} />
          </li>
        ))}
      </ol>}
      {adding && <Add onClose={() => setAdding(false)} />}
    </>
  );
}

function ProjectLinks() {
  const { draft } = useStudio(), [search, setSearch] = useState(""), [missingOnly, setMissingOnly] = useState(false), [archived, setArchived] = useState(false);
  const active = draft.projects.map((p, i) => ({ p, i })).filter(({ p }) => archived || !p.archived);
  const missing = active.filter(({ p }) => !p.code || !p.live).length;
  const matches = active.filter(({ p }) => (!missingOnly || !p.code || !p.live) && `${p.name} ${p.id}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="project-links" aria-label="Project links">
    <div className="link-filters">
      <div className="field"><label htmlFor="project-link-search">Search projects</label><input id="project-link-search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a project" /></div>
      <label><input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} /> Only projects missing a link</label>
      <label><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> Include archived</label>
    </div>
    <p className="help" role="status">{matches.length} of {active.length} projects � {missing} missing at least one link (optional).</p>
    {matches.length ? matches.map(({ p, i }) => <div className="group" key={p.id}>
      <header><h2>{p.name || "New project"}</h2>{p.archived && <p>Archived</p>}<Go to={`projects/${p.id}`}>Full project</Go></header>
      <div className="fields">
        <Text at={`projects.${i}.code`} label={`${p.name} repository URL`} type="url" optional placeholder="https://github.com/" />
        <Text at={`projects.${i}.live`} label={`${p.name} live URL`} type="url" optional placeholder="https://" />
      </div>
    </div>) : <p className="empty">No projects match these filters.</p>}
  </section>;
}

const DEMO: Record<(typeof DEMOS)[number], string> = { delay: "How a delay spreads (Maarg)", nearby: "What is close to a place (GenSathi)", tamper: "Changing a record and its fingerprint (AgriChain)", intent: "What a request means (Wanderly)" };
const BLANK = { title: "", text: "" };

export function Project({ id }: { id: string }) {
  const s = useStudio(), take = useDrop(), i = s.draft.projects.findIndex((p) => p.id === id), p = s.draft.projects[i], at = `projects.${i}`;
  if (!p) return <p className="empty">There is no project at this address. <Go to="projects">Back to the projects</Go></p>;
  const whole = s.problems.get(at), known = s.live.projects.some((x) => x.id === id), page = `/projects/${id}`, study = (p.featured || p.standalone) && !p.archived;
  const rename = (next: string) => {
    s.edit((d) => ({
      ...d, projects: d.projects.map((x) => (x.id === id ? { ...x, id: next } : x)), skills: d.skills.map((k) => ({ ...k, used: k.used.map((u) => (u.project === id ? { ...u, project: next } : u)) })),
      guide: { ...d.guide, quickTour: d.guide.quickTour.map((t) => (t.project === id ? { ...t, project: next } : t)), fullTour: d.guide.fullTour.map((t) => (t.project === id ? { ...t, project: next } : t)) },
    }));
    s.go(`projects/${next}`);
  };
  return (
    <>
      {whole && <p className="aside bad">{whole}.</p>}
      <Group title="On the site" text={known ? <>Its address ends in <strong>{page}</strong>. That stays, because shared links would break.</> : <>Not published yet. Its address will end in <strong>{page}</strong>.</>} where={study ? page : p.archived ? undefined : `/#project-${id}`}>
        <Switch at={`${at}.featured`} />
        {!p.featured && <Switch at={`${at}.standalone`} />}
        <Switch at={`${at}.archived`} />
        {study && <Hue at={`${at}.colour`} none="Let the site choose" />}
        {!known && <Address key={id} now={id} onChange={rename} />}
      </Group>
      <Group title="Basics">
        <Text at={`${at}.name`} />
        <Area at={`${at}.summary`} rows={2} />
        <Lines at={`${at}.tags`} rows={3} />
        <Lines at={`${at}.stack`} rows={6} />
        <Text at={`${at}.code`} type="url" optional placeholder="https://github.com/" />
        <Text at={`${at}.live`} type="url" optional placeholder="https://" />
      </Group>
      <Group title="Pictures, video and demo" text="The first screenshot leads the case study and hangs on the wall of the home page." where={study ? page : undefined}>
        <Rows at={`${at}.shots`} add="Add a screenshot" max={8} blank={{ src: "", alt: "" }} sub={(x) => x.alt}>
          {(here) => <><Picture at={`${here}.src`} /><Text at={`${here}.alt`} /></>}
        </Rows>
        <Text at={`${at}.note`} optional />
        <Attached at={`${at}.video`} kind="video"><Text at={`${at}.video.about`} /></Attached>
        <Choice at={`${at}.demo`} none="None" options={DEMOS.map((value) => ({ value, label: DEMO[value] }))} />
      </Group>
      <Group title="What it is" text={study ? undefined : "Only a featured or standalone project has a case study that shows this and what follows. The guide can use it either way."} where={study ? `${page}#overview` : undefined}>
        <Area at={`${at}.overview.what`} rows={3} optional />
        <Area at={`${at}.overview.who`} rows={2} optional />
        <Area at={`${at}.overview.why`} rows={2} optional />
      </Group>
      <Group title="The problem" where={study ? `${page}#problem` : undefined}>
        <Area at={`${at}.problem`} rows={3} optional />
        <Rows at={`${at}.background`} add="Add a point" max={4} blank={BLANK} sub={(x) => x.text}>
          {(here) => <><Text at={`${here}.title`} /><Area at={`${here}.text`} /></>}
        </Rows>
      </Group>
      <Group title="The solution" where={study ? `${page}#approach` : undefined}>
        <Area at={`${at}.solution`} rows={4} optional />
        <Lines at={`${at}.features`} rows={5} />
        <Rows at={`${at}.steps`} add="Add a step" max={8} blank={BLANK} sub={(x) => x.text}>
          {(here) => <><Text at={`${here}.title`} /><Area at={`${here}.text`} rows={2} /></>}
        </Rows>
      </Group>
      <Drawing at={at} p={p} where={study ? `${page}#architecture` : undefined} />
      <Group title="Built with" text="The short list for the filters is under Basics." where={study ? `${page}#built-with` : undefined}>
        <Rows at={`${at}.built`} add="Add a technology" max={24} blank={{ layer: LAYERS[0], name: "", text: "" }} sub={(x) => `${x.layer}: ${x.text}`}>
          {(here) => <><Text at={`${here}.name`} /><Choice at={`${here}.layer`} options={LAYERS.map((l) => ({ value: l, label: l }))} /><Text at={`${here}.text`} /></>}
        </Rows>
      </Group>
      <Group title="Looking back" where={study ? `${page}#challenges` : undefined}>
        <Rows at={`${at}.challenges`} add="Add a challenge" max={8} blank={BLANK} sub={(x) => x.text}>
          {(here) => <><Text at={`${here}.title`} /><Area at={`${here}.text`} /></>}
        </Rows>
        <Rows at={`${at}.decisions`} add="Add a decision" max={6} blank={BLANK} sub={(x) => x.text}>
          {(here) => <><Text at={`${here}.title`} /><Area at={`${here}.text`} /></>}
        </Rows>
        <Lines at={`${at}.results`} />
        <Lines at={`${at}.next`} rows={3} />
      </Group>
      <Group title="Who made it" text="Services that others run are taken from the drawing." where={study ? `${page}#role` : undefined}>
        <Lines at={`${at}.own`} />
        <Lines at={`${at}.team`} rows={3} />
        <Area at={`${at}.role`} rows={2} optional />
      </Group>
      <Group title="For the guide" text="Not shown on the pages.">
        <Area at={`${at}.say`} rows={2} optional />
        <Lines at={`${at}.aliases`} rows={3} />
      </Group>
      <div className="end"><button type="button" className="button danger" onClick={() => { take(p); s.go("projects"); }}>Remove this project</button></div>
    </>
  );
}

/** Before the first publish the address can still be changed. */
function Address({ now, onChange }: { now: string; onChange(id: string): void }) {
  const s = useStudio(), [text, setText] = useState(now), taken = without(s.draft.projects.map((p) => p.id), s.draft.projects.findIndex((p) => p.id === now));
  const next = text.trim() ? idFor(text, taken) : now;
  return (
    <div className="field">
      <label htmlFor="address">Address</label>
      <p className="help" id="address-help">The end of its link. Once it is published it cannot change.</p>
      <div className="beside">
        <input id="address" value={text} maxLength={48} aria-describedby="address-help" onChange={(e) => setText(e.target.value)} />
        <button type="button" className="button" disabled={next === now} onClick={() => onChange(next)}>Use {next}</button>
      </div>
    </div>
  );
}
