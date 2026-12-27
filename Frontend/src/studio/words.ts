import type { Content } from "@/lib/content/schema";
import { get, same } from "./paths";

/**
 * What every field is called, and what to say about it. The fields, the list of problems and the list of changes
 * all read this, so a thing has one name everywhere. A star stands for any number.
 */
const WORDS: Record<string, [label: string, help?: string]> = {
  "profile": ["Profile"],
  "profile.name": ["Name", "In the browser tab, in search results and at the foot of every page."],
  "profile.fullName": ["Full name"],
  "profile.headline": ["Headline", "The large words the home page opens with."],
  "profile.intro": ["Introduction", "Under the headline."],
  "profile.description": ["Description for search engines", "Shown under the link in search results and when the site is shared."],
  "profile.roles": ["Roles", "One per line. In the browser tab and in search results."],
  "profile.location": ["Location"],
  "profile.photo.src": ["Photo", "Under the About text."],
  "profile.photo.alt": ["What the photo shows", "Read aloud to people who cannot see it."],
  "profile.share.src": ["Picture for shared links", "Appears when someone posts a link to the site. The one that came with the site has the headline and the introduction drawn into it, so replace it when those change. 1200 by 630 fits best."],
  "profile.share.alt": ["What that picture shows"],
  "profile.email": ["Email address", "Public. Messages from the contact form are kept separately."],
  "profile.github": ["GitHub"],
  "profile.linkedin": ["LinkedIn"],
  "profile.leetcode": ["LeetCode"],
  "profile.resume": ["Résumé"],
  "profile.aboutTitle": ["Heading"],
  "profile.aboutLead": ["First sentence", "Set larger than the rest."],
  "profile.about": ["Text", "Leave an empty line between paragraphs."],

  "education": ["Education"],
  "education.*.when": ["When"], "education.*.school": ["School"], "education.*.degree": ["Degree"], "education.*.extra": ["Result or details"],
  "experience": ["Experience"],
  "experience.*.role": ["Role"], "experience.*.org": ["Company or organisation"], "experience.*.when": ["When"], "experience.*.text": ["What you did"],
  "leadership": ["Leadership"],
  "leadership.*.role": ["Role"], "leadership.*.org": ["Club or organisation"], "leadership.*.text": ["What you did"],
  "achievements": ["Hackathons and contests"],
  "achievements.*.place": ["Result", "Set large, such as “1st place”."], "achievements.*.title": ["Event"], "achievements.*.date": ["Date"], "achievements.*.text": ["What it was for"],
  "achievements.*.link": ["Page that confirms it"], "achievements.*.file": ["Certificate"],
  "certifications": ["Certifications"],
  "certifications.*.title": ["Name of the certificate"], "certifications.*.issuer": ["Issued by"], "certifications.*.date": ["Date"],
  "certifications.*.link": ["Page that confirms it"], "certifications.*.file": ["Certificate"],

  "projects": ["Projects"],
  "projects.*.id": ["Address", "The end of its link on the site. It cannot change once the project has been published, because shared links would break."],
  "projects.*.name": ["Name"],
  "projects.*.summary": ["Summary", "One sentence. Under its name everywhere, and in search results."],
  "projects.*.say": ["How Mini Harshith introduces it", "One full sentence he can say aloud. Without it he reads the summary."],
  "projects.*.talk": ["What he says about it", "Two or three spoken sentences, for the wall and the case study. New words need a new recording: until there is one, he says them without a sound."],
  "projects.*.aliases": ["Other names people may use", "One per line, including how it may be misheard. The guide listens for them, the pages do not show them."],
  "projects.*.tags": ["Types", "One per line, such as “AI”. Visitors can filter by them."],
  "projects.*.stack": ["Technologies", "One per line. Visitors can filter by them."],
  "projects.*.standalone": ["Standalone case study", "Give this project its own page without adding it to the wall."],
  "projects.*.featured": ["Featured", "Hangs on the wall of the home page and has a case study."],
  "projects.*.colour": ["Colour of the light", "The room takes on this colour while the project is shown on the home page."],
  "projects.*.archived": ["Archived", "Taken off the site and kept here."],
  "projects.*.code": ["Code", "The address of its repository, if it is public."],
  "projects.*.live": ["Live site", "Where it can be used."],
  "projects.*.note": ["Note under the first screenshot", "For anything a visitor should know, such as that the data shown is made up."],
  "projects.*.role": ["Your part in one sentence", "For the guide, and for the page while the list above is empty."],
  "projects.*.overview": ["What it is"],
  "projects.*.overview.what": ["What it does", "Two or three sentences for someone who has never heard of it."],
  "projects.*.overview.who": ["Who it is for"],
  "projects.*.overview.why": ["Why you built it"],
  "projects.*.problem": ["The problem"],
  "projects.*.background": ["More about the problem", "Who has it, why it matters, what is missing today."],
  "projects.*.background.*.title": ["Point"], "projects.*.background.*.text": ["Explanation"],
  "projects.*.solution": ["The solution"],
  "projects.*.features": ["What it does", "One per line."],
  "projects.*.steps": ["How it works, step by step"],
  "projects.*.steps.*.title": ["Step"], "projects.*.steps.*.text": ["What happens"],
  "projects.*.decisions": ["Decisions worth explaining"],
  "projects.*.decisions.*.title": ["Decision"], "projects.*.decisions.*.text": ["Why"],
  "projects.*.challenges": ["What was hard", "Only what really happened."],
  "projects.*.challenges.*.title": ["Challenge"], "projects.*.challenges.*.text": ["How you dealt with it"],
  "projects.*.built": ["Technologies and what each one does", "Sorted by layer on the page."],
  "projects.*.built.*.layer": ["Layer"], "projects.*.built.*.name": ["Technology"], "projects.*.built.*.text": ["What it does here"],
  "projects.*.own": ["What you built yourself", "One per line."],
  "projects.*.team": ["What others on the team built", "One per line. Leave it empty if you worked alone."],
  "projects.*.results": ["Where it stands", "One per line. Only results that can be shown."],
  "projects.*.next": ["What you would do next", "One per line."],
  "projects.*.shots": ["Screenshots"],
  "projects.*.shots.*.src": ["Picture"], "projects.*.shots.*.alt": ["What it shows", "Read aloud to people who cannot see it."],
  "projects.*.plan": ["Architecture drawing"],
  "projects.*.plan.parts": ["Parts"],
  "projects.*.plan.parts.*.id": ["Address"], "projects.*.plan.parts.*.name": ["Name"], "projects.*.plan.parts.*.kind": ["What it is", "Decides its shape in the drawing."],
  "projects.*.plan.parts.*.tech": ["Technology", "Under its name."], "projects.*.plan.parts.*.text": ["What it does", "Opens when somebody presses the part."],
  "projects.*.plan.parts.*.file": ["Where its code is", "From the top of the repository, such as backend/app/main.py. Becomes a link if the code is public."],
  "projects.*.plan.parts.*.at": ["Place in the drawing", "Press a free place to move it there. On phones the parts stand two by two in the same order."],
  "projects.*.plan.parts.*.planned": ["Not connected yet", "Drawn with a broken line, so that nobody takes it for finished."],
  "projects.*.plan.links": ["Connections"],
  "projects.*.plan.links.*.from": ["From"], "projects.*.plan.links.*.to": ["To"], "projects.*.plan.links.*.text": ["What it carries", "A few words, such as “Requests with the token”."],
  "projects.*.plan.links.*.planned": ["Not connected yet"],
  "projects.*.plan.flows": ["Requests to follow", "The way a request takes, step by step. Each one becomes a button above the drawing."],
  "projects.*.plan.flows.*.name": ["Name of the button"], "projects.*.plan.flows.*.steps": ["Steps"],
  "projects.*.plan.flows.*.steps.*.from": ["From"], "projects.*.plan.flows.*.steps.*.to": ["Which way", "Every connection can be taken in both directions."], "projects.*.plan.flows.*.steps.*.text": ["What happens"],
  "projects.*.diagram": ["Architecture as a picture"],
  "projects.*.diagram.src": ["Architecture as a picture", "Instead of a drawing, or below it. Shown on white."], "projects.*.diagram.alt": ["What the diagram shows", "Read aloud to people who cannot see it."],
  "projects.*.video": ["Video"],
  "projects.*.video.src": ["Video", "MP4 or WebM, up to 50 MB. A minute at 1080p is usually enough."], "projects.*.video.about": ["What the video shows"],
  "projects.*.demo": ["Working demo", "A small piece of the project that runs on its page. New ones have to be written in code."],

  "skills": ["Skills"],
  "skills.*.id": ["Address"], "skills.*.name": ["Name"], "skills.*.group": ["Group"], "skills.*.about": ["What you use it for"],
  "skills.*.used": ["Where you used it"],
  "skills.*.used.*.project": ["Project"], "skills.*.used.*.how": ["How"],
  "skills.*.related": ["Goes with"],
  "skills.*.aliases": ["Other names people may use", "One per line. The guide listens for them."],
  "skills.*.icon": ["Icon", "Only needed for a technology without a built-in logo. A simple shape on a transparent background works best."],

  "sections": ["Sections"],
  "sections.*.label": ["Name in the menu"], "sections.*.title": ["Heading"], "sections.*.accent": ["Second line of the heading"],
  "sections.*.shown": ["Show on the site"], "sections.*.menu": ["Link in the menu"],
  "site": ["Website"],
  "site.accent": ["Accent colour", "Buttons, links and marks all over the site."],
  "site.character": ["Mini Harshith", "He comes out when a visitor opens his window. Visitors can also hide him for themselves."],
  "site.guide": ["AI guide", "The “Ask me” button and its window."],
  "site.counting": ["Count visits", "Totals only. Nothing about who the visitor is, and nothing they typed or said."],
  "site.visitors": ["Show the number of visitors on the site", "At the foot of every page: “1,204 visitors so far”. Everybody is counted once, however often they come."],

  "guide": ["Guide"],
  "guide.greeting": ["First words in his window"],
  "guide.tone": ["Personality", "How he should sound. Only the language model reads this, and it is never sent to visitors."],
  "guide.service.text": ["Language model for hard questions", "Used only when his own rules are unsure. Costs a little for each question."],
  "guide.service.voice": ["Live voice calls", "Without it he uses the browser’s own speech. Costs a little for each call."],
  "guide.tools": ["What he may do on the page"],
  "guide.suggestions": ["Questions to start with", "One per line. Shown as buttons when his window opens."],
  "guide.facts": ["Approved answers"],
  "guide.facts.*.question": ["Question"], "guide.facts.*.also": ["Other ways to ask it", "One per line."], "guide.facts.*.answer": ["Answer"],
  "guide.quickTour": ["Quick tour"], "guide.fullTour": ["Full tour"],
  "guide.quickTour.*.section": ["Section"], "guide.quickTour.*.project": ["Project"], "guide.quickTour.*.say": ["What he says there"],
  "guide.fullTour.*.section": ["Section"], "guide.fullTour.*.project": ["Project"], "guide.fullTour.*.say": ["What he says there"],

  "voice": ["Voice"],
  "voice.on": ["Let him talk", "Visitors can press a button to hear him. He never starts by himself."],
  "voice.speaker": ["Voice"],
  "voice.note": ["Note beside the controls", "So that nobody takes an AI voice for yours."],
  "voice.lines": ["What he says", "One or two spoken sentences for each place. New words need a new recording: until there is one, he says them without a sound."],
  "voice.lines.home": ["At the start"], "voice.lines.about": ["In About"], "voice.lines.stack": ["At the skills"], "voice.lines.education": ["At the education"],
  "voice.lines.experience": ["At the work experience"], "voice.lines.leadership": ["At the leadership roles"], "voice.lines.achievements": ["At the hackathons"],
  "voice.lines.certifications": ["At the certifications"], "voice.lines.work": ["At the projects"], "voice.lines.questions": ["At the question jar"], "voice.lines.thanks": ["After a question has gone into the jar"], "voice.lines.contact": ["At the end"],
  "voice.own": ["Your own recordings"], "voice.own.*.key": ["Wording"], "voice.own.*.src": ["Recording"],

  "avatar": ["Mini Harshith"],
  "avatar.colours": ["Colours"], "avatar.hair": ["Hair"], "avatar.lift": ["Height of the quiff"], "avatar.sweep": ["Sweep to the side"],
  "avatar.beard": ["Beard"], "avatar.top": ["Top"], "avatar.extras": ["What he wears and carries"], "avatar.head": ["Size of his head"],
  "avatar.expression": ["Resting face"], "avatar.size": ["Size on the page"], "avatar.energy": ["Energy", "How often he finds something to do by himself."],
  "avatar.pastimes": ["What he does when nobody needs him", "None is fine too: he then stands and looks around."], "avatar.greeting": ["What he says when he arrives", "Only while the guide is switched off. With it, the guide’s first words are said instead."],
  "avatar.face": ["Picture on his button"],
};

