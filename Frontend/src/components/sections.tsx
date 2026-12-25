import { ArrowDown, ArrowRight, ArrowUpRight, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType } from "react";
import { ContactForm } from "@/components/ContactForm";
import { Cube } from "@/components/Cube";
import { Flow, MaargGraph } from "@/components/Diagrams";
import { Parallax, Reveal } from "@/components/Motion";
import { Skills } from "@/components/skills/Skills";
import { TechIcon } from "@/components/TechIcon";
import type { Content, Project, Section, SectionId } from "@/lib/content/schema";

type Props = { c: Content; section: Section };

const Title = ({ section: { title, accent } }: { section: Section }) => <h2>{title}{accent && <> <em>{accent}</em></>}</h2>;

export function Hero({ c }: { c: Content }) {
  const { profile: p } = c, shown = (id: SectionId) => c.sections.some((s) => s.id === id);
  return (
    <section className="hero" id="home">
      <div className="hero-text">
        <h1>{p.headline} <em>{p.accent}</em></h1>
        <div className="hero-intro">
          <Image src={p.photo.src} alt={p.name} width={640} height={853} sizes="112px" loading="eager" />
          <p>{p.intro}</p>
        </div>
        <div className="links">
          {shown("work") && <a className="btn solid" href="#work">Explore projects <ArrowDown size={17} aria-hidden /></a>}
          <a className="btn" href={p.resume}>View résumé</a>
          {shown("contact") && <a className="btn" href="#contact">Contact</a>}
          {c.site.guide && c.guide.quickTour.length > 0 && <a className="btn" href="#about" data-ask="Give me the quick tour">One-minute tour <Play size={15} aria-hidden /></a>}
        </div>
      </div>
      <Cube />
      <div className="hero-foot">
        <p>{p.roles.join(", ")}</p>
        <nav aria-label="Profiles">
          <a href={p.github}>GitHub</a>
          <a href={p.linkedin}>LinkedIn</a>
          <a href={p.leetcode}>LeetCode</a>
        </nav>
      </div>
    </section>
  );
}

function About({ c: { profile: p } }: Props) {
  return (
    <section className="about light" id="about">
      <Parallax className="portrait">
        <Image src={p.photo.src} alt={p.photo.alt} width={640} height={853} sizes="(max-width: 800px) 100vw, 40vw" />
      </Parallax>
      <Reveal className="about-text">
        <h2>{p.aboutTitle}</h2>
        <p className="lead">{p.aboutLead}</p>
        {p.about.map((text) => <p key={text}>{text}</p>)}
      </Reveal>
    </section>
  );
}

function ProjectText({ p }: { p: Project }) {
  return (
    <Reveal className="project-text">
      <h3><Link href={`/projects/${p.id}`}>{p.name}</Link></h3>
      <p className="summary">{p.summary}</p>
      <p className="category">{p.tags.join(", ")}</p>
      <div className="links">
        <Link className="btn solid" href={`/projects/${p.id}`} aria-label={`Read the ${p.name} case study`}>Read case study</Link>
        {p.live && <a className="btn" href={p.live} aria-label={`Open ${p.name} live`}>Live site <ArrowUpRight size={17} aria-hidden /></a>}
        {p.code && <a className="btn" href={p.code} aria-label={`${p.name} code on GitHub`}>Code <ArrowUpRight size={17} aria-hidden /></a>}
      </div>
    </Reveal>
  );
}

/** A screenshot that opens the case study. The heading is the real link, so this one stays out of the tab order. */
function Shot({ p, i, sizes }: { p: Project; i: number; sizes: string }) {
  return (
    <Link className="shot" href={`/projects/${p.id}`} tabIndex={-1}>
      <Image src={p.shots[i].src} alt={p.shots[i].alt} width={1440} height={900} sizes={sizes} />
    </Link>
  );
}

/** Four layouts, chosen by what a project has to show, so one added later looks at home without new code. */
function Featured({ p }: { p: Project }) {
  if (p.id === "maarg" && p.steps.length === 5) return (
    <article className="project p-maarg" id={`project-${p.id}`}>
      <div className="maarg-story" data-steps={p.steps.length}>
        <ProjectText p={p} />
        <div className="maarg-graph">
          <MaargGraph />
          <ol>{p.steps.map((s) => <li key={s.title}><strong>{s.title}.</strong> {s.text}</li>)}</ol>
        </div>
      </div>
      {p.shots[0] && <Parallax className="frame"><Shot p={p} i={0} sizes="(max-width: 900px) 100vw, 90vw" /></Parallax>}
    </article>
  );
  if (p.shots.length > 1) return (
    <article className={`project l-wide p-${p.id}`} id={`project-${p.id}`}>
      <Parallax className="frame main"><Shot p={p} i={0} sizes="100vw" /></Parallax>
      <ProjectText p={p} />
      <Reveal className="frame inset" delay={120}><Shot p={p} i={1} sizes="(max-width: 900px) 100vw, 45vw" /></Reveal>
    </article>
  );
  if (p.shots.length === 1) return (
    <article className={`project l-side p-${p.id}`} id={`project-${p.id}`}>
      <Parallax className="frame"><Shot p={p} i={0} sizes="(max-width: 900px) 100vw, 55vw" /></Parallax>
      <ProjectText p={p} />
    </article>
  );
  return (
    <article className={`project l-steps p-${p.id}`} id={`project-${p.id}`}>
      <ProjectText p={p} />
      <Reveal delay={120}><Flow steps={p.steps} /></Reveal>
    </article>
  );
}

