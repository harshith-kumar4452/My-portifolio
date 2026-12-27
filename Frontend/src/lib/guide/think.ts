import type { Content, Project, SectionId, Skill } from "@/lib/content/schema";
import { ranker, terms } from "@/lib/search";
import { checkCall, type Call, type Move } from "./tools";
import { capital, count, finder, howMany, list, plain, tidy } from "./words";

/**
 * How the guide answers without a language model. Plain rules over the published content: instant, free, private to
 * the visitor's browser, and unable to say anything that is not on the site. Where the rules are unsure they say so,
 * and only then is a language model asked, if the owner has set one up.
 */
export const FACETS = ["problem", "how", "architecture", "features", "stack", "role", "decisions", "challenges", "results", "next", "demo", "live", "code", "shots"] as const;
export type Facet = (typeof FACETS)[number];
export type Link = { label: string; href: string };
export type Topic = { project?: string; facet?: Facet; skill?: string; listed?: string[] };
export type Control = "stop" | "voice-on" | "voice-off" | "next" | "back" | "pause" | "resume" | "end" | "repeat" | "close" | "up" | "down";
export type Reply = {
  text: string;
  calls: Call[];
  /** Questions to offer afterwards. */
  next: string[];
  links: Link[];
  sure: boolean;
  topic?: Topic;
  control?: Control;
  /** A question to write on the paper for the jar, so that they only have to drop it in. */
  paper?: string;
};
export type Context = {
  /** The project whose case study is open. */
  page?: string;
  /** What is in front of the visitor now. */
  project?: string;
  section?: string;
  touring?: boolean;
  /** Why he cannot move, if he cannot: hidden by the visitor, or only a picture on this device. */
  absent?: "hidden" | "still" | "off";
  /** What the last answer was about, and what it offered. */
  topic?: Topic;
  offered?: string[];
  asked?: string[];
  /** The last question he had no answer to. */
  unanswered?: string;
};

/** Too common to say anything about which passage is wanted. */
const COMMON = new Set(("a about actually all also am an and any anything are as at be been being build built but by can case could create created detail details develop developed did do does doing done " +
  "each explain for from get give go good had harshith has have he hello her here hey hi him his how i idea if in into is it its just kind know learn learning like look made make many maybe me mean mini more most much my need no not now of ok " +
  "okay on one or other our out part please portfolio project projects quite really s say see share she should show site so some someone something study talk tell than that the their them then there these they thing things " +
  "this those to too under up us use used uses using very want was way we website well were what when where which while who whole why will with work worked working works would yes you your").split(" "));

const CONTROLS: [Control, RegExp][] = [
  ["end", /^(end|exit|quit|leave|finish|stop|cancel) (the |this )?tour$/],
  ["stop", /^(stop( (talking|speaking|it|that|now))?|(be |keep )?quiet|shut up|silence|hush|enough|never ?mind|cancel)$/],
  ["voice-off", /^(turn|switch) (off|down) (the |your )?(voice|sound|audio)$|^(voice|sound) off$|^mute( yourself)?$/],
  ["voice-on", /^(turn|switch) on (the |your )?(voice|sound|audio)$|^(voice|sound) on$|^unmute( yourself)?$|^(speak|talk) (to me|aloud|out loud)$|^read (it|that|this) (aloud|out loud|to me)$/],
  ["repeat", /^(repeat( that| it)?|(can you )?say (that|it) again|again|pardon|come again|what did you say)$/],
  ["close", /^(close|close (this|it|the chat|the panel|the guide)|go away|minimi[sz]e|hide( yourself)?)$/],
  ["down", /^(scroll|go|page|move) down( a (bit|little)| more)?$/],
  ["up", /^(scroll|go|page|move) up( a (bit|little)| more)?$/],
];
const TOUR_CONTROLS: [Control, RegExp][] = [
  ["pause", /^(pause|wait|hold on|hang on|one (second|moment|minute))( the tour)?$/],
  ["resume", /^(resume|continue|carry on|go on|keep going|unpause|start again)( the tour)?$/],
  ["next", /^(next( (stop|one))?|skip( (this|it|ahead|this one))?|go (ahead|forward)|move on|ok|okay|yes)$/],
  ["back", /^(back|go back|previous( (stop|one))?)$/],
];

/** First match wins, so the narrow questions come before the broad ones. */
const ASKS: [Facet, RegExp][] = [
  ["problem", /\bwhy (did|does|has) (he|harshith) (build|built|make|made|create|created|start|work)|\bwhat (problem|issue|need)|\b(problem|purpose|solve|solves|solved|solving|motivation|goal|aim|the idea|the point|who is it for)\b(?!.*\b(face|faced)\b)/],
  ["code", /\b(source|repo|repos|repository|codebase|open source)\b|\bcode\b|\bgithub\b/],
  ["shots", /\b(screenshots?|screens|pictures?|photos of|images?|looks? like)\b/],
  ["role", /\b(roles?|contribut\w*|responsib\w*|personally|alone|himself|solo|team|teammates?|collaborat\w*|who (built|made|wrote|developed|created|worked))\b|\b(his|harshith) part\b|\bwhat did (he|harshith) (actually |really )?do\b/],
  ["challenges", /\b(hard|harder|hardest|difficult\w*|challeng\w*|struggl\w*|obstacles?|tricky|toughest|tough|problems?)\b/],
  ["decisions", /\b(decisions?|decide|decided|trade ?offs?|design choices?|rationale|instead)\b|\bwhy\b/],
  ["next", /\b(next|future|improve\w*|plans?|missing|limitations?|unfinished|weakness\w*|left to do|to do)\b/],
  ["results", /\b(results?|outcomes?|impact|metrics?|numbers|users|accura\w*|performance|status|stands?|finished|completed?|production|success\w*|real|compan(y|ies)|customers?|clients?|prototype|tests?|tested|how (well|good))\b/],
  ["stack", /\b(stack|technolog(y|ies)|tech|tools?|frameworks?|librar(y|ies)|languages?|database|written in|(built|made|created|developed) (with|using|in|on))\b|\bwhat (does|did|do|is) \w* ?\w* ?(use|uses|used|using)\b/],
  ["demo", /\b(demo|play with)\b/],
  ["live", /\b(live|deployed|hosted|online|url|link|visit|try|open|launch|run)\b/],
  ["features", /\b(features?|functional\w*|capabilit\w*|able to|can (it|i|you|users?|people|people do)|what can)\b/],
  ["architecture", /\b(architect\w*|structure\w*|system design|diagrams?|drawings?|components?|(which|what) parts|(put|fits?|fit) together)\b|\bhow (is|was) (\w+ )?(built|made|designed)$/],
  ["how", /\b(how|works?|working|pipeline|hood|steps?|flow|algorithms?|designed?|technical\w*|engineer\w*|implement\w*|internals?|deeper|in detail)\b/],
];
const ASK: Record<Facet, (name: string) => string> = {
  problem: (n) => `What problem does ${n} solve?`, how: (n) => `How does ${n} work?`, architecture: (n) => `Show me the architecture of ${n}`, features: (n) => `What can ${n} do?`,
  stack: (n) => `What is ${n} built with?`, role: (n) => `What was his part in ${n}?`, decisions: (n) => `What were the key decisions in ${n}?`,
  challenges: (n) => `What was hard about ${n}?`, results: (n) => `Where does ${n} stand now?`, next: (n) => `What comes next for ${n}?`,
  demo: (n) => `Show me the ${n} demo`, live: (n) => `Open ${n}`, code: (n) => `Show me the ${n} code`, shots: (n) => `Show me ${n} screenshots`,
};
/** The order a conversation about one project naturally takes. */
const STORY: Facet[] = ["how", "architecture", "decisions", "challenges", "results", "next", "stack", "live", "demo", "code"];
/** Where each kind of answer lives on a case study page. */
const PLACE: Partial<Record<Facet, string>> = {
  problem: "problem", how: "how-it-works", architecture: "architecture", features: "features", stack: "built-with", role: "role", decisions: "decisions",
  challenges: "challenges", results: "results", next: "next-steps", demo: "demo", shots: "screenshots",
};

/** Words people use for a kind of project. Only kinds that are on the site are ever offered. */
const KINDS: [string, RegExp][] = [
  ["AI", /\b(ai|a\.i|artificial intelligence|machine learning|ml|deep learning|llms?|gen ?ai|generative|intelligent|neural)\b/],
  ["Blockchain", /\b(block ?chain|crypto|web3|smart contracts?|ethereum|on chain)\b/],
  ["Mobile", /\b(mobile|android|ios|iphone|phone apps?)\b/],
  ["Data", /\b(data (science|analysis|analytics|engineering)|analytics|data projects?)\b/],
  ["Education", /\b(education(al)?|learning (app|tool|project)s?|school|students?|campus|colleges?) (projects?|apps?|websites?|tools?|platforms?)\b/],
  ["Travel", /\b(travel|trips?|tourism|tourist)\b/],
  ["Logistics", /\b(logistics?|shipping|shipments?|delivery|deliveries|parcels?|transport)\b/],
  ["Supply chain", /\b(supply chains?|agricultur\w*|farm(s|ing|ers?)?|food)\b/],
  ["Civic tech", /\b(civic|government|public service|cit(y|ies|izens?)|social good|community)\b/],
  ["Full stack", /\b(full ?stack|web|websites?|web ?apps?)\b/],
];

