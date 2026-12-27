import type { Content } from "@/lib/content/schema";

/**
 * Everything the guide may do. His own rules, the text model and the voice model all go through check(), which
 * drops any tool that is not on this list, any tool the owner has switched off, and any value that is not on the
 * published site. Nothing here can write, reach the Studio or run code.
 */
export const TOOL_NAMES = [
  "navigate_to_section", "find_projects", "show_project", "explain_project", "show_skill", "show_achievements",
  "show_certifications", "open_resume", "show_contact", "start_guided_tour", "start_quick_tour",
  "highlight_element", "trigger_character_animation",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];
export type Call = { tool: ToolName; value?: string };

/** Parts of a page that can be pointed at. The key is the element's id, the text is what he calls it. */
export const HOME_PARTS = { cube: "the cube", portrait: "his picture", "contact-form": "the contact form", email: "his email address" };
export const CASE_PARTS = {
  overview: "what it is", problem: "the problem", approach: "the solution", architecture: "the architecture", features: "what it does", "how-it-works": "how it works", demo: "the working demo",
  video: "the video", screenshots: "the screenshots", decisions: "the decisions", challenges: "what was hard", results: "where it stands",
  "next-steps": "what comes next", "built-with": "what it is built with", role: "his part",
};
const PARTS: Record<string, string> = { ...HOME_PARTS, ...CASE_PARTS };

export const MOVES = ["wave", "thumbs-up", "celebrate", "dance", "jump", "football", "stretch", "laptop", "read", "music", "clap"] as const;
export type Move = (typeof MOVES)[number];

type Tool = {
  /** For the language models. */
  about: string;
  arg?: string;
  values?: (c: Content) => string[];
  /** For the visitor, once it has happened. */
  done?: (c: Content, value: string) => string;
};

const project = (c: Content, id: string) => c.projects.find((p) => p.id === id);

export const TOOLS: Record<ToolName, Tool> = {
  navigate_to_section: {
    about: "Scroll to a section of the home page. \"home\" is the top of the page.",
    arg: "section_id", values: (c) => ["home", ...c.sections.map((s) => s.id)],
    done: (c, v) => `Went to ${c.sections.find((s) => s.id === v)?.label ?? "the top of the page"}`,
  },
  find_projects: {
    about: "Show the projects of one kind or built with one technology, all highlighted. \"featured\" is the ones with a case study.",
    arg: "category", values: (c) => ["all", "featured", ...new Set(c.projects.flatMap((p) => [...p.tags, ...p.stack]))],
    done: (c, v) => v === "all" ? "Showed every project" : v === "featured" ? "Showed the main projects"
      : c.projects.some((p) => p.tags.includes(v)) ? `Highlighted the ${v} projects` : `Highlighted the projects that use ${v}`,
  },
  show_project: {
    about: "Go to one project and point at it.",
    arg: "project_id", values: (c) => c.projects.map((p) => p.id),
    done: (c, v) => `Went to ${project(c, v)?.name}`,
  },
  explain_project: {
    about: "Open a project's case study page, for questions about how it works or why it was built that way.",
    arg: "project_id", values: (c) => c.projects.map((p) => p.id),
    done: (c, v) => (project(c, v)?.featured ? `Opened the ${project(c, v)!.name} case study` : `Went to ${project(c, v)?.name}`),
  },
  show_skill: {
    about: "Open one skill, with the projects that used it.",
    arg: "skill_id", values: (c) => c.skills.map((s) => s.id),
    done: (c, v) => `Opened ${c.skills.find((s) => s.id === v)?.name} in the skills`,
  },
  show_achievements: { about: "Go to hackathon and contest results.", done: () => "Went to the achievements" },
  show_certifications: { about: "Go to certifications. Only useful when some are published.", done: () => "Went to the certifications" },
  open_resume: { about: "Open the résumé on screen.", done: () => "Opened the résumé" },
  show_contact: { about: "Go to the contact form and contact links.", done: () => "Went to the contact form" },
  start_guided_tour: { about: "Start the full tour of the site.", done: () => "Started the full tour" },
  start_quick_tour: { about: "Start the short tour for someone in a hurry, such as a recruiter.", done: () => "Started the quick tour" },
  highlight_element: {
    about: "Point at one part of the page. Case study parts need explain_project first, unless that page is already open.",
    arg: "element_id", values: () => Object.keys(PARTS),
    done: (_, v) => `Pointed at ${PARTS[v]}`,
  },
  trigger_character_animation: { about: "Move or play, only when asked to.", arg: "animation_id", values: () => [...MOVES] },
};

/** Turns a request from anywhere into something safe to carry out, or nothing. */
export function check(name: unknown, args: unknown, c: Content): Call | null {
  if (typeof name !== "string" || !Object.hasOwn(TOOLS, name) || !c.guide.tools.includes(name as ToolName)) return null;
  const tool = TOOLS[name as ToolName];
  if (!tool.arg) return { tool: name as ToolName };
  const value = args && typeof args === "object" && Object.hasOwn(args, tool.arg) ? (args as Record<string, unknown>)[tool.arg] : undefined;
  return typeof value === "string" && tool.values!(c).includes(value) ? { tool: name as ToolName, value } : null;
}

/** The same check for a call written as { tool, value }. */
export const checkCall = (call: { tool: string; value?: string | null }, c: Content) =>
  check(call.tool, { [Object.hasOwn(TOOLS, call.tool) ? TOOLS[call.tool as ToolName].arg ?? "" : ""]: call.value }, c);

/** What a call brings up, for the owner's counts. Nothing for calls that only move him. */
export function brings({ tool, value }: Call) {
  if (tool === "show_project" || tool === "explain_project") return `project/${value}`;
  if (tool === "show_skill") return `skill/${value}`;
  const section = { navigate_to_section: value, show_achievements: "achievements", show_certifications: "certifications", show_contact: "contact" }[tool as string];
  return section ? `section/${section}` : null;
}

export const receipt = (call: Call, c: Content) => TOOLS[call.tool].done?.(c, call.value ?? "") ?? null;

/** The tools as the voice model wants them described. */
export const functions = (c: Content) => c.guide.tools.map((name) => {
  const { about, arg, values } = TOOLS[name];
  return {
    type: "function" as const, name, description: about,
    parameters: { type: "object", properties: arg ? { [arg]: { type: "string", enum: values!(c) } } : {}, required: arg ? [arg] : [], additionalProperties: false },
  };
});
