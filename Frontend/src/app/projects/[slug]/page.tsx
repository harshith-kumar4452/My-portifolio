import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flow, MaargGraph } from "@/components/Diagrams";
import { Reveal } from "@/components/Motion";
import { PROJECTS } from "@/lib/data";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => PROJECTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((x) => x.slug === slug);
  if (!p) return {};
  const images = [p.shots[0]?.src ?? "/opengraph-image.jpg"];
  return {
    title: `${p.name} case study`,
    description: p.summary,
    alternates: { canonical: `/projects/${slug}` },
    openGraph: { title: `${p.name} case study`, description: p.summary, url: `/projects/${slug}`, images },
  };
}

export default async function CaseStudy({ params }: Props) {
  const { slug } = await params;
  const i = PROJECTS.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const p = PROJECTS[i];
  const next = PROJECTS[(i + 1) % PROJECTS.length];

  return (
    <article className="case">
      <header>
        <p className="category">{p.category}</p>
        <h1>{p.name}</h1>
        <p className="summary">{p.summary}</p>
        <div className="links">
          {p.live && <a className="btn solid" href={p.live}>Open live site <ArrowUpRight size={17} aria-hidden /></a>}
          {p.code && <a className="btn" href={p.code}>View code <ArrowUpRight size={17} aria-hidden /></a>}
        </div>
      </header>

      {p.shots[0] && (
        <div className="frame hero-shot">
          <Image src={p.shots[0].src} alt={p.shots[0].alt} width={1440} height={900} sizes="100vw" loading="eager" fetchPriority="high" />
        </div>
      )}
      {p.note && <p className="note">{p.note}</p>}

      <div className="pair">
        <Reveal><h2>The problem</h2><p>{p.problem}</p></Reveal>
        <Reveal delay={80}><h2>The approach</h2><p>{p.solution}</p></Reveal>
      </div>

      <section className="how light">
        <h2>How it works</h2>
        {p.slug === "maarg" && <MaargGraph />}
        <Flow steps={p.architecture} />
      </section>

      {p.shots.length > 1 && (
        <div className="gallery">
          {p.shots.slice(1).map((s) => (
            <Reveal key={s.src} className="frame"><Image src={s.src} alt={s.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 50vw" /></Reveal>
          ))}
        </div>
      )}

      <div className="pair">
        <Reveal><h2>What was hard</h2><ul className="plain">{p.challenges.map((c) => <li key={c}>{c}</li>)}</ul></Reveal>
        <Reveal delay={80}>
          <h2>Built with</h2>
          <p>{p.stack.join(", ")}</p>
          {p.role && <><h2 className="spaced">My part</h2><p>{p.role}</p></>}
        </Reveal>
      </div>

      <Link className="next" href={`/projects/${next.slug}`}><span>Next project</span><strong>{next.name}</strong></Link>
    </article>
  );
}
