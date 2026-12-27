import type { Content, SectionId } from "@/lib/content/schema";
import type { Director } from "@/lib/mini/director";
import { front, scrollToElement, whenStill } from "@/lib/scroll";
import type { Call, Move, ToolName } from "./tools";

/**
 * Carries out on the page what the guide has decided to do: go somewhere, bring it into view, mark it, and have
 * Mini Harshith fly over and point. Works the same without him, so nothing depends on the 3D character.
 */
export type Reach = {
  /** Moves to another page without reloading. A case study opens over the page, and takes the place of one that is open already. */
  go(path: string): void;
  him(): Director | null;
  /** The guide's window, so that things land in the part of the screen it leaves free. */
  panel(): Element | null;
  resume(): void;
};
type Target = { path?: string; before?(): void; find(): Element | null; also?(): Element[]; /** A whole section needs no mark. */ plain?: true };

const SECTION: Partial<Record<ToolName, SectionId>> = { show_achievements: "achievements", show_certifications: "certifications", show_contact: "contact" };
const HOME: Record<string, string> = { portrait: ".portrait", "contact-form": ".contact-form", email: ".mail" };
const MOVE: Record<Move, (him: Director) => Promise<unknown>> = {
  wave: (d) => d.act("wave"), "thumbs-up": (d) => d.act("thumbs"), celebrate: (d) => d.act("celebrate"), dance: (d) => d.act("dance"), jump: (d) => d.act("jump"),
  football: (d) => d.pastime("juggle", true), stretch: (d) => d.pastime("stretch", true), laptop: (d) => d.pastime("laptop", true),
  read: (d) => d.pastime("read", true), music: (d) => d.pastime("music", true), clap: (d) => d.act("clap"),
};

const one = (selector: string) => document.querySelector(selector);
const gone = (signal: AbortSignal) => new Promise<never>((_, fail) => {
  if (signal.aborted) fail(signal.reason);
  signal.addEventListener("abort", () => fail(signal.reason), { once: true });
});
export const sleep = (ms: number, signal: AbortSignal) => Promise.race([new Promise<void>((done) => setTimeout(done, ms)), gone(signal)]);

async function until(test: () => unknown, signal: AbortSignal, ms = 10_000) {
  for (const end = performance.now() + ms; !test(); ) {
    if (performance.now() > end) return false;
    await sleep(50, signal);
  }
  return true;
}

/** Where a call leads. The values have been through tools.ts, so they are known ids and safe in a selector. */
function aim({ tool, value = "" }: Call, c: Content): Target | null {
  const here = location.pathname;
  const home = (selector: string): Target => ({ path: "/", find: () => one(selector) });
  const project = (id: string): Target =>
    here === `/projects/${id}` ? { find: () => front().querySelector("h1") } : here === "/projects" && one(`#project-${id}`) ? { find: () => one(`#project-${id}`) } : home(`#project-${id}`);
  switch (tool) {
    case "navigate_to_section": return { ...home(`#${value}`), plain: true };
    case "show_achievements": case "show_certifications": case "show_contact": return { ...home(`#${SECTION[tool]}`), plain: true };
    case "show_project": return project(value);
    case "explain_project": {
      const item = c.projects.find((p) => p.id === value), featured = item?.featured || item?.standalone;
      return featured ? { path: `/projects/${value}`, find: () => front().querySelector("h1") } : project(value);
    }
    case "find_projects": {
      const tagged = c.projects.some((p) => p.tags.includes(value));
      const fits = c.projects.filter((p) => value === "all" || (value === "featured" ? p.featured : p.tags.includes(value) || p.stack.includes(value)));
      const also = () => fits.flatMap((p) => one(`#project-${p.id}`) ?? []);
      if (here !== "/projects") return { path: "/", find: () => also()[0] ?? null, also };
      return {
        before: () => {
          const query = value === "all" || value === "featured" ? "" : `?${new URLSearchParams({ [tagged ? "type" : "tech"]: value })}`;
          history.replaceState(history.state, "", location.pathname + query);
          dispatchEvent(new Event("hk:filter"));
        },
        find: () => also()[0] ?? null, also,
      };
    }
    case "show_skill": return {
      path: "/", before: () => dispatchEvent(new CustomEvent("hk:skill", { detail: value })),
      find: () => one(`[data-about="${value}"]`),
    };
    // The cube lies on the desk, where a button marks it.
    case "highlight_element": return value === "cube" ? { ...home("#home"), also: () => [...document.querySelectorAll("[data-spot=cube]")] } : HOME[value] ? home(HOME[value]) : { find: () => front().querySelector(`#${value}`) };
    default: return null;
  }
}

