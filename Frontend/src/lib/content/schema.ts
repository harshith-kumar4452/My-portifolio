import { z } from "zod";
import { TOOL_NAMES } from "@/lib/guide/tools";
import { BEARDS, ENERGY, EXPRESSIONS, EXTRAS, HAIR, LOOK, PASTIMES, TINT_NAMES, TOPS } from "@/lib/mini/look";

/**
 * The shape of everything the portfolio says. The pages, the guide and the Studio all use these definitions,
 * so nothing can be published that the site cannot show, and the guide cannot know anything the site does not.
 */
const line = (max: number) => z.string().trim().min(1).max(max);
const lines = (max: number, each = 400) => z.array(line(each)).max(max).default([]);
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes").max(48);
const Url = z.url({ protocol: /^https$/, error: "Use a full address starting with https://" }).max(300);
/** A file served by this site, or by the project's own storage. */
export const Picture = z.string().max(400).regex(/^(\/(?!\/)|https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/)[\w\-./%]+\.(webp|avif|jpe?g|png)$/i, "Choose an uploaded picture");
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
  roles: z.array(line(40)).min(1).max(5),
  location: line(80),
  email: z.email().max(120),
  github: Url,
  linkedin: Url,
  leetcode: Url,
  resume: z.string().max(400).regex(/^(\/(?!\/)|https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/)[\w\-./%]+\.pdf$/i, "Choose an uploaded PDF"),
  aboutTitle: line(80),
  aboutLead: line(300),
  about: z.array(line(800)).min(1).max(5),
});

export const DEMOS = ["delay", "nearby", "tamper", "intent"] as const;

export const Project = z.object({
  id: Id,
  name: line(60),
  aliases: Aliases,
  summary: line(200),
  /** How the guide introduces it out loud, in one full sentence. Without it he reads the summary. */
  say: line(240).optional(),
  tags: z.array(line(30)).min(1).max(5),
  stack: z.array(line(40)).min(1).max(16),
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
  steps: z.array(Step).max(8).default([]),
  decisions: z.array(Step).max(6).default([]),
  challenges: lines(8),
  results: lines(8),
  next: lines(6),
  shots: z.array(z.object({ src: Picture, alt: line(200) })).max(8).default([]),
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
  used: z.array(z.object({ project: Id, how: line(240) })).max(8).default([]),
  related: z.array(Id).max(6).default([]),
});

export const Role = z.object({ role: line(60), org: line(100), text: line(300) });
export const Achievement = z.object({ date: line(30), place: line(40), title: line(100), text: line(300) });
export const Education = z.object({ when: line(40), school: line(120), degree: line(160), extra: line(120) });
export const Certification = z.object({ title: line(120), issuer: line(100), date: line(30), link: Url.optional() });
export const Experience = z.object({ role: line(80), org: line(100), when: line(60), text: line(600) });

export const SECTIONS = ["about", "work", "experience", "leadership", "achievements", "certifications", "stack", "education", "contact"] as const;
export type SectionId = (typeof SECTIONS)[number];

export const Section = z.object({
  id: z.enum(SECTIONS),
  label: line(24),
  title: line(80),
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
  suggestions: z.array(line(80)).max(6),
  /** Extra facts the owner approves for answers, beyond what the pages already say. */
  facts: z.array(z.object({ question: line(160), also: lines(12, 160), answer: line(600) })).max(60),
  quickTour: z.array(TourStop).max(8),
  fullTour: z.array(TourStop).max(14),
});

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
  projects: z.array(Project).max(40),
  skills: z.array(Skill).max(60),
  leadership: z.array(Role).max(20),
  achievements: z.array(Achievement).max(30),
  education: z.array(Education).max(10),
  certifications: z.array(Certification).max(40),
  experience: z.array(Experience).max(20),
  guide: Guide,
  avatar: Avatar.default(AVATAR),
}).superRefine((c, ctx) => {
  const projects = new Set(c.projects.map((p) => p.id)), skills = new Set(c.skills.map((s) => s.id));
  const problem = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  if (projects.size !== c.projects.length) problem(["projects"], "Two projects share the same address");
  if (skills.size !== c.skills.length) problem(["skills"], "Two skills share the same address");
  c.skills.forEach((s, i) => {
    s.used.forEach((u) => { if (!projects.has(u.project)) problem(["skills", i, "used"], `${s.name} refers to a project that does not exist: ${u.project}`); });
    s.related.forEach((r) => { if (!skills.has(r)) problem(["skills", i, "related"], `${s.name} refers to a skill that does not exist: ${r}`); });
  });
  for (const tour of ["quickTour", "fullTour"] as const) c.guide[tour].forEach((t, i) => {
    if (t.project && !projects.has(t.project)) problem(["guide", tour, i], `The tour visits a project that does not exist: ${t.project}`);
  });
});

export type Content = z.infer<typeof Content>;
export type Project = z.infer<typeof Project>;
export type Skill = z.infer<typeof Skill>;
export type Section = z.infer<typeof Section>;
export type Guide = z.infer<typeof Guide>;
