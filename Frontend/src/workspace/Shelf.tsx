"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Skill } from "@/lib/content/schema";
import { getStage, withStage } from "./bus";

type Props = {
  skills: Skill[];
  icons: Record<string, ReactNode>;
  projects: Record<string, { name: string; href: string }>;
};

/** The skills, group by group. The group being read is lit on the shelf behind the page. */
export function Shelf({ skills, icons, projects }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const groups = [...new Set(skills.map((s) => s.group))];
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const box = list.current!, parts = [...box.children] as HTMLElement[];
    let at = -1;
    const look = () => {
      const line = innerHeight * (innerWidth <= 900 ? 0.62 : 0.48), all = box.getBoundingClientRect();
      if (all.bottom < 0 || all.top > innerHeight) return;
      const rects = parts.map((p) => p.getBoundingClientRect()), off = rects.map((r) => Math.max(r.top - line, line - r.bottom, 0));
      const now = off.indexOf(Math.min(...off));
      if (now === at) return;
      at = now;
      parts.forEach((p, i) => p.toggleAttribute("data-now", i === at));
      getStage()?.shelf(at);
    };
    const later = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(look); };
    let wait = requestAnimationFrame(look);
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    const undo = withStage((s) => s.shelf(at));
    return () => { cancelAnimationFrame(wait); removeEventListener("scroll", later); removeEventListener("resize", later); undo(); };
  }, []);

  // The guide opens skills this way.
  const pick = useCallback((id: string) => setOpen((now) => (now === id ? null : id)), []);
  useEffect(() => {
    const show = (e: Event) => setOpen((e as CustomEvent<string>).detail);
    addEventListener("hk:skill", show);
    return () => removeEventListener("hk:skill", show);
  }, []);

  return (
    <div className="shelf" ref={list}>
      {groups.map((g) => {
        const own = skills.filter((s) => s.group === g), skill = own.find((s) => s.id === open);
        return (
          <section key={g} className="shelf-group" aria-label={g}>
            <h3>{g}</h3>
            <ul>
              {own.map((s) => (
                <li key={s.id}>
                  <button type="button" data-skill={s.id} aria-expanded={s.id === open} onClick={() => pick(s.id)}>
                    {icons[s.id]}<span>{s.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            {skill && <Detail skill={skill} all={skills} projects={projects} onPick={setOpen} />}
          </section>
        );
      })}
    </div>
  );
}

function Detail({ skill, all, projects, onPick }: { skill: Skill; all: Skill[]; projects: Props["projects"]; onPick(id: string): void }) {
  const used = skill.used.filter((u) => projects[u.project]);
  const related = skill.related.flatMap((id) => all.filter((s) => s.id === id));
  return (
    <div className="skill-detail" data-about={skill.id} aria-live="polite">
      <h4>{skill.name}</h4>
      <p>{skill.about}</p>
      {used.length > 0 ? (
        <ul aria-label={`Where I used ${skill.name}`}>
          {used.map((u) => <li key={u.project}><Link href={projects[u.project].href}>{projects[u.project].name}</Link><span>{u.how}</span></li>)}
        </ul>
      ) : <p className="skill-none">In my toolkit, with no public project to show for it yet.</p>}
      {related.length > 0 && <p className="skill-related">Goes with {related.map((r) => <button key={r.id} type="button" onClick={() => onPick(r.id)}>{r.name}</button>)}</p>}
    </div>
  );
}
