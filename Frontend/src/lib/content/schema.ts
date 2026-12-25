import { z } from "zod";
import { TOOL_NAMES } from "@/lib/guide/tools";
import { BEARDS, ENERGY, EXPRESSIONS, EXTRAS, HAIR, LOOK, PASTIMES, TINT_NAMES, TOPS } from "@/lib/mini/look";

/**
 * The shape of everything the portfolio says. The pages, the guide and the Studio all use these definitions,
 * so nothing can be published that the site cannot show, and the guide cannot know anything the site does not.
 * The messages are the ones the Studio shows next to the field.
 */
const line = (max: number) => z.string("Fill this in").trim().min(1, "Fill this in").max(max, `Keep it under ${max} characters`);
const some = (max: number) => `No more than ${max}`;
const lines = (max: number, each = 400) => z.array(line(each)).max(max, some(max)).default([]);
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes").max(48, "Keep it under 48 characters");
const Url = z.url({ protocol: /^https$/, error: "Use a full address starting with https://" }).max(300, "That address is too long");
/** A file that came with the site, or an uploaded one, whose address starts with /files/ (see files.ts). */
const file = (kinds: string, message: string) => z.string(message).max(200).regex(new RegExp(`^/(?!/)[\\w\\-./%]+\\.(${kinds})$`, "i"), message);
export const Picture = file("webp|avif|jpe?g|png", "Choose a picture");
const Shot = z.object({ src: Picture, alt: line(200) });
const Step = z.object({ title: line(40), text: line(400) });
/** Other names and spellings people use. The guide listens for them; the pages do not show them. */
const Aliases = lines(10, 40);

export const Profile = z.object({
  name: line(60),
  fullName: line(80),
  headline: line(80),
  accent: line(40),
  intro: line(400),
  /** For search engines and shared links. */
  description: line(200),
  roles: z.array(line(40)).min(1, "Add at least one").max(5, some(5)),
  location: line(80),
  photo: Shot.default({ src: "/assets/img/harshith.webp", alt: "Harshith sitting at a table with arms folded" }),
  /** Shown when someone posts a link to the site. */
  share: Shot.default({ src: "/assets/img/share.jpg", alt: "Harshith Kumar: building intelligent things for the real world" }),
  email: z.email("Use a full email address").max(120),
  github: Url,
  linkedin: Url,
  leetcode: Url,
  resume: file("pdf", "Choose a PDF"),
  aboutTitle: line(80),
  aboutLead: line(300),
  about: z.array(line(800)).min(1, "Add at least one paragraph").max(5, some(5)),
});

export const DEMOS = ["delay", "nearby", "tamper", "intent"] as const;

export const Project = z.object({
  id: Id,
  name: line(60),
  aliases: Aliases,
  summary: line(200),
  /** How the guide introduces it out loud, in one full sentence. Without it he reads the summary. */
  say: line(240).optional(),
  tags: z.array(line(30)).min(1, "Add at least one").max(5, some(5)),
  stack: z.array(line(40)).min(1, "Add at least one").max(16, some(16)),
  /** Featured projects get a place on the home page and a case study. The rest are listed with a link. */
  featured: z.boolean(),
  archived: z.boolean().default(false),
  code: Url.optional(),
  live: Url.optional(),
  note: line(300).optional(),
  role: line(400).optional(),
  problem: line(800).optional(),
  solution: line(800).optional(),
  features: lines(10),
  steps: z.array(Step).max(8, some(8)).default([]),
  decisions: z.array(Step).max(6, some(6)).default([]),
  challenges: lines(8),
  results: lines(8),
  next: lines(6),
  shots: z.array(Shot).max(8, some(8)).default([]),
  /** A drawing of how it is built, shown in the case study. */
  diagram: Shot.optional(),
  video: z.object({ src: file("mp4|webm", "Choose a video"), about: line(200) }).optional(),
  demo: z.enum(DEMOS).optional(),
}).refine((p) => !p.featured || (p.problem && p.solution && p.steps.length > 1), { error: "A featured project needs a problem, a solution and at least two steps" });

export const GROUPS = ["Languages", "AI and data", "Frontend", "Backend", "Databases", "Tools"] as const;

