"use client";

import { ArrowUpRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";

type Row = { id: string; name: string; summary: string; tags: string[]; stack: string[]; featured: boolean; live?: string; code?: string; shot?: { src: string; alt: string } };

/** The filters live in the address, so a filtered list can be shared and the back button works. */
const CHANGED = "hk:filter";
const subscribe = (tell: () => void) => {
  addEventListener("popstate", tell);
  addEventListener(CHANGED, tell);
  return () => { removeEventListener("popstate", tell); removeEventListener(CHANGED, tell); };
};
const useQuery = () => useSyncExternalStore(subscribe, () => location.search, () => "");

export function matching(projects: Row[], type: string | null, tech: string | null) {
  return projects.filter((p) => (!type || p.tags.includes(type)) && (!tech || p.stack.includes(tech)));
}
const byUse = (lists: string[][]) => {
  const count = new Map<string, number>();
  for (const x of lists.flat()) count.set(x, (count.get(x) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
};

export function ProjectIndex({ projects }: { projects: Row[] }) {
  const query = new URLSearchParams(useQuery());
  const types = byUse(projects.map((p) => p.tags)), techs = byUse(projects.map((p) => p.stack)).sort((a, b) => a.localeCompare(b));
  // Anything unknown in the address is ignored.
  const type = types.find((t) => t === query.get("type")) ?? null;
  const tech = techs.find((t) => t.toLowerCase() === query.get("tech")?.toLowerCase()) ?? null;
  const shown = matching(projects, type, tech);

  const set = (key: "type" | "tech", value: string | null) => {
    const next = new URLSearchParams(location.search);
    if (value) next.set(key, value); else next.delete(key);
    history.replaceState(history.state, "", next.size ? `?${next}` : location.pathname);
    dispatchEvent(new Event(CHANGED));
  };

  return (
    <>
      <div className="filters">
        <div role="group" aria-label="Type of project">
          {types.map((t) => <button key={t} type="button" aria-pressed={t === type} onClick={() => set("type", t === type ? null : t)}>{t}</button>)}
        </div>
        <label>
          Built with
          <select value={tech ?? ""} onChange={(e) => set("tech", e.target.value || null)}>
            <option value="">anything</option>
            {techs.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <p role="status">{shown.length} of {projects.length} projects</p>
        {(type || tech) && <button type="button" className="clear" onClick={() => { set("type", null); set("tech", null); }}><X size={16} aria-hidden />Show all</button>}
      </div>

      {shown.length === 0 && <p className="none">Nothing matches both. Try one filter at a time.</p>}
      <ul className="rows">
        {shown.map((p) => (
          <li key={p.id} id={`project-${p.id}`} data-shot={p.shot ? true : undefined}>
            <div>
              <h2>{p.featured ? <Link href={`/projects/${p.id}`} scroll={false}>{p.name}</Link> : <a href={p.live ?? p.code}>{p.name}</a>}</h2>
              <p className="summary">{p.summary}</p>
              <p className="stack-line">{p.stack.join(" · ")}</p>
              <div className="links">
                {p.featured && <Link className="btn solid" href={`/projects/${p.id}`} scroll={false} aria-label={`Read the ${p.name} case study`}>Case study</Link>}
                {p.live && <a className="btn" href={p.live} aria-label={`Live site for ${p.name}`}>Live site <ArrowUpRight size={17} aria-hidden /></a>}
                {p.code && <a className="btn" href={p.code} aria-label={`${p.name} code on GitHub`}>Code <ArrowUpRight size={17} aria-hidden /></a>}
              </div>
            </div>
            {p.shot && <div className="frame"><Image unoptimized={p.shot.src.startsWith("/work/")} src={p.shot.src} alt={p.shot.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 45vw" /></div>}
          </li>
        ))}
      </ul>
    </>
  );
}