const pattern = (at: string) => at.replace(/\.\d+(?=\.|$)/g, ".*");
export const hasWords = (at: string) => pattern(at) in WORDS;
export const wordsFor = (at: string) => {
  const [label, help] = WORDS[pattern(at)] ?? [at.split(".").at(-1)!.replace(/^./, (c) => c.toUpperCase())];
  return { label, help };
};

const SINGLE: Record<string, string> = { shots: "Screenshot", steps: "Step", background: "Point", challenges: "Challenge", built: "Technology", parts: "Part", links: "Connection", flows: "Request", decisions: "Decision", used: "Use", quickTour: "Stop", fullTour: "Stop", facts: "Answer" };
/** What a row is called: by its own name where it has one. */
export function nameOf(item: unknown, list: string, i: number) {
  const v = (item ?? {}) as Record<string, unknown>;
  const own = [v.name, v.title, v.label, v.role, v.school, v.question].find((x) => typeof x === "string" && x.trim());
  return own ? String(own) : `${SINGLE[list] ?? "Item"} ${i + 1}`;
}

/** A place in words: "Maarg, Screenshot 2, What it shows". */
export function placeOf(root: unknown, at: string) {
  const keys = at.split("."), out: { word: string; item?: boolean }[] = [];
  keys.forEach((key, n) => {
    const here = keys.slice(0, n + 1).join("."), item = /^\d+$/.test(key) ? get(root, here) : undefined;
    if (item && typeof item === "object") {
      if (out.at(-2)?.item) out.pop(); // "Maarg, Screenshots, Screenshot 2" says it twice
      out.push({ word: nameOf(item, keys[n - 1], Number(key)), item: true });
    } else if (/^\d+$/.test(key)) out.push({ word: `line ${Number(key) + 1}` });
    else if (n > 0 || keys.length === 1) out.push({ word: wordsFor(here).label });
  });
  return out.map((x) => x.word).join(", ");
}