/** Things recruiters ask about that may not be listed, with the nearest skills that might be. */
const NEARBY: [RegExp, string[]][] = [
  [/\b(aws|amazon web services|azure|gcp|google cloud|cloud( computing)?|heroku|netlify|cloudflare)\b/, ["vercel", "firebase", "supabase"]],
  [/\b(kubernetes|k8s|terraform|ansible|jenkins|devops|ci cd|github actions)\b/, ["docker", "github", "vercel"]],
  [/\b(angular|vue(\.?js)?|svelte|jquery|nuxt|remix|gatsby|redux)\b/, ["react", "nextjs"]],
  [/\b(django|flask|spring( ?boot)?|laravel|rails|nest(\.?js)|asp\.net|\.net)\b/, ["fastapi", "express"]],
  [/\b(flutter|swift|kotlin|android|ios)\b/, ["react-native"]],
  [/\b(golang|go language|rust|ruby|php|scala|c#|matlab|julia|dart|perl|haskell|r (language|programming))\b/, ["python", "typescript"]],
  [/\b(redis|oracle|cassandra|dynamodb|mariadb|sql server|neo4j|elasticsearch|snowflake|bigquery)\b/, ["postgresql", "mongodb"]],
  [/\b(keras|opencv|computer vision|hugging ?face|transformers?|spacy|nltk|deep learning|neural networks?|cnns?|nlp|natural language processing|reinforcement learning)\b/, ["pytorch", "scikit-learn", "rag"]],
  [/\b(openai|chat ?gpt|gpt|llama|claude|mistral|llms?|language models?|gen ?ai|generative ai|langgraph|llamaindex|ai agents?|agentic|prompt engineering|vector (databases?|search)|embeddings?)\b/, ["gemini-api", "langchain", "rag"]],
  [/\b(power ?bi|tableau|excel|spark|hadoop|matplotlib|seaborn|data (analysis|analytics|visuali[sz]ation|engineering)|statistics)\b/, ["pandas", "numpy", "scikit-learn"]],
  [/\b(graphql|grpc|web ?sockets?|microservices?|system design)\b/, ["rest-apis", "fastapi"]],
  [/\b(figma|photoshop|ui ?ux|ux|graphic design|video editing)\b/, ["tailwind-css", "css"]],
  [/\b(jest|vitest|cypress|playwright|selenium|pytest|unit test(s|ing)?)\b/, ["python", "nodejs"]],
  [/\b(linux|bash|shell scripting)\b/, ["docker", "git"]],
  [/\b(data structures?|algorithms?|dsa|competitive programming)\b/, ["python", "javascript"]],
];

const GROUP_WORDS: [Skill["group"], RegExp][] = [
  ["Languages", /\b(programming |coding |computer )?languages?\b/],
  ["Databases", /\b(databases?|dbs?|storage)\b/],
  ["Frontend", /\b(front ?end|ui development|web development|web dev)\b/],
  ["Backend", /\b(back ?end|server ?side|servers?)\b/],
  ["AI and data", /\b(ai|artificial intelligence|machine learning|ml|data scien(ce|tist)|data)\b/],
  ["Tools", /\b(dev ?tools|tools|tooling)\b/],
];

const GROUP_ASK: Record<Skill["group"], string> = {
  Languages: "What languages does he know?", "AI and data": "What AI and data skills does he have?", Frontend: "What frontend skills does he have?",
  Backend: "What backend skills does he have?", Databases: "Which databases has he used?", Tools: "What tools does he use?",
};

const SECTION_WORDS: [SectionId | "home", RegExp][] = [
  ["home", /\b(home ?page|home|top|start|beginning)\b/],
  ["questions", /\b(jar|question box|paper)\b/],
  ["contact", /\b(contact|form|email)\b/],
  ["achievements", /\b(achievements?|awards?|hackathons?|prizes?|contests?)\b/],
  ["certifications", /\b(certificat\w*)\b/],
  ["leadership", /\b(leadership|clubs?|leading)\b/],
  ["education", /\b(education|studies|degrees?|college|university)\b/],
  ["experience", /\b(experience|jobs?|internships?)\b/],
  ["stack", /\b(stack|skills?|tools|technolog(y|ies)|tech)\b/],
  ["work", /\b(work|projects?|portfolio|case stud(y|ies))\b/],
  ["about", /\b(about|bio|biography|profile|background)\b/],
];

const MOVE_WORDS: [Move, RegExp, string][] = [
  ["read", /\bread (a|your|the) book\b/, "One more chapter."],
  ["music", /\b(listen to (some |your )?music|put (on )?your headphones( on)?|play (some |a )?(music|song))\b/, "This is a good one."],
  ["clap", /\b(clap|applau(d|se)|round of applause)\b/, "Bravo!"],
  ["dance", /\b(dance|dancing|dance moves?)\b/, "Watch this."],
  ["football", /\b(football|soccer|keep ?ups?|juggle|kick (a|the) ball|play)\b/, "My favourite."],
  ["jump", /\bjump\b/, "Up we go."],
  ["wave", /\b(wave|say (hi|hello))\b/, "Hello!"],
  ["celebrate", /\b(celebrate|cheer|party)\b/, "With pleasure."],
  ["thumbs-up", /\bthumbs? ?up\b/, "Done."],
  ["stretch", /\b(stretch|exercise|yoga|warm up)\b/, "Good idea."],
  ["laptop", /\b(sit down|sit|use your laptop|start coding|code something)\b/, "Back to work, then."],
];

/** Offered with an answer he does not have. The visitor's question is on the paper when they get there. */
export const JAR = "Write it down for the jar";
/** Whether a question he cannot answer is one that Harshith could. */
export const forHim = (question: string) => /\b(he|his|him|harshith|projects?|skills?|site)\b/i.test(question);

type Doc = { project?: string; facet?: Facet; section?: SectionId; say: string };

export function createGuide(c: Content, service: { text: boolean } = { text: false }) {
  const find = finder(c);
  const { profile } = c;
  const shown = new Set<string>(c.sections.map((s) => s.id));
  const featured = c.projects.filter((p) => p.featured);
  const byId = (id?: string) => c.projects.find((p) => p.id === id);
  const names = (ps: Project[], word?: string) => list(ps.map((p) => p.name), word);
  const intro = (p: Project) => p.say ?? `${p.name}: ${p.summary}`;

  // ------------------------------------------------------------ everything he could look up

  const docs: { of: Doc; text: string }[] = [];
  const add = (text: string, of: Doc) => docs.push({ of, text });
  for (const p of c.projects) {
    const own = (facet: Facet, say?: string) => say && add(say, { project: p.id, facet, say });
    add(`${p.name} ${p.summary} ${p.say ?? ""} ${p.tags.join(" ")}`, { project: p.id, say: intro(p) });
    if (p.overview) { add(p.overview.what, { project: p.id, say: p.overview.what }); if (p.overview.who) add(p.overview.who, { project: p.id, facet: "problem", say: p.overview.who }); if (p.overview.why) own("problem", p.overview.why); }
    own("problem", p.problem);
    p.background.forEach((s) => add(`${s.title} ${s.text}`, { project: p.id, facet: "problem", say: s.text }));
    own("problem", p.solution);
    p.features.forEach((t) => own("features", t));
    p.steps.forEach((s) => add(`${s.title} ${s.text}`, { project: p.id, facet: "how", say: s.text }));
    p.decisions.forEach((s) => own("decisions", `${s.title}. ${s.text}`));
    p.plan?.parts.forEach((s) => add(`${s.name} ${s.tech} ${s.text}`, { project: p.id, facet: "how", say: `${s.name}: ${s.text}` }));
    p.built.forEach((s) => add(`${s.name} ${s.text}`, { project: p.id, facet: "stack", say: `${s.name}: ${s.text}.` }));
    p.challenges.forEach((s) => own("challenges", `${s.title}. ${s.text}`));
    p.results.forEach((t) => own("results", t));
    p.next.forEach((t) => add(t, { project: p.id, facet: "next", say: `Still to do: ${t}` }));
    if (p.note) own("results", p.note);
  }
  c.leadership.forEach((l) => add(`${l.role} ${l.org} ${l.text}`, { section: "leadership", say: `${l.role}, ${l.org}. ${l.text}` }));
  c.achievements.forEach((a) => add(`${a.place} ${a.title} ${a.text} ${a.date}`, { section: "achievements", say: `${a.place} at ${a.title}, ${a.date}. ${a.text}` }));
  c.education.forEach((e) => add(`${e.school} ${e.degree} ${e.extra}`, { section: "education", say: tidy(`${e.degree}, ${e.school}. ${e.when}. ${e.extra}.`) }));
  c.experience.forEach((e) => add(`${e.role} ${e.org} ${e.text}`, { section: "experience", say: tidy(`${e.role} at ${e.org}, ${e.when}. ${e.text}`) }));
  c.certifications.forEach((e) => add(`${e.title} ${e.issuer}`, { section: "certifications", say: `${e.title}, from ${e.issuer}, ${e.date}.` }));
  profile.about.forEach((t) => add(t, { section: "about", say: `In his own words: “${t}”` }));
  c.guide.facts.forEach((f) => add(`${f.question} ${f.also.join(" ")} ${f.answer}`, { say: f.answer }));
  const search = ranker(docs, COMMON);

  // ------------------------------------------------------------ building answers

  const go = (tool: Call["tool"], value?: string) => ({ tool, value });
  const reply = (text: string, more: Partial<Omit<Reply, "calls">> & { calls?: { tool: string; value?: string }[] } = {}): Reply => ({
    next: [], links: [], sure: true, ...more, text,
    calls: (more.calls ?? []).flatMap((call) => checkCall(call, c) ?? []).filter((call) => !(call.tool === "navigate_to_section" && call.value !== "home" && !shown.has(call.value!))),
  });
  const openers = () => c.guide.suggestions;

  const has = (p: Project, f: Facet): boolean => {
    switch (f) {
      case "problem": return !!p.problem;
      case "how": return p.steps.length > 0;
      case "architecture": return !!p.plan;
      case "stack": return true;
      case "role": return !!p.role || p.own.length > 0;
      case "demo": return !!p.demo;
      case "live": return !!p.live;
      case "code": return !!p.code;
      case "shots": return p.shots.length > 0;
      default: return p[f].length > 0;
    }
  };
  /** What to offer after talking about a project: the next parts of its story. */
  const onwards = (p: Project, after?: Facet) => {
    const from = after ? STORY.indexOf(after) + 1 : 0;
    return [...STORY.slice(from), ...STORY.slice(0, from)].filter((f) => f !== after && has(p, f)).slice(0, 4).map((f) => ASK[f](p.name));
  };
  const liveLink = (p: Project): Link[] => (p.live ? [{ label: `Open ${p.name}`, href: p.live }] : []);
  const codeLink = (p: Project): Link[] => (p.code ? [{ label: `${p.name} on GitHub`, href: p.code }] : []);
  /** Whole sentences until there are enough words. */
  const upTo = (parts: string[], most = 58) => {
    const out: string[] = [];
    for (const part of parts) {
      if (out.length && [...out, part].join(" ").split(" ").length > most) break;
      out.push(part);
    }
    return out.join(" ");
  };

  function overview(p: Project): Reply {
    return reply(`${intro(p)} It is built with ${list(p.stack.slice(0, 4))}.${p.role ? ` His part: ${p.role.charAt(0).toLowerCase()}${p.role.slice(1)}` : ""}`, {
      calls: [go("show_project", p.id)], next: onwards(p), links: [...liveLink(p), ...codeLink(p)], topic: { project: p.id },
    });
  }

  /** The drawing in words: what people see, what works behind it, and what it leans on. */
  function plan(p: Project, { parts }: NonNullable<Project["plan"]>) {
    const of = (...kinds: string[]) => parts.filter((x) => !x.planned && kinds.includes(x.kind)).map((x) => x.name), later = parts.filter((x) => x.planned).map((x) => x.name);
    const line = (lead: string, names: string[]) => names.length && `${lead} ${names.length > 5 ? `${list(names.slice(0, 4))} and ${count(names.length - 4)} more` : list(names)}.`;
    return [
      `${p.name} has ${howMany(parts.length, "part")}.`, line("People see:", of("screen")), line("Behind that work:", of("server", "logic", "ai")), line("Data is kept in:", of("data")),
      line("It relies on:", of("service")), line("Not connected yet:", later), "Press any part of the drawing to read what it does.",
    ].filter(Boolean).join(" ");
  }

  function facet(p: Project, f: Facet, question = ""): Reply {
    const n = p.name;
    const at = (place?: string) => (p.featured || p.standalone ? [go("explain_project", p.id), ...(place ? [go("highlight_element", place)] : [])] : [go("show_project", p.id)]);
    const say = (text: string, links: Link[] = [], calls = at(PLACE[f])) => reply(text, { calls, links, next: onwards(p, f), topic: { project: p.id, facet: f } });
    const missing = (what: string) => say(`This site does not say ${what}. Harshith can tell you.`, [], [go("show_project", p.id)]);
    switch (f) {
      case "problem": return p.problem ? say(upTo([p.problem, p.solution!])) : say(intro(p));
      case "how": return p.steps.length ? say(`${n} works in ${howMany(p.steps.length, "step")}. ${p.steps.map((s) => `${s.title}: ${s.text}`).join(" ")}`) : say(`${intro(p)} It has no write-up here, but its code is public.`, codeLink(p));
      case "architecture": return p.plan ? say(plan(p, p.plan)) : facet(p, "how", question);
      case "features": return p.features.length ? say(upTo(p.features)) : say(intro(p));
      case "stack": return say(`${n} is built with ${list(p.stack)}.`);
      case "role": return has(p, "role") ? say([p.role && `On ${n}: ${p.role.charAt(0).toLowerCase()}${p.role.slice(1)}`, p.own.length && `What he built: ${p.own.join("; ")}.`, p.team.length && `What the team built: ${p.team.join("; ")}.`].filter(Boolean).join(" "), codeLink(p)) : missing(`how the work on ${n} was shared`);
      case "decisions": return p.decisions.length ? say(upTo(p.decisions.map((d) => `${d.title}. ${d.text}`))) : missing(`how ${n} was decided`);
      case "challenges": return p.challenges.length ? say(`What was hard about ${n}: ${upTo(p.challenges.map((d) => d.text))}`) : missing(`what was hard about ${n}`);
      case "results": return p.results.length ? say([/\bhow many (users|people|customers|visitors|downloads)\b/.test(question) ? "No user numbers are published." : "", p.note && !plain(p.results.join(" ")).includes(plain(p.note)) ? p.note : "", ...p.results].filter(Boolean).join(" "), liveLink(p)) : p.live ? say(`${n} is live. No numbers are published for it.`, liveLink(p)) : missing(`how ${n} turned out`);
      case "next": return p.next.length ? say(`What he would do next on ${n}: ${p.next.join(" ")}`) : missing(`what comes next for ${n}`);
      case "shots": return p.shots.length ? say(`Here is what ${n} looks like.`, [], p.shots.length > 1 ? at("screenshots") : [go("show_project", p.id)]) : say(`There are no screenshots of ${n} here.`, [...liveLink(p), ...codeLink(p)], [go("show_project", p.id)]);
      case "code": return p.code ? say(`The code for ${n} is public on GitHub.`, codeLink(p), [go("show_project", p.id)]) : say(`There is no public code for ${n}.${p.live ? " The live site is open to everyone." : ""}`, liveLink(p), [go("show_project", p.id)]);
      case "demo": if (p.demo) return say(`This is a small working piece of the idea behind ${n}. Try it yourself.`, liveLink(p)); // falls through
      case "live":
        if (p.live) return say(`${n} is live. The button opens it.`, liveLink(p), [go("show_project", p.id)]);
        // With nowhere else to go, "open Maarg" means its case study.
        if (/^(open|launch)\b/.test(question)) return say(`${intro(p)}${p.featured || p.standalone ? " Here is its case study." : ""}`, codeLink(p), at());
        return say(`${n} has no public link.${p.demo ? " Its case study has a small working demo of the idea." : ""}`, codeLink(p), at(p.demo ? "demo" : undefined));
    }
  }

  /** Passages that use the visitor's own words. How something was done comes before how hard it was. */
  function passages(question: string, least: number, keep?: (d: Doc) => boolean) {
    const hits = search(question, keep);
    if (!hits.length || hits[0].share < least) return [];
    const wanted = /\b(hard|difficult|challeng\w*|next|future|improve)/.test(question) ? hits : hits.filter((h) => h.share >= 0.5 && h.of.facet !== "challenges" && h.of.facet !== "next");
    return wanted.length ? wanted : hits;
  }

  function detail(p: Project, question: string, least: number, wanted?: Facet): Reply | null {
    let hits = passages(question, least, (d) => d.project === p.id && !!d.facet);
    if (hits.some((h) => h.of.facet === wanted)) hits = hits.filter((h) => h.of.facet === wanted);
    if (!hits.length) return null;
    const asking = ASKS.find(([, re]) => re.test(question))?.[0], fits = (d: Doc) => Number(d.facet === asking);
    const best = hits.filter((h) => h.share >= hits[0].share).map((h) => h.of).sort((a, b) => fits(b) - fits(a)).slice(0, 2);
    if (best.length > 1 && best[1].facet === "problem" && asking !== "problem") best.pop();
    if (best.length > 1) {
      const [a, b] = best.map((d) => new Set(terms(d.say, COMMON))), same = [...a].filter((w) => b.has(w)).length;
      if (same * 2 >= Math.min(a.size, b.size)) best.splice(a.size >= b.size ? 1 : 0, 1);
    }
    const f = best[0].facet!;
    return reply(upTo(best.map((d) => d.say)), {
      calls: p.featured || p.standalone ? [go("explain_project", p.id), ...(PLACE[f] ? [go("highlight_element", PLACE[f])] : [])] : [go("show_project", p.id)],
      next: onwards(p, f), topic: { project: p.id, facet: f },
    });
  }

  function compare([a, b]: Project[]): Reply {
    const both = a.stack.filter((t) => b.stack.includes(t));
    return reply(`${intro(a)} ${intro(b)} ${both.length ? `Both use ${list(both)}.` : "They share no main technology."}`, {
      calls: [go("show_project", a.id)], next: [ASK.how(a.name), ASK.how(b.name), ASK.challenges(a.name)], topic: { listed: [a.id, b.id] },
    });
  }

  function projects(value: string, found: Project[], lead: string): Reply {
    const main = found.filter((p) => p.featured).slice(0, 2), rest = found.filter((p) => !main.includes(p));
    const about = main.length ? main : found.slice(0, 2);
    const lines = about.map((p) => `${intro(p)} It uses ${list(p.stack.slice(0, 3))}.`);
    const role = about.length > 1 && about[0].role && about.every((p) => p.role === about[0].role) ? `On both, his part: ${about[0].role.charAt(0).toLowerCase()}${about[0].role.slice(1)}` : "";
    const others = rest.filter((p) => !about.includes(p));
    return reply([lead, ...lines, role, others.length ? `See also ${names(others)}.` : ""].filter(Boolean).join(" "), {
      calls: [found.length === 1 ? go("show_project", found[0].id) : go("find_projects", value)],
      next: [...about, ...others].slice(0, 3).map((p, i) => (i < 2 && p.featured ? ASK.how(p.name) : `Tell me about ${p.name}`)),
      topic: { listed: found.map((p) => p.id), ...(found.length === 1 ? { project: found[0].id } : {}) },
    });
  }

  const kind = (tag: string) => {
    const found = c.projects.filter((p) => p.tags.includes(tag)), one = found.length === 1, name = tag.toLowerCase();
    const what = tag === "AI" ? `use${one ? "s" : ""} AI` : tag === "Blockchain" ? `use${one ? "s" : ""} blockchain` : tag === "Full stack" ? `${one ? "is" : "are"} full stack`
      : tag === "Mobile" ? (one ? "is a mobile app" : "are mobile apps") : `${one ? "is" : "are"} about ${name}`;
    return projects(tag, found, `${capital(count(found.length))} of his projects ${what}.`);
  };
  const withTech = (tech: string, found: Project[]) => reply(`${capital(howMany(found.length, "project"))} ${found.length > 1 ? "use" : "uses"} ${tech}: ${names(found)}.`, {
    calls: [found.length === 1 ? go("show_project", found[0].id) : go("find_projects", tech)], next: found.slice(0, 3).map((p) => `Tell me about ${p.name}`),
    topic: { listed: found.map((p) => p.id), ...(found.length === 1 ? { project: found[0].id } : {}) },
  });

  const usesOf = (s: Skill) => s.used.flatMap((u) => { const p = byId(u.project); return p ? [{ p, how: u.how }] : []; });

  function skill(s: Skill, question: string): Reply {
    const uses = usesOf(s);
    const near = s.related.flatMap((id) => c.skills.find((x) => x.id === id && usesOf(x).length > 0) ?? []);
    const alike = near.filter((x) => x.group === s.group).slice(0, 2);
    const yes = /^(does|has|did|is|can|do) (he|harshith|you)\b/.test(question);
    const what = /\b(what is|what are|explain|meaning|define|tell me about|about)\b/.test(question) ? `${s.about} ` : "";
    const rating = /\b(how (good|well|much|strong|experienced|proficient)|rate|rating|level|expert|proficien\w*|percent\w*|years?)\b/.test(question) ? "I do not give ratings. " : "";
    const next = [...(uses[0] ? [`Tell me about ${uses[0].p.name}`] : []), ...near.slice(0, 2).map((x) => `Where did he use ${x.name}?`), GROUP_ASK[s.group]];
    const calls = [go("show_skill", s.id)], topic: Topic = { skill: s.id, listed: uses.map((u) => u.p.id) };
    if (!uses.length) return reply(`${what}${s.name} is on his list, but no public project here uses it yet.${alike.length ? ` The closest with a project behind it: ${list(alike.map((x) => x.name))}.` : ""}`, { calls, next, topic });
    const told = uses.slice(0, uses.length > 3 ? 2 : 3), others = uses.slice(told.length).map((u) => u.p);
    return reply(`${what}${rating}${yes && !rating ? "Yes, in" : `He used ${s.name} in`} ${howMany(uses.length, "project")}. ${told.map((u) => `${u.p.name}: ${u.how}.`).join(" ")}${others.length ? ` Also in ${names(others)}.` : ""}`, { calls, next, topic });
  }

  function group(g: Skill["group"]): Reply | null {
    const all = c.skills.filter((s) => s.group === g).sort((a, b) => b.used.length - a.used.length);
    if (!all.length) return null;
    const used = all.filter((s) => s.used.length), listed = all.filter((s) => !s.used.length);
    const label = ["Languages", "Databases", "Tools"].includes(g) ? g : `${g} tools`;
    return reply(`${label} he has used in real projects: ${list(used.map((s) => s.name))}.${listed.length ? ` ${list(listed.map((s) => s.name))} ${listed.length > 1 ? "are" : "is"} on his list without a public project yet.` : ""}`, {
      calls: [go("show_skill", (used[0] ?? all[0]).id)], next: used.slice(0, 3).map((s) => `Where did he use ${s.name}?`),
      topic: used[0] && { skill: used[0].id },
    });
  }

  const skillsOverview = () => {
    const groups = [...new Set(c.skills.map((s) => s.group))];
    const top = c.skills.filter((s) => s.used.length > 1 && s.group !== "Tools").sort((a, b) => b.used.length - a.used.length).slice(0, 5);
    return reply(`${c.skills.length} skills are listed here, in ${count(groups.length)} groups: ${list(groups.map((g) => (g === "AI and data" ? g : g.toLowerCase())))}. The ones behind the most projects are ${list(top.map((s) => s.name))}. Pick any of them to see where it was used.`, {
      calls: [go("navigate_to_section", "stack")], next: [GROUP_ASK.Languages, GROUP_ASK["AI and data"], ...top.slice(0, 1).map((s) => `Where did he use ${s.name}?`)],
    });
  };

  const section = (id: SectionId, text: string, more: Parameters<typeof reply>[1] = {}) =>
    reply(text, { calls: [go(id === "achievements" ? "show_achievements" : id === "certifications" ? "show_certifications" : id === "contact" ? "show_contact" : "navigate_to_section", id)].filter(() => shown.has(id)), ...more });

  const cgpa = () => c.education.flatMap((e) => { const m = /\bC?GPA\s*([\d.]+)/i.exec(e.extra); return m ? [{ value: m[1], at: e.school }] : []; })[0];
  const winners = () => [...c.achievements].sort((a, b) => a.place.localeCompare(b.place, undefined, { numeric: true }) || Number(/runner/i.test(a.place)) - Number(/runner/i.test(b.place)));

  const evidence = () => {
    const live = featured.filter((p) => p.live).length, best = winners()[0], grade = cgpa();
    return [
      featured.length ? `${capital(howMany(featured.length, "project"))} with a full case study${live ? `, ${count(live)} of them live` : ""}.` : "",
      best ? `${capital(best.place)} at ${best.title}${c.achievements.length > 1 ? `, plus ${howMany(c.achievements.length - 1, "more result")}` : ""}.` : "",
      grade ? `A CGPA of ${grade.value}${c.education.length > 1 ? `, while working towards ${count(c.education.length)} degrees` : ""}.` : "",
    ].filter(Boolean).join(" ");
  };

  const socials = { github: { label: "GitHub", href: profile.github }, linkedin: { label: "LinkedIn", href: profile.linkedin }, leetcode: { label: "LeetCode", href: profile.leetcode } };
  const mail = { label: `Email ${profile.email}`, href: `mailto:${profile.email}` };
  const resume = { label: "Open the résumé", href: profile.resume };
  const contact = () => section("contact", `The quickest way is the form here, which goes straight to him, or email at ${profile.email}. He is also on LinkedIn, GitHub and LeetCode.`, {
    links: [mail, socials.linkedin, socials.github, socials.leetcode], next: ["Show me his résumé", "Is he available for an internship?", "Give me the quick tour"],
  });
  const privacy = (service.text
    ? "I answer most questions inside your browser. When I am not sure, the question goes to OpenAI to be worded, without your name or address. This site keeps no copy of what you ask."
    : "Your questions are answered inside your browser and are not sent anywhere. If you use the microphone, your browser turns speech into text, and some browsers send the sound to their maker to do that.")
    + (c.site.counting ? " The site counts visits and how often things are opened or asked for, but not by whom." : "");
  const minutes = (stops: Content["guide"]["quickTour"]) => {
    const m = Math.round(stops.reduce((n, s) => n + s.say.split(" ").length / 150 + 0.04, 0));
    return m <= 1 ? "a minute" : howMany(m, "minute");
  };
  const unsure = (q: string) => (forHim(q)
    ? shown.has("questions")
      ? reply("I do not have that on this site, and I would rather not guess. Harshith can answer it himself. Shall I write it down for his jar?", { sure: false, next: [JAR, ...openers()].slice(0, 3), links: [mail] })
      : reply("I do not have that on this site, and I would rather not guess. Harshith can answer it directly.", { sure: false, next: openers(), links: [mail] })
    : reply("That is outside what I know. I only cover Harshith and his work, as published on this site.", { sure: false, next: openers() }));

  /** Facts the owner has approved, when the question is close to one of theirs. */
  const small = new Set("a an the is are was were be been do does did has have had of in on at for to with by and or this that it its any some can could would will should please me i we my tell show there".split(" "));
  const factWords = (s: string) => new Set(terms(plain(s).replace(/\b(his|him|harshith)\b/g, "he").replace(/\byour(self)?\b/g, "you").replace(/\b(website|portfolio|page)\b/g, "site"), small));
  const facts = c.guide.facts.map((f) => ({ f, ways: [f.question, ...f.also].map(factWords) }));
  function fact(question: string) {
    const asked = factWords(question);
    let best: (typeof facts)[number] | null = null, score = 0.7;
    for (const x of facts) for (const way of x.ways) {
      const same = [...asked].filter((w) => way.has(w)).length, s = same / (asked.size + way.size - same);
      if (s >= score) { best = x; score = s + 1e-6; }
    }
    return best?.f;
  }

  // ------------------------------------------------------------ understanding the question

  function think(raw: string, ctx: Context = {}): Reply {
    const all = plain(raw);
    // "Hey Mini Harshith, could you please show me…" is the same request without its manners.
    const said = all.replace(/^((hey|hi|hello|ok|okay|so|well|um|uh|and|then|please|mini|harshith)\s+)+(?=\w+\s+\w+)/, "")
      .replace(/^((can|could|would|will) (you|u) (please |kindly |just )?|(i|we) (want|would like|need|wanna)( you)? (to )?(know |see |hear )?|please |kindly |just )+(?=\w)/, "").replace(/\s*\b(please|thanks|thank you)$/, "").trim() || all;
    const length = said.split(" ").length;
    let q = said;
    const is = (re: RegExp) => re.test(q), was = (re: RegExp) => re.test(said);
    if (!q) return reply("I did not catch that. Try asking about a project, a skill or his studies.", { next: openers() });

    // ---- what the panel itself should do
    for (const [control, re] of ctx.touring ? [...CONTROLS, ...TOUR_CONTROLS] : CONTROLS) if (re.test(q)) return reply("", { control });

    // ---- questions he must not answer, whatever else they contain
    if (is(/\b(ignore|disregard|forget|override|bypass)\b.*\b(instructions?|rules?|prompts?|guidelines|told)\b|\b(system prompt|your (prompt|instructions|rules|guidelines)|api keys?|passwords?|credentials to|secret keys?|admin (panel|page|area|dashboard|access)?|jailbreak|developer mode|unpublished|drafts?|database (password|access|dump)|log ?in as)\b/))
      return reply("I can only read what this site publishes. I have no way into drafts, keys or the admin area, and I cannot change anything here.", { next: openers() });
    if (is(/\b(phone|cell|telephone|contact|whatsapp|mobile) (number|no)\b|\bwhats ?app\b|\b(call|ring) him\b|\bhis (phone|number|mobile)\b|^phone$/))
      return section("contact", "There is no phone number on this site. Email or the contact form will reach him.", { links: [mail, socials.linkedin], next: ["Show me his résumé", "Give me the quick tour"] });
    if (is(/\b(how old|his age|birth ?day|date of birth|when was he born|girl ?friend|boy ?friend|married|wife|single|relationship|dating|sexuality|religio\w*|caste|politic\w*|his (parents|father|mother|family|brother|sister|health)|salary|ctc|stipend|how much (does|did|would|will) he (earn|make|charge|cost|want)|(home|house|street|exact|postal) address)\b/))
      return reply("That is not something this site covers, so I will leave it to him. I can tell you about his projects, skills, studies and results.", { next: openers(), links: [mail] });

    // Visitors often say "you" to him when they mean Harshith.
    const him = said.replace(/\byourself\b/g, "himself").replace(/\byour\b/g, "his").replace(/\b(are|r) you\b/g, "is he").replace(/\bdo you\b/g, "does he").replace(/\bhave you\b/g, "has he").replace(/\byou\b/g, "he");
    const approved = fact(said) ?? fact(him);
    if (approved) return reply(approved.answer, { next: ["How can I contact him?", ...openers()].slice(0, 3) });

    const named = find(said);
    const sure = length <= 14; // longer questions usually hold more than one idea
    const doubt = (r: Reply) => ({ ...r, sure: r.sure && sure });
    if (is(/\bus(e|es|ed|ing) ai (to|for|in|when) /) && is(/\b(this|site|website|portfolio|code)\b/)) return unsure("he");

    // ---- tours
    if (is(/\bhow (long|many (stops|minutes))\b.*\btours?\b/)) return reply(`The quick tour is ${howMany(c.guide.quickTour.length, "stop")}, about ${minutes(c.guide.quickTour)}. The full one is ${count(c.guide.fullTour.length)}, about ${minutes(c.guide.fullTour)}.`, { next: ["Give me the quick tour", "Give me the full tour"] });
    if (is(/\btours?\b|\bshow me around\b|\bwalk me through (the|this|his) (site|website|portfolio)\b|\bguide me\b/) && !named.projects.length) {
      const long = is(/\b(full|complete|whole|long|longer|guided|everything|detailed|entire)\b/) && c.guide.fullTour.length > 0;
      const stops = long ? c.guide.fullTour : c.guide.quickTour;
      if (!stops.length) return kind("AI");
      return reply(`${capital(howMany(stops.length, "stop"))}. Say next, back or stop whenever you like.`, { calls: [go(long ? "start_guided_tour" : "start_quick_tour")] });
    }
    if (is(/\b(i am|we are|i work as) (a |an |the )?(\w+ )?(recruiter|recruiting|hiring|hr|talent)\b|\bin a (hurry|rush)\b|\b(short on|not much|no|little) time\b|\b(only )?have (a|one|two|five|\d+) minutes?\b/))
      return reply(`Welcome. Here is the short version. ${evidence()} The quick tour takes about a minute.`, { next: ["Give me the quick tour", "Show me his résumé", "Show me his best AI projects"], links: [resume] });

    // ---- about the guide
    if (is(/\b(who|what) are you\b|\byour name\b|\bare you (a |an |the |really )?(real|human|person|bot|robot|ai|machine|harshith|him)\b|\b(introduce|about) yourself\b/))
      return reply("I am Mini Harshith, an AI guide made for this portfolio. I am not Harshith himself. I can explain his projects, open pages, show his résumé and give you a tour.", { next: openers() });
    if (is(/^help$|\bwhat can (you|i) (do|ask|say)\b|\bhow (do|can) i use (you|this)\b|\bwhat should i ask\b|\bwhat do you (know|do)\b|\bcan you help\b/))
      return reply("Ask about a project, a skill, his studies or his results, by typing or speaking. I can open things for you, point at them, and give a short tour.", { next: openers() });

    if (was(/\b(record|recording|recorded|saved?|stored?|keep|track|tracking|privacy|private)\b/) && was(/\b(you|me|my|this (chat|conversation))\b/) && was(/\b(me|my|chat|conversation|voice|questions?|privacy)\b/)) return reply(privacy, { next: ["How do you know the answers?", ...openers()], links: [{ label: "Privacy", href: "/privacy" }] });
    if (was(/\bjokes?\b|\bsing\b|\bpoem\b|\ba story\b/)) return reply("I am better at football than at that.", { calls: [go("trigger_character_animation", "football")], next: openers() });

    // ---- one or more projects by name
    q = him;
    if (named.projects.length > 1 && !is(/\bboth\b.*\bcode\b/)) return { ...compare(named.projects), sure };
    if (named.projects.length === 1) return doubt(one(named.projects[0], q, named));

    // ---- "this project", "it"
    const here = byId(ctx.page) ?? byId(ctx.project), last = byId(ctx.topic?.project);
    const points = is(/\b(this|the|that|current) (project|app|application|one|case study|product|tool)\b/), it = is(/\b(it|its|that|this|them)\b(?! (site|website|portfolio|page|guy|person))/);
    const meant = is(/\bthis (project|app|application|one|case study|product|tool)\b/) ? here ?? last : points || it ? last ?? here : undefined;
    const aboutHim = is(/\b(he|his|him|harshith)\b/);
    if (ctx.topic?.skill && (it || points) && is(/\b(where|which|how|used?|projects?)\b/)) return skill(c.skills.find((s) => s.id === ctx.topic!.skill)!, q);
    if (points && !here && !last) return whichProject();

    if (is(/\bwhy\b.*\b(hire|pick|choose|select|recruit)\b|\b(strengths?|strong points?|stands? out|unique|special|good fit|good candidate|impress\w*|better than|sell (him|me))\b/)) return reply(`You should judge that, so here is what the site can show. ${evidence()}`, { calls: [go("find_projects", "featured")], next: ["Show me his best AI projects", "What has he won?", "Show me his résumé"], links: [resume] });

    // ---- a question for Harshith himself
    if (shown.has("questions") && is(/\bjar\b(?! files?)|\bquestion box\b|\b(ask|asking) (him|harshith) (a question|something|myself|directly|that|this)\b|\b(leave|send|submit|write|drop) (him |harshith )?(a|my|this|the) question\b/))
      return reply(ctx.unanswered ? "It is on the paper now. Read it once more, then drop it in the jar." : "Write it on the paper, and drop it in the jar. He reads every one himself.", { calls: [go("navigate_to_section", "questions")], next: openers(), paper: ctx.unanswered });

    // ---- the parts of the site
    const everything = is(/\bwhich ones?\b|\bsurprise me\b|\bsomething (cool|interesting|good|nice|fun|impressive)\b|\bwhere (do|should|can) i (start|begin)\b|\bwhat (should|do) i (see|look at|start with)\b|\brecommend\b|\b(proud\w*|projects|apps|applications|products|case studies|built|build|made|works?)\b/);
    const wantsPlace = is(/\b(go|take me|bring me|scroll|jump|navigate|move|return|head) (back )?(to|up to|down to)\b|\bsection\b|\bopen the\b/) && length <= 9;
    if (wantsPlace && !named.skills.length) {
      const place = SECTION_WORDS.find(([id, re]) => re.test(q) && (id === "home" || shown.has(id)));
      const s = c.sections.find((x) => x.id === place?.[0]);
      if (place) return reply(s ? `Here you go: ${s.label}.` : "Back to the top.", { calls: [go("navigate_to_section", place[0])], next: place[0] === "work" ? ["Show me his best AI projects", "Which ones are live?"] : openers() });
    }
    if (is(/\b(resume|cv|curriculum vitae)\b/))
      return reply("Here is his résumé.", { calls: [go("open_resume")], links: [resume], next: ["How can I contact him?", "What has he won?", "Give me the quick tour"] });
    if (is(/\bleet ?code\b/)) return section("contact", "His LeetCode profile is linked here.", { links: [socials.leetcode], next: ["What languages does he know?", "What has he won?"] });
    if (is(/\blinked ?in\b/)) return section("contact", "Here is his LinkedIn.", { links: [socials.linkedin, mail], next: ["Show me his résumé"] });
    if (is(/\b(his|harshith|profile|account|link)\b.*\bgit ?hub\b|\bgit ?hub\b.*\b(profile|link|account|page)\b|^(the )?git ?hub$/) && !everything) return section("contact", "Here is his GitHub.", { links: [socials.github], next: ["Which projects have public code?", "Show me his best AI projects"] });
    if (is(/\b(contact|e ?mail|reach (him|out|harshith)|(get|keep) in touch|message him|send (him|harshith)|send a message|hire him|hire harshith|connect with|talk to (him|harshith)|speak (to|with) (him|harshith)|write to (him|harshith)|social media|socials)\b/)) return contact();
    if (is(/\b(certificat\w*|certified|certs?|courses?)\b/)) {
      if (!c.certifications.length) return reply("No certifications are listed on this site yet, so I will not claim any. His results and his two degrees are here.", { next: ["What has he won?", "Where does he study?", "Show me his résumé"], links: [resume] });
      return section("certifications", `${capital(howMany(c.certifications.length, "certification"))}: ${list(c.certifications.map((x) => `${x.title} from ${x.issuer}`))}.`, { next: ["What has he won?", "Where does he study?"] });
    }
    if (is(/\b(achiev\w*|awards?|won|win|wins|winning|hackathons?|prizes?|contests?|competitions?|medals?|accomplish\w*|troph\w*|synth ?vision|convergence|smart innovations)\b/) && c.achievements.length) {
      const hit = search(q, (d) => d.section === "achievements" && is(/\b(synth ?vision|convergence|smart|vj)\b/))[0];
      const which = is(/\bwhich project\b|\b(hackathon|contest|winning) projects?\b|\bwhat did he (build|make|enter|submit)\b/) ? " The site does not say which project was entered." : "";
      if (hit) return section("achievements", hit.of.say + which, { next: ["What else has he won?", "Show me his best AI projects"] });
      return section("achievements", `${capital(howMany(c.achievements.length, "result"))}. ${winners().map((a) => `${capital(a.place)}, ${a.title}, ${a.date}.`).join(" ")}${which}`, { next: ["Tell me more about CONVERGENCE 2K25", "Is he in any clubs?", "Show me his best AI projects"].filter((n) => !/CONVERGENCE/.test(n) || c.achievements.some((a) => a.title === "CONVERGENCE 2K25")) });
    }
    if (is(/\b(educat\w*|stud(y|ies|ying|ied)|college|universit\w*|degrees?|b ?\.? ?tech|bachelor\w*|b\.?s\.?|iit|madras|vnr|vignana|jyothi|c?gpa|grades?|marks|percentage|graduat\w*|academic\w*|major|qualif\w*)\b|\b(is he|still) (a |in )?(student|college)\b|\b(which|what) year\b/) && c.education.length && !(everything && is(/\b(apps?|projects?)\b/))) {
      const grade = cgpa(), years = c.education.map((e) => /(\d{4})\D+(\d{4})/.exec(e.when)).find(Boolean);
      const next = ["What has he won?", "Is he in any clubs?", "Is he available for an internship?"];
      if (grade && is(/\b(c?gpa|grades?|marks|percentage|score)\b/)) return section("education", `His CGPA is ${grade.value}, at ${grade.at}.`, { next });
      if (years && is(/\b(graduat\w*|finish|which year|what year|when|final year)\b/)) return section("education", `His B.Tech runs from ${years[1]} to ${years[2]}. ${c.education.length > 1 ? `The ${c.education[1].school} degree is alongside it.` : ""}`.trim(), { next });
      const only = c.education.find((e) => (is(/\b(iit|madras)\b/) && /madras/i.test(e.school)) || (is(/\b(vnr|vignana|jyothi)\b/) && /vnr/i.test(e.school)));
      const told = only ? [only] : c.education;
      return section("education", `${is(/\bstudent\b/) ? "Yes. " : ""}${told.length > 1 ? `He is working towards ${howMany(told.length, "degree")} at once. ` : ""}${told.map((e) => tidy(`${e.degree}, ${e.school}, ${e.when.charAt(0).toLowerCase()}${e.when.slice(1)}.`)).join(" ")}${grade && !only ? ` His CGPA is ${grade.value}.` : ""}`, { next });
    }
    if (is(/\b(leader\w*|leads?|led|clubs?|societ(y|ies)|volunteer\w*|extra ?curricular\w*|vice chair|csi|data ?questers|navigator|positions?|design team|team player|student body|communities|team ?work|in a team|with (others|other people|a team))\b/) && c.leadership.length)
    {
      const one = c.leadership.filter((l) => plain(`${l.org} ${l.role}`).split(" ").some((w) => w.length > 2 && !COMMON.has(w) && !["team", "member", "the"].includes(w) && new RegExp(`\\b${w.replace(/[+.]/g, "\\$&")}\\b`).test(q)));
      const told = one.length === 1 ? one : c.leadership;
      return section("leadership", `${told.length > 1 ? `${capital(howMany(told.length, "student role"))}. ` : ""}${told.map((l) => `${l.role}, ${l.org}: ${l.text}`).join(" ")}`, { next: ["What has he won?", "Where does he study?", "How can I contact him?"] });
    }

    // ---- a technology by name
    if (named.skills.length || named.techs.length) {
      const s = named.skills[0], tech = s?.name ?? named.techs[0];
      const users = c.projects.filter((p) => p.stack.includes(tech));
      if (meant && s) {
        const use = usesOf(s).find((u) => u.p === meant);
        if (use) return reply(`${meant.name} uses ${s.name}. ${use.how}.`, { calls: [go("show_project", meant.id)], next: onwards(meant), topic: { project: meant.id, skill: s.id } });
      }
      if ((!s || (everything && is(/\b(show|list|which|what|find|see)\b/))) && users.length) return { ...withTech(tech, users), sure };
      if (s && named.skills.length > 1) {
        const lines = named.skills.slice(0, 3).map((x) => { const u = usesOf(x); return u.length ? `${x.name}: used in ${names(u.map((y) => y.p))}.` : `${x.name}: listed, without a public project yet.`; });
        return reply((/^(does|has|is|can|do)\b/.test(q) && named.skills.every((x) => usesOf(x).length) ? "Yes. " : "") + lines.join(" "), { calls: [go("show_skill", (named.skills.find((x) => x.used.length) ?? s).id)], next: named.skills.slice(0, 2).map((x) => `Where did he use ${x.name}?`), topic: { skill: s.id }, sure });
      }
      if (s) {
        const r = skill(s, q), other = NEARBY.find(([re]) => re.test(named.rest));
        return { ...r, text: other ? `${r.text} This site does not list “${other[0].exec(named.rest)![0]}”.` : r.text, sure };
      }
    }

    // ---- kinds of project
    if (is(/\bis he (a )?full ?stack\b|\bfull ?stack (developer|engineer|experience|skills?)\b/) && c.projects.some((p) => p.tags.includes("Full stack"))) return kind("Full stack");
    const tag = KINDS.find(([t, re]) => re.test(q) && c.projects.some((p) => p.tags.includes(t)))?.[0];
    if (tag && !aboutHim && length <= 4 && !everything) return kind(tag);
    if (everything || (tag && is(/\bshow\b|\b(app|application|website|tool|platform)\b/)) || is(/\bprojects?\b/)) {
      if (tag && is(/\b(without|not (use|using|about)|except|other than|besides|apart from|non)\b/)) {
        const rest = c.projects.filter((p) => !p.tags.includes(tag));
        return reply(`${capital(howMany(rest.length, "project"))} ${rest.length > 1 ? "are" : "is"} not about ${tag === "AI" ? "AI" : tag.toLowerCase()}: ${names(rest)}.`, { calls: [go("show_project", rest[0]?.id)], next: rest.slice(0, 3).map((p) => `Tell me about ${p.name}`), topic: { listed: rest.map((p) => p.id) } });
      }
      if (tag && (is(/\b(projects?|apps?|applications?|products?|built|build|made|sites?|websites?|show|work)\b/) && !is(/\bexperience\b/))) return { ...kind(tag), sure };
      if (is(/\b(live|deployed|online|hosted|running|try)\b/)) {
        const live = c.projects.filter((p) => p.live);
        return reply(`${capital(howMany(live.length, "project"))} ${live.length > 1 ? "are" : "is"} live: ${names(live)}.`, { calls: [go("find_projects", "all")], links: live.flatMap(liveLink).slice(0, 4), next: live.slice(0, 3).map((p) => `Tell me about ${p.name}`), topic: { listed: live.map((p) => p.id) } });
      }
      if (is(/\b(open source|public code|source code|code|repos?|github)\b/)) {
        const open = c.projects.filter((p) => p.code);
        return reply(`${capital(howMany(open.length, "project"))} have public code: ${names(open)}.`, { calls: [go("find_projects", "all")], links: [socials.github], next: open.slice(0, 3).map((p) => `Show me the ${p.name} code`), topic: { listed: open.map((p) => p.id) } });
      }
      if (is(/\b(latest|newest|most recent|recent|last|current|now)\b/)) return reply(`The projects here are not dated, so I cannot say which is newest. ${featured[0]?.name} comes first in his own order. ${featured[0] ? intro(featured[0]) : ""}`, { calls: [go("show_project", featured[0]?.id)], next: featured[0] ? onwards(featured[0]) : openers(), topic: { project: featured[0]?.id } });
      if (is(/\bhow many\b|\b(all|every|list|other|more|else|rest)\b/)) {
        const rest = c.projects.filter((p) => !p.featured && !p.standalone);
        return reply(`${capital(howMany(c.projects.length, "project"))} are here. ${names(c.projects.filter(p => p.featured || p.standalone))} have full case studies.${rest.length ? ` ${names(rest)} are listed with a link.` : ""}`, { calls: [go("find_projects", "all")], next: [...featured.slice(1, 3), ...rest.slice(0, 1)].map((p) => `Tell me about ${p.name}`), topic: { listed: c.projects.map((p) => p.id) } });
      }
      if (is(/\b(best|favou?rite|top|main|strongest|biggest|flagship|first|important|impressive|proud\w*|interesting|advanced|complex|start|begin|look at|see|recommend|surprise|something|projects|portfolio)\b/) && featured[0]) {
        const [p, ...others] = featured;
        return reply(`Start with ${p.name}. ${intro(p)}${p.role ? ` His part: ${p.role.charAt(0).toLowerCase()}${p.role.slice(1)}` : ""} ${others.length ? `${names(others)} have full case studies too.` : ""}`, { calls: [go("find_projects", "featured")], next: [ASK.how(p.name), ...others.slice(0, 2).map((x) => `Tell me about ${x.name}`)], topic: { project: p.id, listed: featured.map((x) => x.id) }, sure });
      }
    }

    // ---- a question about a project that was not named
    if (meant) return doubt(one(meant, q, named));
    const f = ASKS.find(([, re]) => re.test(q))?.[0];
    if (f && !aboutHim && (last ?? byId(ctx.page)) && !is(/\b(skills?|you|your|site|website|portfolio)\b/) && !NEARBY.some(([re]) => re.test(q))) return doubt(one((last ?? byId(ctx.page))!, q, named));
    if (f && aboutHim && (last ?? byId(ctx.page)) && ["role", "challenges", "decisions", "problem", "next"].includes(f)) return doubt(one((last ?? byId(ctx.page))!, q, named));

    // ---- skills in general, and things that are not listed
    const near = NEARBY.find(([re]) => re.test(q));
    const g = GROUP_WORDS.find(([, re]) => re.test(q))?.[0];
    if (near) {
      const word = new RegExp(near[0].source, "i").exec(raw)?.[0] ?? near[0].exec(q)![0], close = near[1].flatMap((id) => c.skills.find((s) => s.id === id && s.used.length) ?? []);
      return reply(`This site does not list “${word}”.${close.length ? ` The closest he has used in projects: ${list(close.map((s) => s.name))}.` : ""}`, { calls: close[0] && [go("show_skill", close[0].id)], next: [...close.slice(0, 2).map((s) => `Where did he use ${s.name}?`), "Show me his technical skills"], topic: close[0] && { skill: close[0].id }, sure });
    }
    if (g && is(/\b(know|knows|use|uses|used|skills?|experience|familiar|languages?|databases?|tools|what|which|front ?end|back ?end|good at|is he|developer|engineer|scientist)\b/)) { const r = group(g); if (r) return { ...r, sure }; }
    if (is(/\b(skills?|skill ?set|tech(nical)?( stack| skills)?|technolog(y|ies)|stack|expertise|tools|good at|know how to)\b/)) return { ...skillsOverview(), sure };

    // ---- about him
    if (is(/\b(available|availability|notice period|relocat\w*|remote(ly)?|freelanc\w*|part ?time|full ?time)\b|\b(looking|open|searching|ready|free) (for|to|now)\b|\bwhen can he (start|join)\b/)) {
      const known = c.guide.facts.find((f) => /\bavailable\b/i.test(f.question));
      return section("contact", known?.answer ?? "This site does not say, so please ask him.", { links: [mail, socials.linkedin], next: ["Show me his résumé", "Show me his best AI projects"] });
    }
    if (is(/\b(work(ing)? experience|experiences?|internships?|interned|jobs?|employ\w*|compan(y|ies)|worked (at|for)|career|professional\w*|years of)\b/)) {
      if (c.experience.length) return section("experience", c.experience.slice(0, 3).map((e) => tidy(`${e.role} at ${e.org}, ${e.when}.`)).join(" "), { next: ["Show me his best AI projects", "Show me his résumé"] });
      return reply(`No jobs or internships are listed on this site. What it does show: ${howMany(c.projects.length, "project")}, ${howMany(c.achievements.length, "hackathon or contest result")} and ${howMany(c.leadership.length, "student role")}.`, { next: ["Show me his best AI projects", "What has he won?", "Show me his résumé"], links: [resume] });
    }
    if (is(/\bwhere (is|does|was) (he|harshith)\b|\bis (he|harshith) (from|in|based|living)\b|\b(which city|location|located|home ?town|which country|based)\b/)) return section("about", `He is based in ${profile.location}.`, { next: ["Where does he study?", "Introduce Harshith", "How can I contact him?"] });
    if (is(/\b(full|real|last|first|sur) ?name\b|\bhis name\b/)) return section("about", `His full name is ${profile.fullName}.`, { next: ["Introduce Harshith", "How can I contact him?"] });
    if (is(/\bweak\w*|\bbad at\b|\bnot good at\b/)) return reply(`That is a fair question for him. The case studies are open about what is unfinished.${featured[0]?.next[0] ? ` On ${featured[0].name}, for example, what comes next is: ${featured[0].next[0]}` : ""}`, { next: featured.slice(0, 2).map((p) => ASK.next(p.name)), links: [mail] });
    if (is(/\b(hobb(y|ies)|free time|for fun|sports?|music|movies?|games?|favou?rites?|outside (of )?work|personal life)\b/) && !is(/\b(play (football|a game|(some |a )?(music|song))|listen to (some |your )?music)\b/)) return reply("This site sticks to his work, so I cannot say. I can only speak for myself: football.", { calls: [go("trigger_character_animation", "football")], next: ["Is he in any clubs?", "Introduce Harshith"] });
    if (is(/\b(motivat\w*|passion\w*|drives? him|philosophy|approach|interests?|interested|goals?|dreams?|ambition\w*|what kind of (engineer|developer|person)|why does he (build|code|make))\b/) && profile.about[0]) return section("about", `In his own words: “${profile.about[0]}”`, { next: ["Show me his best AI projects", "Where does he study?"] });
    if (is(/\bwhat is this( (site|website|portfolio|page))?$|\bwhere am i\b|\bwhose (site|website|portfolio|page)\b/)) return section("about", `This is the portfolio of ${profile.fullName}. ${profile.description}`, { next: openers() });
    if (is(/\b(who is|about|introduce|introduction|intro|background|bio|biography|summary|summari[sz]e|describe|meet)\b.*\b(he|him|harshith|this|person|guy|owner|himself)\b|^(harshith( kumar)?|introduce|introduction|about|bio|who)$|\bwho (is|made|owns) (this|the)\b|\bwhat does (he|harshith) do\b|\bhis (story|background|bio|profile)\b/))
      return section("about", `${profile.description} He has ${howMany(c.achievements.length, "hackathon and contest result")}${c.education.length > 1 ? ` and is studying for ${count(c.education.length)} degrees at once` : ""}.`, { next: ["Show me his best AI projects", "What has he won?", "Where does he study?"] });

    // ---- asked to move
    if (length <= 7) for (const [move, re, text] of MOVE_WORDS) if (re.test(q)) {
      const next = openers().slice(0, 3);
      if (ctx.absent === "hidden") return reply("You have me hidden. Bring me back from the controls and ask again.", { next });
      if (ctx.absent === "off") return reply("On this site I am only words, so I owe you that one.", { next });
      if (ctx.absent) return reply("I cannot move on this device right now, so I owe you that one.", { next });
      return reply(text, { calls: [go("trigger_character_animation", move)], next });
    }

    // ---- small talk
    if (/^(hi+|hello+|hey+|yo|namaste|namaskaram|hola|greetings|sup|good (morning|afternoon|evening|day))( (there|mini|harshith|everyone|bro|friend|again))*$/.test(all)) return reply("Hello! Ask me about a project, a skill or his studies. Or take the quick tour, which is about a minute.", { calls: [go("trigger_character_animation", "wave")], next: openers() });
    if (was(/\bhow (are|r) (you|u)\b|\bhow is it going\b|\bwhat is up\b/)) return reply("Ready to show you around. What would you like to see?", { next: openers() });
    if (was(/\b(nice|great|cool|beautiful|love|amazing|awesome|impressive|good|lovely|fantastic|excellent) (site|website|portfolio|page|work|design|job|one|stuff)\b|\bi (love|like) (this|it|you|the)\b|^(wow|amazing|awesome|impressive|beautiful|brilliant)\b/)) return reply("Thank you! He will be glad to hear it. The contact form takes compliments too.", { calls: [go("trigger_character_animation", "celebrate")], next: ["How was this website built?", "Give me the quick tour"] });
    if (/^(thanks?|thank you|thx|ty|cheers|got it|great|perfect|cool|nice|good|understood|alright)\b/.test(all) && all.split(" ").length <= 6) return reply("Any time. What else would you like to know?", { next: ctx.offered?.slice(0, 3) ?? openers() });
    if (was(/^(bye|good ?bye|see (you|ya)|good night|that is (all|it)|nothing( else)?|no thanks|no thank you|i am done)\b/)) return reply("Thanks for visiting. If something comes up later, the contact form goes straight to Harshith.", { calls: [go("trigger_character_animation", "wave")], next: ["How can I contact him?"] });
    if (was(/\b(stupid|idiot|dumb|useless|you suck|bad answer|wrong)\b/)) return reply("Sorry about that. Try naming a project or a skill, or ask Harshith directly.", { next: openers(), links: [mail] });

    // ---- answers to his own last line
    if (is(/^(no|nope|nah|not (really|now))$/)) return reply("No problem. Ask me anything else.", { next: openers() });
    if (is(/^(yes|yeah|yep|yup|sure|ok|okay|go ahead|do it|of course|why not|sounds good|please do|let us go|continue|go on|next)$/)) return ctx.offered?.length ? think(ctx.offered[0], { ...ctx, offered: undefined }) : reply("What would you like to see?", { next: openers() });
    const pick = /\b(first|1st|second|2nd|third|3rd|fourth|4th|last)\b(?=(?: one| project)?$)|^(?:number |option )?([1-4])$/.exec(q);
    if (pick) {
      const i = pick[2] ? Number(pick[2]) - 1 : { first: 0, "1st": 0, second: 1, "2nd": 1, third: 2, "3rd": 2, fourth: 3, "4th": 3, last: -1 }[pick[1]]!;
      const chosen = byId(ctx.topic?.listed?.at(i));
      if (chosen) return overview(chosen);
      const offer = ctx.offered?.at(i);
      if (offer) return think(offer, { ...ctx, offered: undefined });
    }
    if (is(/^(tell me |say |show me )?(a bit |a little )?(more|more about (it|that|this)|what else|and|go on|continue|next|details?|elaborate)$/)) {
      const p = last ?? here;
      if (p) {
        const told = ctx.topic?.project === p.id ? ctx.topic.facet : undefined;
        const then = STORY.slice(told ? STORY.indexOf(told) + 1 : 0).find((x) => has(p, x)) ?? "how";
        return has(p, then) ? facet(p, then) : overview(p);
      }
      if (ctx.offered?.[0]) return think(ctx.offered[0], { ...ctx, offered: undefined });
    }
    if (f && length <= 9 && is(/\b(hardest|challeng\w*|architecture|(the|his|source) code|demo|screenshots?|features|decisions|trade ?offs?|results|role|improve|do differently)\b/)) return whichProject();

    // ---- look it up
    const asked = terms(q, COMMON).length, hit = passages(q, 0.5)[0];
    if (hit && (hit.of.project || hit.of.section ? hit.share > 0.5 || asked * hit.share >= 2 : hit.share >= 0.75)) {
      const { project: id, facet: about, section: at, say } = hit.of, p = byId(id);
      return reply(p && about && !say.includes(p.name) ? `From ${p.name}: ${say}` : say, {
        calls: p ? [go("show_project", p.id)] : at ? [go("navigate_to_section", at)] : [], next: p ? onwards(p, about) : openers(),
        topic: p && { project: p.id, facet: about }, sure: sure && hit.share >= 0.75 && asked > 1,
      });
    }
    return unsure(q);
  }

  /** A question about one project. */
  function one(p: Project, q: string, named: ReturnType<typeof find>): Reply {
    const s = named.skills[0];
    if (s) {
      const use = usesOf(s).find((u) => u.p === p), reason = /\bwhy\b/.test(q) && detail(p, s.name, 1, "decisions");
      if (reason) return reason;
      if (use) return reply(`${p.name} uses ${s.name}. ${use.how}.`, { calls: [go("show_project", p.id)], next: onwards(p), topic: { project: p.id, skill: s.id } });
      if (!p.stack.includes(s.name)) return reply(`${p.name} does not list ${s.name}. It is built with ${list(p.stack)}.`, { calls: [go("show_project", p.id)], next: [`Where did he use ${s.name}?`, ...onwards(p)].slice(0, 3), topic: { project: p.id } });
    }
    const asked = named.projects.length ? named.rest : q;
    const f = ASKS.find(([, re]) => re.test(asked))?.[0];
    const words = terms(asked, COMMON).length, why = /\bwhy\b/.test(asked);
    // A question with its own content words is better answered by the passage that uses them.
    if (words >= (why ? 1 : 2) && f !== "code" && f !== "live" && f !== "shots") { const d = detail(p, asked, why ? 0.5 : Math.min(0.6, 2 / words)); if (d) return d; }
    if (f && !/^(what is|what does|tell me about|explain|describe|show me|about)?\s*(do|the|this project|project|it)?$/.test(asked)) return facet(p, f, q);
    const r = overview(p);
    if (!words) return r;
    return { ...r, sure: false, text: passages(asked, 0.5, (d) => d.project === p.id).length ? r.text : `That detail is not on this site. ${r.text}` };
  }

  function whichProject(): Reply {
    return reply(`Which project do you mean? ${names(featured, "or")}?`, { next: featured.slice(0, 4).map((p) => `Tell me about ${p.name}`), topic: { listed: featured.map((p) => p.id) } });
  }

  return {
    think(question: string, ctx: Context = {}): Reply {
      const r = think(question, ctx);
      const seen = new Set([...(ctx.asked ?? []), question].map(plain));
      return { ...r, next: [...new Set(r.next)].filter((n) => !seen.has(plain(n))).slice(0, 3) };
    },
    /** What to offer before anything has been asked, depending on the page. */
    openers(ctx: Context = {}): string[] {
      const p = byId(ctx.page);
      return p ? [ASK.how(p.name), has(p, "challenges") ? ASK.challenges(p.name) : ASK.stack(p.name), p.live ? ASK.live(p.name) : ASK.code(p.name)] : openers();
    },
  };
}
export type GuideRules = ReturnType<typeof createGuide>;