export const Skill = z.object({
  id: Id,
  name: line(40),
  aliases: Aliases,
  group: z.enum(GROUPS),
  /** What it is good for, in one sentence. */
  about: line(240),
  /** Where it has really been used. An empty list is shown as "no public project yet". */
  used: z.array(z.object({ project: Id, how: line(240) })).max(8, some(8)).default([]),
  related: z.array(Id).max(6, some(6)).default([]),
  /** Only for a technology without a built-in logo. */
  icon: Picture.optional(),
});

export const Role = z.object({ role: line(60), org: line(100), text: line(300) });
/** Proof of something: a page that confirms it, and a scan or photo of the certificate. */
const Proof = { link: Url.optional(), file: file("webp|avif|jpe?g|png|pdf", "Choose a picture or a PDF").optional() };
export const Achievement = z.object({ date: line(30), place: line(40), title: line(100), text: line(300), ...Proof });
export const Education = z.object({ when: line(40), school: line(120), degree: line(160), extra: line(120) });
export const Certification = z.object({ title: line(120), issuer: line(100), date: line(30), ...Proof });
export const Experience = z.object({ role: line(80), org: line(100), when: line(60), text: line(600) });

export const SECTIONS = ["about", "work", "experience", "leadership", "achievements", "certifications", "stack", "education", "contact"] as const;
export type SectionId = (typeof SECTIONS)[number];

export const Section = z.object({
  id: z.enum(SECTIONS),
  label: line(24),
  title: line(80),
  /** The end of the heading, set apart in the accent colour. */
  accent: line(40).optional(),
  shown: z.boolean(),
  /** Whether it gets a link in the menu. */
  menu: z.boolean(),
});

const TourStop = z.object({ section: z.enum(SECTIONS), project: Id.optional(), say: line(400) });

export const Guide = z.object({
  greeting: line(200),
  /** How he should sound. Only the language model reads this, and it never leaves the server. */
  tone: line(400),
  /** The paid services, for when a key is set. Off means he answers by his own rules and the browser's own speech. */
  service: z.object({ text: z.boolean(), voice: z.boolean() }).default({ text: true, voice: true }),
  /** What he may do on the page. */
  tools: z.array(z.enum(TOOL_NAMES)).max(TOOL_NAMES.length).default([...TOOL_NAMES]),
  /** Shown as buttons when the conversation starts. */
  suggestions: z.array(line(80)).max(6, some(6)),
  /** Extra facts the owner approves for answers, beyond what the pages already say. */
  facts: z.array(z.object({ question: line(160), also: lines(12, 160), answer: line(600) })).max(60, some(60)),
  quickTour: z.array(TourStop).max(8, some(8)),
  fullTour: z.array(TourStop).max(14, some(14)),
});

/** Colours for buttons, links and marks. Each one can be read on the dark pages and carries dark text. */
export const ACCENTS = {
  lime: "#c8f04a", yellow: "#ffd23f", orange: "#ffa05c", coral: "#ff9a8b", pink: "#ffa3cf", violet: "#c9b5ff", sky: "#8fcfff", mint: "#74e6b5",
} as const;
export type Accent = keyof typeof ACCENTS;

/** How the site looks and behaves, within choices that have been tried. */
export const Site = z.object({
  accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]),
  /** The name across the screen on a first visit. */
  opening: z.boolean(),
  /** Mini Harshith on the page. */
  character: z.boolean(),
  /** The guide's button and window. */
  guide: z.boolean(),
  /** Skills as balls that can be thrown. Without it they are a list. */
  balls: z.boolean(),
  /** Counts of visits and of what is opened. Nothing about who. */
  counting: z.boolean(),
});
const SITE: z.infer<typeof Site> = { accent: "lime", opening: true, character: true, guide: true, balls: true, counting: true };

