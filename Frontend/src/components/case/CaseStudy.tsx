import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Demo } from "@/components/demos/Demo";
import { TechIcon } from "@/components/TechIcon";
import { VoiceListen } from "@/components/voice/buttons";
import { tintOf } from "@/lib/content/case";
import { studies } from "@/lib/content/visible";
import { LAYERS, type Content, type Project } from "@/lib/content/schema";
import { draw } from "@/lib/diagram";
import { Architecture } from "./Architecture";
import { CaseBar } from "./CaseBar";
import "./case.css";

/** One chapter. Its heading stays at the side while the text goes by. */
const Chapter = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section className="chapter" id={id}><h2>{title}</h2><div className="chapter-text">{children}</div></section>
);
const Points = ({ of }: { of: { title: string; text: string }[] }) => (
  <dl className="points">{of.map((s) => <div key={s.title}><dt>{s.title}</dt><dd>{s.text}</dd></div>)}</dl>
);
const Lines = ({ of }: { of: string[] }) => <ul className="lines-list">{of.map((x) => <li key={x}>{x}</li>)}</ul>;

/** What somebody else runs and the project relies on. The drawing of the project knows it already. */
const relied = (p: Project) => p.plan?.parts.filter((x) => x.kind === "service").map((x) => `${x.name}: ${x.tech}`) ?? [];
const planned = (p: Project) => p.plan?.parts.filter((x) => x.planned).map((x) => `${x.name}, which is written and not connected yet`) ?? [];

/**
 * The whole story of a project. It is a page of its own, and it is also what opens over the room when a project is
 * chosen there (`over`).
 */
const takeaways: Record<string, string> = {
  maarg: "A route can save kilometres and still cost more. Pricing delay alongside transport makes that trade-off visible to the dispatcher.",
  wanderly: "Constrain the places the model can choose before it writes an itinerary. A convincing place name is easy to generate and hard for a traveller to verify.",
  agrichain: "A permanent record preserves what someone entered. Trust in a shipment still depends on who scanned it at each hand-off.",
  gensathi: "Two nearby pins can describe different problems. A distance check is useful as a warning while the person filing the report makes the final call.",
  "learning-hub": "A single interview score hides what to practise. Breaking feedback into skills gives the next study session a purpose.",
  "knowledge-assistant": "Read the retrieved passages before judging the answer. If the evidence is missing, changing the prompt alone won’t recover it.",
  "campus-pocket": "A shared academic record needs different views for a parent and a student. Access checks have to follow the record through every request.",
  "campus-vehicle": "Submitting a form and approving a vehicle are separate decisions. Keeping them separate makes it clear who can change an application’s status.",
};

