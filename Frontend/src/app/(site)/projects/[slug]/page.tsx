import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Demo } from "@/components/demos/Demo";
import { Flow, MaargGraph } from "@/components/Diagrams";
import { Reveal } from "@/components/Motion";
import { getContent, getLive, visible } from "@/lib/content";
import type { Content } from "@/lib/content/schema";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

const studies = (c: Content) => visible(c).projects.filter((p) => p.featured);

export const generateStaticParams = async () => studies(await getLive()).map(({ id }) => ({ slug: id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getContent(), p = studies(c).find((x) => x.id === slug);
  if (!p) return {};
  const title = `${p.name} case study`, images = [p.shots[0]?.src ?? c.profile.share.src];
  return {
    title,
    description: p.summary,
    alternates: { canonical: `/projects/${slug}` },
    openGraph: { type: "article", title, description: p.summary, url: `/projects/${slug}`, images },
    twitter: { card: "summary_large_image", title, description: p.summary, images },
  };
}

export default async function CaseStudy({ params }: Props) {
  const { slug } = await params;
  const c = await getContent(), { profile } = c;
  const all = studies(c);
  const i = all.findIndex((x) => x.id === slug);
  if (i < 0) notFound();
  const p = all[i];
  const next = all[(i + 1) % all.length];
  const about = {
    "@context": "https://schema.org",
    "@type": p.code ? "SoftwareSourceCode" : "SoftwareApplication",
    name: p.name,
    description: p.summary,
    url: `${SITE_URL}/projects/${p.id}`,
    author: { "@type": "Person", name: profile.name, url: SITE_URL },
    ...(p.code ? { codeRepository: p.code, programmingLanguage: p.stack } : { applicationCategory: p.tags.join(", "), installUrl: p.live }),
  };

  return (
    <article className="case">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replace(/</g, "\\u003c") }} />
      <header>
        <Link className="back" href="/projects"><ArrowLeft size={18} aria-hidden />All projects</Link>
        <h1>{p.name}</h1>
        <p className="summary">{p.summary}</p>
        <p className="category">{p.tags.map((t) => <Link key={t} href={`/projects?type=${encodeURIComponent(t)}`}>{t}</Link>)}</p>
        <div className="links">
          {p.live && <a className="btn solid" href={p.live}>Open live site <ArrowUpRight size={17} aria-hidden /></a>}
          {p.code && <a className={p.live ? "btn" : "btn solid"} href={p.code}>View code <ArrowUpRight size={17} aria-hidden /></a>}
          {c.site.guide && <a className="btn" href="#how-it-works" data-ask="">Ask his AI guide</a>}
        </div>
      </header>

      {p.shots[0] && (
        <div className="frame hero-shot">
          <Image src={p.shots[0].src} alt={p.shots[0].alt} width={1440} height={900} sizes="100vw" loading="eager" fetchPriority="high" />
        </div>
      )}
      {p.note && <p className="note">{p.note}</p>}

      <div className="pair">
        <Reveal id="problem"><h2>The problem</h2><p>{p.problem}</p></Reveal>
        <Reveal id="approach" delay={80}><h2>The approach</h2><p>{p.solution}</p></Reveal>
      </div>

      {p.features.length > 0 && (
        <div className="does" id="features">
          <h2>What it does</h2>
          <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}

      <section className="how" id="how-it-works">
        <h2>How it works</h2>
        {p.id === "maarg" && <MaargGraph />}
        <Flow steps={p.steps} />
        {p.diagram && <Reveal className="frame drawing"><Image src={p.diagram.src} alt={p.diagram.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 90vw" /></Reveal>}
      </section>

      {p.video && (
        <figure className="film" id="video">
          <video src={p.video.src} controls playsInline preload="metadata" aria-label={p.video.about} />
          <figcaption>{p.video.about}</figcaption>
        </figure>
      )}

      {p.demo && <Demo kind={p.demo} />}

      {p.shots.length > 1 && (
        <div className="gallery" id="screenshots">
          {p.shots.slice(1).map((s) => (
            <Reveal key={s.src} className="frame"><Image src={s.src} alt={s.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 50vw" /></Reveal>
          ))}
        </div>
      )}

      {p.decisions.length > 0 && (
        <div className="decisions" id="decisions">
          <h2>Decisions worth explaining</h2>
          <dl>{p.decisions.map((d) => <Reveal key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></Reveal>)}</dl>
        </div>
      )}

      <div className="pair">
        {p.challenges.length > 0 && <Reveal id="challenges"><h2>What was hard</h2><ul className="plain">{p.challenges.map((x) => <li key={x}>{x}</li>)}</ul></Reveal>}
        <Reveal delay={80}>
          {p.results.length > 0 && <div id="results"><h2>Where it stands</h2><ul className="plain">{p.results.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {p.next.length > 0 && <div id="next-steps" className={p.results.length ? "spaced" : undefined}><h2>What I would do next</h2><ul className="plain">{p.next.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        </Reveal>
      </div>

      <div className="pair made">
        <div id="built-with">
          <h2>Built with</h2>
          <ul>{p.stack.map((t) => <li key={t}><Link href={`/projects?tech=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>
        </div>
        {p.role && <div id="role"><h2>My part</h2><p>{p.role}</p></div>}
      </div>

      <Link className="next" href={`/projects/${next.id}`}><span>Next project</span><strong>{next.name}</strong></Link>
    </article>
  );
}
