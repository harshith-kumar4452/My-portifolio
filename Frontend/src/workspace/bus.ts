import type { Stage } from "./stage";

/** The parts of the page meet the 3D room here. It may arrive late or never, so everything works without it. */
let stage: Stage | null = null;
const waiting = new Set<(s: Stage | null) => void>();

export function setStage(s: Stage | null) {
  stage = s;
  if (process.env.NODE_ENV === "development") Object.assign(window, { stage: s }); // to look around in it
  waiting.forEach((f) => f(s));
}

/** Runs something with the room once it is there, and undoes it when the room goes. */
export function withStage(f: (s: Stage) => (() => void) | void) {
  let undo: (() => void) | void;
  const run = (s: Stage | null) => { undo?.(); undo = s ? f(s) : undefined; };
  waiting.add(run);
  if (stage) run(stage);
  return () => { waiting.delete(run); undo?.(); };
}
export const getStage = () => stage;

/** How much of the window something at its foot takes up, such as the guide. The room and the projects move into the rest. */
let floor = 0;
export const getFloor = () => floor;
export function setFloor(px: number) {
  floor = px;
  const root = document.documentElement;
  root.style.setProperty("--floor", `${px}px`);
  root.toggleAttribute("data-floor", px > 0);
}

/** The project in the middle of the wall. */
let shown = "";
const watching = new Set<(id: string) => void>();
export function setShown(id: string) { shown = id; watching.forEach((f) => f(id)); }
export function onShown(f: (id: string) => void) { watching.add(f); f(shown); return () => { watching.delete(f); }; }
