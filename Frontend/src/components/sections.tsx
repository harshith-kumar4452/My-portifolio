import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { Ask } from "@/components/ask/Ask";
import { ContactForm } from "@/components/ContactForm";
import { hasLogo, TechIcon } from "@/components/TechIcon";
import { VoiceInvite } from "@/components/voice/buttons";
import { tintOf } from "@/lib/content/case";
import type { Content, Section, SectionId } from "@/lib/content/schema";
import { open } from "@/lib/inbox";
import { connected } from "@/lib/studio/database";
import { Gallery } from "@/workspace/Gallery";
import { Shelf } from "@/workspace/Shelf";

type Props = { c: Content; section: Section };

const Title = ({ section: { title, accent } }: { section: Section }) => <h2>{title}{accent && <><br />{accent}</>}</h2>;

/**
 * One stop on the walk through the room. The words keep to one side and the picture leaves that side free (see
 * workspace/plan.ts). While a scene is held, the words stay and only the camera moves.
 */
function Scene({ id, side, hold = true, beside, label, children }: { id: SectionId | "home"; side: "left" | "right"; hold?: boolean; /** What goes on the other side. */ beside?: ReactNode; /** What is written on the thing in the room. */ label?: string; children: ReactNode }) {
  return (
    <section className={`scene ${id}`} id={id} data-scene={id} data-side={side} data-hold={hold || undefined} data-label={label}>
      <div className="stop"><div className="words">{children}</div>{beside}</div>
    </section>
  );
}

export function Hero({ c }: { c: Content }) {
  const { profile: p } = c, shown = (id: SectionId) => c.sections.some((s) => s.id === id);
  return (
    <Scene id="home" side="left" beside={c.voice.on && c.voice.lines.home && <VoiceInvite note={c.voice.note} />}>
      <h1>{p.headline}</h1>
      <p className="lead">{p.intro}</p>
      <div className="links">
        {shown("work") && <Link className="btn solid" href="/#work">See my projects <ArrowDown size={17} aria-hidden /></Link>}
        <a className="btn" href={p.resume}>Résumé</a>
      </div>
    </Scene>
  );
}

function About({ c: { profile: p } }: Props) {
  return (
    <Scene id="about" side="right">
      <h2>{p.aboutTitle}</h2>
      <p className="lead">{p.aboutLead}</p>
      {p.about.map((text) => <p key={text}>{text}</p>)}
      <figure className="portrait">
        <Image src={p.photo.src} alt={p.photo.alt} width={640} height={853} sizes="96px" />
        <figcaption>This is really me. The one in the room is Mini Harshith.</figcaption>
      </figure>
      <a className="btn" href="#hobbies">Chess &amp; reading ↓</a>
    </Scene>
  );
}

function Stack({ c, section }: Props) {
  return (
    <Scene id="stack" side="left" hold={false}>
      <Title section={section} />
      <Shelf
        skills={c.skills}
        icons={Object.fromEntries(c.skills.filter(s => s.icon || hasLogo(s.name)).map((s) => [s.id, <TechIcon key={s.id} name={s.name} own={s.icon} />]))}
        projects={Object.fromEntries(c.projects.map((p) => [p.id, { name: p.name, href: p.featured || p.standalone ? `/projects/${p.id}` : (p.live ?? p.code ?? "/projects") }]))}
      />
    </Scene>
  );
}

// Context links are separate from owner-supplied certificates and verification URLs.
const destinations = new Map<string, [string, string]>([
  ["VNR Vignana Jyothi Institute of Engineering & Technology", ["https://www.vnrvjiet.ac.in/", "Institute website"]],
  ["IIT Madras", ["https://study.iitm.ac.in/ds/", "Degree programme"]],
  ["CSI SBC, VNR VJIET", ["https://www.vnrvjietcsi.com/aboutus", "Student chapter"]],
  ["VJ DataQuesters", ["https://www.vjdataquesters.com/", "Club website"]],
  ["Navigator", ["https://www.vnrvjiet.ac.in/__l5e/assets-v1/8f3c8293-2d59-4760-8ca9-06accbdc0725/cse-feb-2026.pdf#page=13", "Institute newsletter (PDF)"]],
  ["SynthVision Hackathon", ["https://in.linkedin.com/in/krithomedh-vnrvjiet-9604912a0", "Krithomedh on LinkedIn"]],
  ["CONVERGENCE 2K25", ["https://convergence.vnrvjiet.ac.in/", "Symposium website"]],
  ["VJ Hackathon: Smart Innovations", ["https://unstop.com/hackathons/vj-hackathon-2025-vallurupalli-nageswara-rao-vignana-jyothi-institute-of-engineering-technology-telangana-1548432", "2025 event listing"]],
]);