function Work({ c, section }: Props) {
  const more = c.projects.filter((p) => !p.featured);
  return (
    <section className="work" id="work">
      <Reveal><Title section={section} /></Reveal>
      {c.projects.filter((p) => p.featured).map((p) => <Featured key={p.id} p={p} />)}
      <div className="more">
        {more.length > 0 && <h3>Also built</h3>}
        <ul>
          {more.map((p) => (
            <li key={p.id} id={`project-${p.id}`}>
              <a href={p.live ?? p.code ?? "/projects"}>
                <strong>{p.name}</strong>
                <span>{p.summary}</span>
                <small>{p.stack.slice(0, 4).join(" · ")}</small>
                <ArrowUpRight aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <Link className="btn all" href="/projects">All projects, by type and technology <ArrowRight size={17} aria-hidden /></Link>
      </div>
    </section>
  );
}

function Experience({ c, section }: Props) {
  return (
    <section className="leadership light" id="experience">
      <Reveal><Title section={section} /></Reveal>
      <ol>
        {c.experience.map((e, i) => (
          <li key={e.role + e.org}><Reveal delay={i * 80}><h3>{e.role}</h3><p className="org">{e.org}, {e.when}</p><p>{e.text}</p></Reveal></li>
        ))}
      </ol>
    </section>
  );
}

function Leadership({ c, section }: Props) {
  return (
    <section className="leadership light" id="leadership">
      <Reveal><Title section={section} /></Reveal>
      <ol>
        {c.leadership.map((l, i) => (
          <li key={l.role + l.org}><Reveal delay={i * 80}><h3>{l.role}</h3><p className="org">{l.org}</p><p>{l.text}</p></Reveal></li>
        ))}
      </ol>
    </section>
  );
}

/** Where a result or a certificate can be checked. */
function Proof({ of: { title, link, file } }: { of: Pick<Content["achievements"][number], "title" | "link" | "file"> }) {
  if (!link && !file) return null;
  return (
    <p className="proof">
      {link && <a href={link} aria-label={`Verify ${title}`}>Verify <ArrowUpRight size={16} aria-hidden /></a>}
      {file && <a href={file} aria-label={`Certificate for ${title}`}>Certificate <ArrowUpRight size={16} aria-hidden /></a>}
    </p>
  );
}

function Achievements({ c, section }: Props) {
  return (
    <section className="achievements" id="achievements">
      <Reveal><Title section={section} /></Reveal>
      <ol>
        {c.achievements.map((a) => (
          <li key={a.title}>
            <Reveal className={a.place === "1st place" ? "award first" : "award"}>
              <strong>{a.place}</strong>
              <div><h3>{a.title}</h3><p>{a.text}</p><Proof of={a} /></div>
              <time>{a.date}</time>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Certifications({ c, section }: Props) {
  return (
    <section className="achievements" id="certifications">
      <Reveal><Title section={section} /></Reveal>
      <ol>
        {c.certifications.map((a) => (
          <li key={a.title + a.issuer}>
            <Reveal className="award">
              <h3>{a.title}</h3>
              <div><p>{a.issuer}</p><Proof of={a} /></div>
              <time>{a.date}</time>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stack({ c, section }: Props) {
  return (
    <section className="stack" id="stack">
      <Skills
        heading={<Title section={section} />}
        balls={c.site.balls}
        skills={c.skills}
        icons={Object.fromEntries(c.skills.map((s) => [s.id, <TechIcon key={s.id} name={s.name} own={s.icon} />]))}
        projects={Object.fromEntries(c.projects.map((p) => [p.id, { name: p.name, href: p.featured ? `/projects/${p.id}` : (p.live ?? p.code ?? "/projects") }]))}
      />
    </section>
  );
}

function Education({ c, section }: Props) {
  return (
    <section className="education light" id="education">
      <Reveal><Title section={section} /></Reveal>
      <ol>
        {c.education.map((e, i) => (
          <li key={e.school}>
            <Reveal delay={i * 80}>
              <p className="when">{e.when}</p>
              <h3>{e.school}</h3>
              <p>{e.degree}</p>
              <p className="org">{e.extra}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Contact({ c: { profile: p }, section }: Props) {
  return (
    <section className="contact" id="contact">
      <Reveal className="contact-text">
        <Title section={section} />
        <a className="mail" href={`mailto:${p.email}`}>{p.email}</a>
        <div className="links">
          <a className="btn" href={p.github}>GitHub</a>
          <a className="btn" href={p.linkedin}>LinkedIn</a>
          <a className="btn" href={p.leetcode}>LeetCode</a>
          <a className="btn" href={p.resume}>Résumé</a>
        </div>
      </Reveal>
      <ContactForm email={p.email} />
    </section>
  );
}

export const PARTS: Record<SectionId, ComponentType<Props>> = {
  about: About, work: Work, experience: Experience, leadership: Leadership, achievements: Achievements,
  certifications: Certifications, stack: Stack, education: Education, contact: Contact,
};
