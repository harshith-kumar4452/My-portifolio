"use client";

import { useDeferredValue, useMemo, useState } from "react";
import type { Content } from "@/lib/content/schema";
import { createGuide } from "@/lib/guide/think";
import { receipt, TOOL_NAMES, type ToolName } from "@/lib/guide/tools";
import { tryModel } from "@/lib/studio/actions";
import { Area, Choice, Group, Lines, Rows, Several, Switch } from "../fields";
import { Go } from "../Shell";
import { call, useStudio } from "../store";
import { Hidden } from "./Hidden";

const MAY: Record<ToolName, string> = {
  navigate_to_section: "Go to a section", find_projects: "Show projects of one kind", show_project: "Point at a project", explain_project: "Open a case study",
  show_skill: "Open a skill", show_achievements: "Go to the achievements", show_certifications: "Go to the certifications", open_resume: "Open the résumé",
  show_contact: "Go to the contact form", start_guided_tour: "Lead the full tour", start_quick_tour: "Lead the quick tour", highlight_element: "Point at part of a page",
  trigger_character_animation: "Dance, wave or play when asked",
};
const RECRUITER = [
  "Show me his best AI projects", "Is he available for an internship?", "What experience does he have with Python?", "Walk me through Maarg", "What has he won?", "What is he weakest at?", "Can I see his résumé?", "What is his salary expectation?",
];

type Model = { text: string; calls: string[] } | { error: string } | "waiting";

/** Asks the draft, not the published site, so a change can be heard before anyone else hears it. */
function TryHim() {
  const s = useStudio(), { draft, problems } = s, paid = s.start.key && draft.guide.service.text;
  const [typed, setTyped] = useState(""), [question, setQuestion] = useState(""), [model, setModel] = useState<{ question: string; of: Content; said: Model } | null>(null);
  const seen = useDeferredValue(useMemo<Content>(() => ({ ...draft, sections: draft.sections.filter((x) => x.shown), projects: draft.projects.filter((p) => !p.archived) }), [draft]));
  const fine = !problems.size;
  // The answer follows the draft: change an approved answer above, and this is what he says now.
  const rules = useMemo(() => (question && fine ? createGuide(seen, { text: paid }).think(question, {}) : null), [question, seen, fine, paid]);
  if (!fine) return <p className="aside">He can be tried once the draft has nothing left to fix. See the <Go to="">Overview</Go>.</p>;

  const ask = (q: string) => { if (q.trim()) { setTyped(""); setQuestion(q.trim()); setModel(null); } };
  const askModel = async () => {
    const put = (said: Model) => setModel({ question, of: draft, said });
    put("waiting");
    const r = await call(tryModel(draft, question));
    put(r.ok ? { text: r.text, calls: r.calls } : { error: r.error });
  };
  const did = rules?.calls.flatMap((c) => receipt(c, seen) ?? []) ?? [], said = model?.question === question && model.of === draft ? model.said : null;
  return (
    <div className="try">
      <form className="beside" onSubmit={(e) => { e.preventDefault(); ask(typed); }}>
        <input value={typed} maxLength={400} aria-label="Ask him" placeholder="Ask him what a recruiter would" onChange={(e) => setTyped(e.target.value)} />
        <button className="button">Ask</button>
      </form>
      <div className="several">{RECRUITER.map((q) => <button key={q} type="button" onClick={() => ask(q)}>{q}</button>)}</div>
      {rules && (
        <div className="heard" aria-live="polite">
          <p className="asked">{question}</p>
          <p>{rules.text || "He carries this out without a word."}</p>
          {did.length > 0 && <p className="help">On the page: {did.join(", ")}.</p>}
          {rules.links.length > 0 && <p className="help">He offers: {rules.links.map((l) => l.label).join(", ")}.</p>}
          <p className="help">
            {rules.sure ? "His own rules are sure of this answer, so it costs nothing." : paid ? "His own rules are not sure, so a visitor would hear the language model instead." : "His own rules are not sure. Add an approved answer above if this will come up."}
          </p>
          {paid && !said && <button type="button" className="button" onClick={() => void askModel()}>Ask the language model too</button>}
          {said === "waiting" && <p className="help">Asking.</p>}
          {said && said !== "waiting" && ("error" in said ? <p className="bad">{said.error}</p> : (
            <div className="model"><p>{said.text}</p>{said.calls.length > 0 && <p className="help">On the page: {said.calls.join(", ")}.</p>}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Guide() {
  const s = useStudio(), { sections, projects } = s.draft;
  const stops = { sections: sections.filter((x) => x.shown).map((x) => ({ value: x.id, label: x.label })), projects: projects.filter((p) => !p.archived).map((p) => ({ value: p.id, label: p.name })) };
  const tour = (name: "quickTour" | "fullTour", max: number) => (
    <Rows key={name} at={`guide.${name}`} add="Add a stop" max={max} blank={{ section: "work", say: "" }} sub={(t: Content["guide"]["quickTour"][number]) => t.say}>
      {(at) => <><Choice at={`${at}.section`} options={stops.sections} /><Choice at={`${at}.project`} none="The section itself" options={stops.projects} /><Area at={`${at}.say`} /></>}
    </Rows>
  );
  return (
    <>
      {!s.draft.site.guide && <p className="aside">The guide is switched off under <Go to="website" at="site.guide">Website</Go>.</p>}
      <Group title="His words" text="What he knows comes from the other pages here, as published. Nothing has to be taught twice.">
        <Area at="guide.greeting" rows={2} />
        <Lines at="guide.suggestions" />
        <Area at="guide.tone" rows={4} />
      </Group>
      <Group title="Approved answers" text="For questions the pages do not answer. He uses them word for word, and never says more than they do.">
        <Rows at="guide.facts" quiet add="Add an answer" max={60} blank={{ question: "", also: [], answer: "" }} sub={(f: Content["guide"]["facts"][number]) => f.answer}>
          {(at) => <><Area at={`${at}.question`} rows={1} /><Lines at={`${at}.also`} rows={3} /><Area at={`${at}.answer`} /></>}
        </Rows>
      </Group>
      <Group title="Tours" text="Stops in order. He goes there, points, and says the line.">
        <Hidden id="work" />
        {tour("quickTour", 8)}
        {tour("fullTour", 14)}
      </Group>
      <Group title="What he may do" text="Anything that is off is refused, whoever asks: his rules, the language model or the voice.">
        <Several at="guide.tools" options={TOOL_NAMES.map((value) => ({ value, label: MAY[value] }))} />
      </Group>
      <Group title="Paid services" text={s.start.key ? "The server has an OpenAI key. The daily limits are set with GUIDE_DAILY_LIMIT and GUIDE_DAILY_CALLS." : "There is no OpenAI key on the server, so both are off whatever is chosen here. Answers cost nothing."}>
        <Switch at="guide.service.text" />
        <Switch at="guide.service.voice" />
      </Group>
      <Group title="Try him" text="Asks the draft on this screen. Visitors still hear the published site.">
        <TryHim />
      </Group>
    </>
  );
}
