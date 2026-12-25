"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Reveal } from "@/components/Motion";
import type { Skill } from "@/lib/content/schema";
import type { BallScene } from "./scene";

type Props = {
  heading: ReactNode;
  /** Whether they may be thrown about in 3D at all. */
  balls: boolean;
  skills: Skill[];
  icons: Record<string, ReactNode>;
  projects: Record<string, { name: string; href: string }>;
};

/** One colour per group: the six stickers of the cube at the top of the page. */
export const COLORS: Record<Skill["group"], string> = {
  Languages: "#f2f3f5", "AI and data": "#2f66ff", Frontend: "#ff8a3d", Backend: "#22b573", Databases: "#ffd23f", Tools: "#e5484d",
};

const nothing = () => () => {};
let webgl: boolean | undefined;
const hasWebGL = () => (webgl ??= !!document.createElement("canvas").getContext("webgl2"));
const allowsMotion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
const saving = () => {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!link?.saveData || /2g|3g/.test(link?.effectiveType ?? "");
};
/** Large screens get the balls straight away. Smaller ones are asked, because the physics engine is a big download. */
const playsByItself = () => matchMedia("(min-width: 901px)").matches && allowsMotion() && !saving() && hasWebGL();
const mayPlay = () => allowsMotion() && hasWebGL();

export function Skills({ heading, balls: allowed, skills, icons, projects }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const automatic = useSyncExternalStore(nothing, playsByItself, () => false);
  const possible = useSyncExternalStore(nothing, mayPlay, () => false);
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scene, setScene] = useState<BallScene | null>(null);
  const [group, setGroup] = useState<Skill["group"] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  const play = allowed && !failed && (automatic || asked);
  const groups = useMemo(() => [...new Set(skills.map((s) => s.group))], [skills]);
  const balls = useMemo(() => skills.map((s) => ({ id: s.id, name: s.name, color: COLORS[s.group] })), [skills]);
  const lined = useMemo(() => skills.filter((s) => s.group === group).map((s) => s.id), [skills, group]);
  const skill = skills.find((s) => s.id === chosen);

  const pick = useCallback((id: string) => {
    const found = skills.find((s) => s.id === id);
    if (!found) return;
    setGroup(found.group);
    setChosen(id);
  }, [skills]);

  // The guide opens skills this way.
  useEffect(() => {
    const show = (e: Event) => pick((e as CustomEvent<string>).detail);
    addEventListener("hk:skill", show);
    return () => removeEventListener("hk:skill", show);
  }, [pick]);

  const openGroup = (g: Skill["group"]) => {
    if (g === group) { setGroup(null); setChosen(null); return; }
    // Start with the skill that has the most behind it.
    pick(skills.filter((s) => s.group === g).reduce((best, s) => (s.used.length > best.used.length ? s : best)).id);
  };

  // The 3D part is fetched as the section comes near, and set up while the page is not moving.
  useEffect(() => {
    const el = stage.current;
    // The first check is what keeps the physics engine out of the server's build.
    if (typeof window === "undefined" || !play || !el) return;
    let live = true, mine: BallScene | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import("./scene").then((m) => m.BallScene.open(el, balls, pick)).then((made) => {
        if (!live) return made.close();
        mine = made;
        setScene(made);
      }).catch(() => { if (live) setFailed(true); }); // the list takes over
    }, { rootMargin: "1400px 0px" });
    io.observe(el);
    return () => { live = false; io.disconnect(); mine?.close(); };
  }, [play, balls, pick]);

  useEffect(() => scene?.show(lined, chosen), [scene, lined, chosen]);

  // When the section changes height, the scroll scenes need to know.
  const height = useRef(0);
  useEffect(() => {
    const now = stage.current?.offsetHeight ?? 0, before = height.current;
    height.current = now;
    if (before && now !== before) import("gsap/ScrollTrigger").then((m) => m.ScrollTrigger.refresh());
  }, [play, chosen]);

  return (
    <div className="skills" data-play={play || undefined} data-ready={(play && !!scene) || undefined}>
      <Reveal>{heading}</Reveal>

      {play && (
        <div className="skill-tabs" role="group" aria-label="Kinds of skill">
          {groups.map((g) => (
            <button key={g} type="button" aria-pressed={g === group} style={{ "--ball": COLORS[g] } as CSSProperties} onClick={() => openGroup(g)}>
              <i aria-hidden />{g}
            </button>
          ))}
        </div>
      )}
      {!play && allowed && possible && (
        <button type="button" className="btn skill-ask" onClick={() => setAsked(true)}>Play with these in 3D</button>
      )}

      <div className="skill-stage" ref={stage}>
        {play && !group && <p className="skill-hint">Pick a group and watch it line up. Or grab a ball and throw it.</p>}
        {groups.map((g) => (
          <div key={g} className="skill-group" hidden={play && g !== group} style={{ "--ball": COLORS[g] } as CSSProperties}>
            <h3>{g}</h3>
            <ul>
              {skills.filter((s) => s.group === g).map((s) => (
                <li key={s.id}>
                  <button type="button" data-skill={s.id} aria-expanded={s.id === chosen} onClick={() => (s.id === chosen && !play ? setChosen(null) : pick(s.id))}>
                    <span className="skill-ball" data-slot={s.id}>{icons[s.id]}</span>
                    <span>{s.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            {skill?.group === g && <Detail skill={skill} all={skills} projects={projects} onPick={pick} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function Detail({ skill, all, projects, onPick }: { skill: Skill; all: Skill[]; projects: Props["projects"]; onPick(id: string): void }) {
  const used = skill.used.filter((u) => projects[u.project]);
  const related = skill.related.flatMap((id) => all.filter((s) => s.id === id));
  return (
    <div className="skill-detail" data-about={skill.id} aria-live="polite">
      <div>
        <h4>{skill.name}</h4>
        <p>{skill.about}</p>
        {related.length > 0 && (
          <p className="skill-related">
            Goes with {related.map((r) => <button key={r.id} type="button" onClick={() => onPick(r.id)}>{r.name}</button>)}
          </p>
        )}
      </div>
      {used.length > 0 ? (
        <ul aria-label={`Where I used ${skill.name}`}>
          {used.map((u) => <li key={u.project}><Link href={projects[u.project].href}>{projects[u.project].name}</Link><span>{u.how}</span></li>)}
        </ul>
      ) : <p className="skill-none">In my toolkit, with no public project to show for it yet.</p>}
    </div>
  );
}