let fade = 0;
/** Runs a marker pen over a heading, or draws a line around something that has none. */
export function light(els: Element[], seconds = 7) {
  clearTimeout(fade);
  document.querySelectorAll("[data-lit]").forEach((el) => el.removeAttribute("data-lit"));
  els.forEach((el) => {
    const mark = el.matches("h1") ? null : el.matches("h2, h3, h4, a, strong") ? el : (el.querySelector("h2, h3, h4, strong") ?? el);
    mark?.setAttribute("data-lit", "");
  });
  if (els.length) fade = window.setTimeout(() => light([]), seconds * 1000);
}

/** Does each thing in turn. The answer says which of them worked. */
export async function perform(calls: Call[], c: Content, reach: Reach, signal: AbortSignal): Promise<boolean[]> {
  const worked: boolean[] = calls.map(() => false);
  try {
    for (const [i, call] of calls.entries()) worked[i] = await step(call, calls[i + 1]?.tool === "highlight_element", c, reach, signal);
  } catch (e) {
    if (!signal.aborted) throw e;
  }
  return worked;
}

async function step(call: Call, passing: boolean, c: Content, reach: Reach, signal: AbortSignal) {
  const him = reach.him();
  if (call.tool === "open_resume") { reach.resume(); return true; }
  if (call.tool === "trigger_character_animation") {
    if (!him) return false;
    await Promise.race([MOVE[call.value as Move](him), gone(signal)]);
    return true;
  }
  const target = aim(call, c);
  if (!target) return false;
  if (target.path && location.pathname !== target.path) {
    reach.go(target.path);
    if (!(await until(() => location.pathname === target.path && front().querySelector("section, article"), signal))) return false;
    // In the room the camera goes up to the project's screen first.
    await until(() => !one(".over[data-from=room]:not([data-there])"), signal, 2500);
    // The scroll scenes are rebuilt for each page, and that changes how long it is.
    await document.fonts.ready;
    await sleep(320, signal);
  }
  target.before?.();
  await until(target.find, signal, 700);
  const el = target.find();
  if (!el) return false;
  if (passing) return true; // the next step points at something on this page

  const free = reach.panel()?.getBoundingClientRect().top || innerHeight;
  // On a phone a section opens with a view of the room, and his window would hide the words below it.
  const words = target.plain ? el.querySelector<HTMLElement>(".words") : null;
  if (words && words.offsetTop > free - 160) scrollToElement(words);
  else scrollToElement(el, !el.matches("section, article"), free);
  await Promise.race([whenStill(), gone(signal)]);
  const also = target.also?.(), point = also?.[0] ?? el;
  light(target.plain ? [] : (also ?? [el]));
  if (him && !him.brain.paused) await Promise.race([him.guideTo(point.matches("section, article, li") ? (point.querySelector("h2, h3, strong") ?? point) : point), gone(signal)]);
  return true;
}

/** What the visitor is looking at, so that "this project" means something. */
export function inFront(panel: Element | null) {
  const low = panel?.getBoundingClientRect().top || innerHeight;
  const at = document.elementsFromPoint(innerWidth / 2, (68 + low) / 2);
  const near = (selector: string) => at.map((el) => el.closest(selector)?.id).find(Boolean);
  return {
    page: /^\/projects\/([a-z0-9-]+)$/.exec(location.pathname)?.[1],
    project: (near("[id^=project-]") ?? (at.some((el) => el.closest(".show")) ? one(".show-rail > [data-now]")?.id : undefined))?.slice(8),
    section: near("main section[id], .over section[id]"),
  };
}