function Reference({ name, proof }: { name: string; proof?: string }) {
  const entry = destinations.get(name);
  const href = proof || entry?.[0];
  if (!href) return <>{name}</>;
  const label = proof ? "Supporting record" : entry?.[1];
  return <a className="reference" href={href} title={label} target="_blank" rel="noopener noreferrer">
    {name}<ArrowUpRight size="0.8em" aria-hidden /><span className="sr-only"> ({label})</span>
  </a>;
}

function Education({ c, section }: Props) {
  return (
    <Scene id="education" side="right">
      <Title section={section} />
      <ol className="facts">
        {c.education.map((e) => <li key={e.school}><h3><Reference name={e.school} /></h3><p>{e.degree}</p><p className="org">{e.when}. {e.extra}</p></li>)}
      </ol>
    </Scene>
  );
}

function Experience({ c, section }: Props) {
  return (
    <Scene id="experience" side="left">
      <Title section={section} />
      <ol className="facts">{c.experience.map((e) => <li key={e.role + e.org}><h3>{e.role}</h3><p className="org">{e.org}, {e.when}</p><p>{e.text}</p></li>)}</ol>
    </Scene>
  );
}

function Leadership({ c, section }: Props) {
  return (
    <Scene id="leadership" side="left">
      <Title section={section} />
      <ol className="facts">{c.leadership.map((l) => <li key={l.role + l.org}><h3>{l.role}</h3><p className="org"><Reference name={l.org} /></p><p>{l.text}</p></li>)}</ol>
    </Scene>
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
    <Scene id="achievements" side="left">
      <Title section={section} />
      <ol className="facts wins">{c.achievements.map((a) => <li key={a.title}><strong>{a.place}</strong><h3><Reference name={a.title} proof={a.link || a.file} /></h3><p>{a.text}</p><p className="org"><time>{a.date}</time></p><Proof of={a} /></li>)}</ol>
    </Scene>
  );
}

function Certifications({ c, section }: Props) {
  return (
    <Scene id="certifications" side="left">
      <Title section={section} />
      <ol className="facts">{c.certifications.map((a) => <li key={a.title + a.issuer}><h3><Reference name={a.title} proof={a.link || a.file} /></h3><p className="org">{a.issuer}, <time>{a.date}</time></p><Proof of={a} /></li>)}</ol>
    </Scene>
  );
}

function Work({ c, section }: Props) {
  const featured = c.projects.filter((p) => p.featured), more = c.projects.filter((p) => !p.featured);
  return (
    <section className="work" id="work" data-scene="work">
      <Gallery title={section.title} exhibits={featured.map((p, i) => ({ id: p.id, name: p.name, summary: p.summary, live: p.live, code: p.code, shot: p.shots[0], tint: tintOf(p, i) }))} />
      <div className="more">
        {more.length > 0 && <h3>Also built</h3>}
        <ul>
          {more.map((p) => (
            <li key={p.id} id={`project-${p.id}`}>
              <a href={p.standalone ? `/projects/${p.id}` : p.live ?? p.code ?? "/projects"}><strong>{p.name}</strong><span>{p.summary}</span><ArrowUpRight aria-hidden /></a>
            </li>
          ))}
        </ul>
        <Link className="btn" href="/projects">All projects, by type and technology <ArrowRight size={17} aria-hidden /></Link>
      </div>
    </section>
  );
}

function Questions({ c, section }: Props) {
  return (
    <Scene id="questions" side="right" label={section.label}>
      <Title section={section} />
      <Ask email={c.profile.email} open={open()} counted={connected()} guide={c.site.guide} answered={c.guide.facts.map(({ question, answer }) => ({ question, answer }))} />
    </Scene>
  );
}

function Contact({ c: { profile: p }, section }: Props) {
  return (
    <Scene id="contact" side="left" hold={false}>
      <Title section={section} />
      <a className="mail" href={`mailto:${p.email}`}>{p.email}</a>
      <div className="links">
        <a className="btn" href={p.linkedin}>LinkedIn</a>
        <a className="btn" href={p.github}>GitHub</a>
        <a className="btn" href={p.leetcode}>LeetCode</a>
        <a className="btn" href={p.resume}>Résumé</a>
      </div>
      <ContactForm email={p.email} open={open()} />
    </Scene>
  );
}

export const PARTS: Record<SectionId, ComponentType<Props>> = {
  about: About, work: Work, experience: Experience, leadership: Leadership, achievements: Achievements,
  certifications: Certifications, stack: Stack, education: Education, questions: Questions, contact: Contact,
};