/** Which page of the Studio a place is on. */
export function pageOf(root: Content, at: string) {
  const [part, i] = at.split(".");
  if (part === "projects") return i && root.projects[Number(i)] ? `projects/${root.projects[Number(i)].id}` : "projects";
  if (at.startsWith("profile.resume")) return "resume";
  return { profile: "profile", education: "profile", experience: "profile", skills: "skills", achievements: "achievements", certifications: "achievements", leadership: "achievements", guide: "guide", avatar: "avatar", voice: "voice" }[part] ?? "website";
}

export type Change = { page: string; what: string; how: "changed" | "added" | "removed" | "moved" };
type Named = { id: string; name?: string; label?: string };

/** The fields of a part, with those of its own parts beside them: photo.src, service.text. */
const flat = (part: object) => Object.fromEntries(Object.entries(part).flatMap(([k, v]) => (
  v && typeof v === "object" && !Array.isArray(v) && k !== "colours" ? Object.entries(v).map(([n, x]) => [`${k}.${n}`, x]) : [[k, v]]
)));

/** What publishing would do, in words. */
export function changes(live: Content, draft: Content): Change[] {
  const out: Change[] = [];
  const add = (page: string, what: string, how: Change["how"] = "changed") => out.push({ page, what, how });
  const fields = (a: object, b: object, at: string, page: string, before = "") => {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) add(page, before + wordsFor(`${at}.${key}`).label);
    }
  };
  for (const key of ["profile", "avatar", "voice", "site", "guide"] as const) {
    fields(flat(live[key]), flat(draft[key]), key, key === "site" ? "website" : key);
  }
  for (const key of ["projects", "skills", "sections"] as const) {
    const a = live[key] as Named[], b = draft[key] as Named[], page = key === "sections" ? "website" : key, name = (x: Named) => x.name || x.label || "Untitled";
    for (const x of b) {
      const old = a.find((y) => y.id === x.id);
      if (!old) add(page, name(x), "added");
      else if (!same(old, x)) fields(old, x, `${key}.*`, page, `${name(x)}, `);
    }
    for (const x of a) if (!b.some((y) => y.id === x.id)) add(page, name(x), "removed");
    const kept = (list: Named[], other: Named[]) => list.map((x) => x.id).filter((id) => other.some((y) => y.id === id));
    if (!same(kept(a, b), kept(b, a))) add(page, `Order of the ${wordsFor(key).label.toLowerCase()}`, "moved");
  }
  for (const key of ["education", "experience", "leadership", "achievements", "certifications"] as const) if (!same(live[key], draft[key])) add(pageOf(draft, key), wordsFor(key).label);
  if (live.profile.resume !== draft.profile.resume) {
    const at = out.findIndex((c) => c.page === "profile" && c.what === "Résumé");
    if (at >= 0) out[at].page = "resume";
  }
  return out;
}
