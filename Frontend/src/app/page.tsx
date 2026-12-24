import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "@/components/ContactForm";
import { Cube } from "@/components/Cube";
import { Flow, MaargGraph } from "@/components/Diagrams";
import { Parallax, Reveal } from "@/components/Motion";
import { TechIcon } from "@/components/TechIcon";
import { ACHIEVEMENTS, EDUCATION, LEADERSHIP, MORE_PROJECTS, PROJECTS, STACK, type Project } from "@/lib/data";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: SITE.name,
  alternateName: SITE.fullName,
  url: SITE_URL,
  address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressCountry: "IN" },
  sameAs: [SITE.github, SITE.linkedin, SITE.leetcode],
};

function ProjectText({ p }: { p: Project }) {
  return (
    <Reveal className="project-text">
      <p className="category">{p.category}</p>
      <h3><Link href={`/projects/${p.slug}`}>{p.name}</Link></h3>
      <p className="summary">{p.summary}</p>
      <div className="links">
        <Link className="btn solid" href={`/projects/${p.slug}`} aria-label={`Read the ${p.name} case study`}>Read case study</Link>
        {p.live && <a className="btn" href={p.live} aria-label={`Open ${p.name} live`}>Live site <ArrowUpRight size={17} aria-hidden /></a>}
        {p.code && <a className="btn" href={p.code} aria-label={`${p.name} code on GitHub`}>Code <ArrowUpRight size={17} aria-hidden /></a>}
      </div>
    </Reveal>
  );
}

/** A screenshot that opens the case study. The heading is the real link, so this one stays out of the tab order. */
function Shot({ p, i, sizes }: { p: Project; i: number; sizes: string }) {
  return (
    <Link className="shot" href={`/projects/${p.slug}`} tabIndex={-1}>
      <Image src={p.shots[i].src} alt={p.shots[i].alt} width={1440} height={900} sizes={sizes} />
    </Link>
  );
}

export default function Home() {
  const [maarg, wanderly, agrichain, gensathi] = PROJECTS;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />

      <section className="hero" id="home">
        <div className="hero-text">
          <h1>Building intelligent things for the <em>real world.</em></h1>
          <div className="hero-intro">
            <Image src="/assets/img/harshith.webp" alt="Harshith Kumar" width={640} height={853} sizes="112px" loading="eager" />
            <p>
              I&rsquo;m Harshith, a Computer Science student in Hyderabad specialising in Data Science. I build software
              products, explore AI, and turn ideas into practical applications.
            </p>
          </div>
          <div className="links">
            <a className="btn solid" href="#work">Explore projects <ArrowDown size={17} aria-hidden /></a>
            <a className="btn" href={SITE.resume}>View résumé</a>
            <a className="btn" href="#contact">Contact</a>
          </div>
        </div>
        <Cube />
        <div className="hero-foot">
          <p>Software Engineer, AI &amp; ML Developer, Full-Stack Developer</p>
          <nav aria-label="Profiles">
            <a href={SITE.github}>GitHub</a>
            <a href={SITE.linkedin}>LinkedIn</a>
            <a href={SITE.leetcode}>LeetCode</a>
          </nav>
        </div>
      </section>

      <section className="about light" id="about">
        <Parallax className="portrait">
          <Image src="/assets/img/harshith.webp" alt="Harshith sitting at a table with arms folded" width={640} height={853} sizes="(max-width: 800px) 100vw, 40vw" />
        </Parallax>
        <Reveal className="about-text">
          <h2>I learn by shipping the thing.</h2>
          <p className="lead">I build intelligent applications and digital products that solve real-world problems.</p>
          <p>
            Lost parcels, trips that take twenty browser tabs to plan, potholes nobody follows up on. My projects start
            with a problem I can point at, then I work out which parts need a model and which parts need plain, dependable code.
          </p>
          <p>
            I&rsquo;m studying for a B.Tech at VNR VJIET and a B.S. in Data Science with IIT Madras at the same time, and I
            build alongside both.
          </p>
        </Reveal>
      </section>

      <section className="work" id="work">
        <Reveal><h2>Selected work</h2></Reveal>

        <article className="project p-maarg">
          <div className="maarg-story" data-steps={maarg.architecture.length}>
            <ProjectText p={maarg} />
            <div className="maarg-graph">
              <MaargGraph />
              <ol>
                {maarg.architecture.map(([title, text]) => <li key={title}><strong>{title}.</strong> {text}</li>)}
              </ol>
            </div>
          </div>
          <Parallax className="frame"><Shot p={maarg} i={0} sizes="(max-width: 900px) 100vw, 90vw" /></Parallax>
        </article>

        <article className="project p-wanderly">
          <Parallax className="frame main"><Shot p={wanderly} i={0} sizes="100vw" /></Parallax>
          <ProjectText p={wanderly} />
          <Reveal className="frame inset" delay={120}><Shot p={wanderly} i={1} sizes="(max-width: 900px) 100vw, 45vw" /></Reveal>
        </article>

        <article className="project p-agrichain">
          <ProjectText p={agrichain} />
          <Reveal delay={120}><Flow steps={agrichain.architecture} /></Reveal>
        </article>

        <article className="project p-gensathi">
          <Parallax className="frame"><Shot p={gensathi} i={0} sizes="(max-width: 900px) 100vw, 55vw" /></Parallax>
          <ProjectText p={gensathi} />
        </article>

        <div className="more">
          <h3>Also built</h3>
          <ul>
            {MORE_PROJECTS.map((m) => (
              <li key={m.name}>
                <a href={m.href}>
                  <strong>{m.name}</strong>
                  <span>{m.text}</span>
                  <small>{m.stack}</small>
                  <ArrowUpRight aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="leadership light" id="leadership">
        <Reveal><h2>Leading, designing, organising</h2></Reveal>
        <ol>
          {LEADERSHIP.map((l, i) => (
            <li key={l.role}>
              <Reveal delay={i * 80}>
                <h3>{l.role}</h3>
                <p className="org">{l.org}</p>
                <p>{l.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="achievements" id="achievements">
        <Reveal><h2>Hackathons and contests</h2></Reveal>
        <ol>
          {ACHIEVEMENTS.map((a) => (
            <li key={a.title}>
              <Reveal className={a.place === "1st place" ? "award first" : "award"}>
                <strong>{a.place}</strong>
                <div>
                  <h3>{a.title}</h3>
                  <p>{a.text}</p>
                </div>
                <time>{a.date}</time>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack" id="stack">
        <Reveal><h2>What I build with</h2></Reveal>
        <dl>
          {STACK.map(([group, items]) => (
            <div key={group}>
              <dt>{group}</dt>
              <dd>
                <ul>{items.map((name) => <li key={name}><TechIcon name={name} />{name}</li>)}</ul>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="education light" id="education">
        <Reveal><h2>Two degrees, one timetable</h2></Reveal>
        <ol>
          {EDUCATION.map((e, i) => (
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

      <section className="contact" id="contact">
        <Reveal className="contact-text">
          <h2>Have an idea? <em>Let&rsquo;s build it.</em></h2>
          <a className="mail" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <div className="links">
            <a className="btn" href={SITE.github}>GitHub</a>
            <a className="btn" href={SITE.linkedin}>LinkedIn</a>
            <a className="btn" href={SITE.leetcode}>LeetCode</a>
            <a className="btn" href={SITE.resume}>Résumé</a>
          </div>
        </Reveal>
        <ContactForm />
      </section>
    </>
  );
}