/** Mini Harshith himself. Everything here is changed in the Studio's avatar editor. */
export const Avatar = z.object({
  colours: z.partialRecord(z.enum(TINT_NAMES), z.string().regex(/^#[0-9a-f]{6}$/, "Choose a colour")),
  hair: z.enum(HAIR),
  lift: z.number().min(0).max(1),
  sweep: z.number().min(0).max(1),
  beard: z.enum(BEARDS),
  top: z.enum(TOPS),
  extras: z.array(z.enum(EXTRAS)).max(EXTRAS.length),
  head: z.number().min(0.85).max(1.2),
  expression: z.enum(EXPRESSIONS),
  /** How large he is on the page. 1 is the usual size. */
  size: z.number().min(0.75).max(1.2),
  energy: z.enum(ENERGY),
  /** What he may do when nobody needs him. None at all is fine: he stands and breathes. */
  pastimes: z.array(z.enum(PASTIMES)).max(PASTIMES.length),
  greeting: line(90),
  /** For devices that ask for less motion or have no 3D, and for his round button. */
  still: Picture,
  face: Picture,
});
export type Avatar = z.infer<typeof Avatar>;
const AVATAR: Avatar = {
  ...LOOK, size: 1, energy: "normal", pastimes: [...PASTIMES], greeting: "Hi! I’m Mini Harshith, his AI guide. Ask me anything.",
  still: "/character/mini-harshith.webp", face: "/character/mini-harshith-face.webp",
};

export const Content = z.object({
  profile: Profile,
  sections: z.array(Section).min(1).max(SECTIONS.length).refine((s) => new Set(s.map((x) => x.id)).size === s.length, { error: "Each section can appear once" }),
  projects: z.array(Project).max(40, some(40)),
  skills: z.array(Skill).max(60, some(60)),
  leadership: z.array(Role).max(20, some(20)),
  achievements: z.array(Achievement).max(30, some(30)),
  education: z.array(Education).max(10, some(10)),
  certifications: z.array(Certification).max(40, some(40)),
  experience: z.array(Experience).max(20, some(20)),
  guide: Guide,
  avatar: Avatar.default(AVATAR),
  site: Site.default(SITE),
}).superRefine((c, ctx) => {
  const projects = new Set(c.projects.map((p) => p.id)), skills = new Set(c.skills.map((s) => s.id));
  const problem = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  if (projects.size !== c.projects.length) problem(["projects"], "Two projects share the same address");
  if (skills.size !== c.skills.length) problem(["skills"], "Two skills share the same address");
  c.sections.forEach((s, i) => {
    const inside = s.id === "work" ? c.projects.filter((p) => !p.archived) : s.id === "stack" ? c.skills : s.id === "about" || s.id === "contact" ? null : c[s.id];
    if (s.shown && inside?.length === 0) problem(["sections", i, "shown"], `${s.label} is shown on the site, but there is nothing in it`);
  });
  c.skills.forEach((s, i) => {
    s.used.forEach((u) => { if (!projects.has(u.project)) problem(["skills", i, "used"], `${s.name} refers to a project that does not exist: ${u.project}`); });
    s.related.forEach((r) => { if (!skills.has(r)) problem(["skills", i, "related"], `${s.name} refers to a skill that does not exist: ${r}`); });
  });
  // The guide can give one answer to a question, so the same question under two of them would leave one unheard.
  const asked = new Map<string, number>();
  c.guide.facts.forEach((f, i) => [f.question, ...f.also].forEach((q, n) => {
    const key = q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), at = asked.get(key);
    if (key && at !== undefined) problem(["guide", "facts", i, n ? "also" : "question"], at === i ? `“${q}” is here twice` : `“${q}” is already answered under “${c.guide.facts[at].question}”`);
    else asked.set(key, i);
  }));
  for (const tour of ["quickTour", "fullTour"] as const) c.guide[tour].forEach((t, i) => {
    const p = c.projects.find((x) => x.id === t.project);
    if (t.project && !p) problem(["guide", tour, i, "project"], `The tour visits a project that does not exist: ${t.project}`);
    if (p?.archived) problem(["guide", tour, i, "project"], `The tour visits ${p.name}, which is archived`);
  });
});

export type Content = z.infer<typeof Content>;
export type Project = z.infer<typeof Project>;
export type Skill = z.infer<typeof Skill>;
export type Section = z.infer<typeof Section>;
export type Guide = z.infer<typeof Guide>;
export type Site = z.infer<typeof Site>;