export function CaseStudy({ c, id, over = false }: { c: Content; id: string; over?: boolean }) {
  const all = studies(c), i = all.findIndex((x) => x.id === id), p = all[i], n = (i + 1) % all.length, next = all[n];
  const [shot, ...shots] = p.shots, services = relied(p), waiting = planned(p);
  const layers = LAYERS.map((layer) => ({ layer, list: p.built.filter((b) => b.layer === layer) })).filter((x) => x.list.length);
  const mine = p.own.length ? p.own : p.role ? [p.role] : [], who = mine.length + p.team.length + services.length > 0;
  const chapters = ([
    ["overview", "Overview", p.overview], ["problem", "Problem", p.problem], ["approach", "Solution", p.solution],
    ["architecture", "Architecture", p.plan ?? p.diagram], ["demo", "Try the idea", p.demo], ["built-with", "Built with", layers.length + p.stack.length],
    ["challenges", "Challenges", p.challenges.length], ["decisions", "Decisions", p.decisions.length], ["results", "Status", p.results.length + p.next.length], ["learning", "Learning", !!takeaways[p.id]], ["role", "My part", who],
  ] as const).filter(([, , there]) => there).map(([at, label]) => ({ id: at, label }));
  const bar = <CaseBar chapters={chapters} name={p.name} live={p.live} code={p.code} over={over} />;

  return (
    <article className="case" style={{ "--tint": tintOf(p, i) } as CSSProperties}>
      {over && bar}
      <header className="case-top" data-shot={shot ? "" : undefined}>
        <h1>{p.name}</h1>
        <div className="case-label">
          <p className="lead">{p.summary}</p>
          <div className="links">
            {p.live && <a className="btn solid" href={p.live}>Open live site <ArrowUpRight size={17} aria-hidden /></a>}
            {p.code && <a className={p.live ? "btn" : "btn solid"} href={p.code}>View code <ArrowUpRight size={17} aria-hidden /></a>}
            {c.voice.on && p.talk && <VoiceListen project={p.id} />}
            {c.site.guide && <a className="btn" href="#overview" data-ask="">Ask his AI guide</a>}
          </div>
          <p className="category">{p.tags.map((t) => <Link key={t} href={`/projects?type=${encodeURIComponent(t)}`}>{t}</Link>)}</p>
        </div>
        {!shot && p.plan && (
          <ol className="case-path" aria-label="System components">
            {p.plan.parts.slice(0, 4).map(part => (
              <li key={part.id}><strong>{part.name}</strong><span>{part.tech}</span></li>
            ))}
          </ol>
        )}
        {shot && (
          <figure className="case-shot">
            <Image unoptimized={shot.src.startsWith("/work/")} src={shot.src} alt={shot.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 60vw" loading="eager" fetchPriority="high" />
            {p.note && <figcaption>{p.note}</figcaption>}
          </figure>
        )}
      </header>
      {!over && bar}

      <div className="paper light">
        {!shot && p.note && <p className="case-note">{p.note}</p>}
        {p.overview && (
          <Chapter id="overview" title="What it is">
            <p className="lead">{p.overview.what}</p>
            <Points of={[["Who it is for", p.overview.who], ["Why I built it", p.overview.why]].flatMap(([title, text]) => (title && text ? [{ title, text }] : []))} />
          </Chapter>
        )}
        {p.problem && <Chapter id="problem" title="The problem"><p className="lead">{p.problem}</p>{p.background.length > 0 && <Points of={p.background} />}</Chapter>}
        {p.solution && (
          <Chapter id="approach" title="The solution">
            <p className="lead">{p.solution}</p>
            {p.features.length > 0 && <div id="features"><h3>What it does</h3><Lines of={p.features} /></div>}
            {p.steps.length > 0 && <div id="how-it-works"><h3>How it works, step by step</h3><ol className="steps">{p.steps.map((s) => <li key={s.title}><strong>{s.title}</strong><p>{s.text}</p></li>)}</ol></div>}
          </Chapter>
        )}
        {(shots.length > 0 || p.video) && (
          <div className="case-shots" id="screenshots">
            {shots.map((s) => <Image key={s.src} unoptimized={s.src.startsWith("/work/")} src={s.src} alt={s.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 50vw" />)}
            {p.video && <figure id="video"><video src={p.video.src} controls playsInline preload="metadata" aria-label={p.video.about} /><figcaption>{p.video.about}</figcaption></figure>}
          </div>
        )}
      </div>

      {(p.plan || p.diagram) && (
        <section className="case-plan" id="architecture">
          <h2>How it is built</h2>
          {p.plan && <Architecture id={p.id} name={p.name} plan={p.plan} wide={draw(p.plan, "wide")} tall={draw(p.plan, "tall")} code={p.code} />}
          {p.diagram && <Image className="case-drawing" src={p.diagram.src} alt={p.diagram.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 90vw" />}
        </section>
      )}

      {p.demo && <Demo kind={p.demo} />}

      <div className="paper light">
        <Chapter id="built-with" title="Built with">
          {layers.length ? (
            <div className="layers">
              {layers.map(({ layer, list }) => (
                <div key={layer}>
                  <h3>{layer}</h3>
                  <ul>
                    {list.map((b) => (
                      <li key={b.name}>
                        <TechIcon name={b.name} />
                        <strong>{p.stack.includes(b.name) ? <Link href={`/projects?tech=${encodeURIComponent(b.name)}`}>{b.name}</Link> : b.name}</strong>
                        <span>{b.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : <ul className="plain-stack">{p.stack.map((t) => <li key={t}><Link href={`/projects?tech=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>}
        </Chapter>
        {p.challenges.length > 0 && <Chapter id="challenges" title="What was hard"><Points of={p.challenges} /></Chapter>}
        {p.decisions.length > 0 && <Chapter id="decisions" title="Decisions worth explaining"><Points of={p.decisions} /></Chapter>}
        {p.results.length + p.next.length > 0 && (
          <Chapter id="results" title="Where it stands">
            <div className="halves">
              {p.results.length > 0 && <div><h3>Now</h3><Lines of={p.results} /></div>}
              {p.next.length > 0 && <div id="next-steps"><h3>What I would do next</h3><Lines of={p.next} /></div>}
            </div>
          </Chapter>
        )}
        {takeaways[p.id] && <Chapter id="learning" title="What I learned"><p className="lead">{takeaways[p.id]}</p></Chapter>}
        {who && (
          <Chapter id="role" title={mine.length ? "My part" : "What it relies on"}>
            <div className="halves">
              {mine.length > 0 && <div><h3>What I built</h3><Lines of={mine} /></div>}
              {p.team.length > 0 && <div><h3>What the team built</h3><Lines of={p.team} /></div>}
              {services.length > 0 && <div><h3>What others run for it</h3><Lines of={services} /></div>}
              {waiting.length > 0 && <div><h3>Planned</h3><Lines of={waiting} /></div>}
            </div>
          </Chapter>
        )}
      </div>

      {next.id !== p.id && <NextProject p={next} tint={tintOf(next, n)} over={over} />}
    </article>
  );
}

/** Over the room it takes the place of this one, so that closing it leads back to the room. On a page of its own it is an ordinary link. */
function NextProject({ p, tint, over }: { p: Project; tint: string; over: boolean }) {
  const inside = <><span>Next project</span><strong>{p.name}</strong><em>{p.summary}</em></>;
  const all = { className: "case-next", href: `/projects/${p.id}`, style: { "--tint": tint } as CSSProperties };
  // A soft change of page would open the next one over this one.
  return over ? <Link {...all} replace scroll={false}>{inside}</Link> : <a {...all}>{inside}</a>;
}
