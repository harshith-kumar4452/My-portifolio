import type { SectionId } from "@/lib/content/schema";
import type { ClipName } from "@/lib/mini/clips";

/**
 * The room, in metres. x runs along the back wall, y is up and z comes towards the visitor. The scripts that build the
 * model in Blender (see /workspace) use the same numbers, so a place here is a place there.
 */
export type V3 = readonly [number, number, number];
/** A place on the floor and the way someone faces there: 0 looks at the visitor, a quarter turn looks right. */
export type Mark = { x: number; z: number; yaw: number };

export const ROOM = { left: -4.2, right: 4.2, back: -3.2, front: 6, height: 2.9 };
/** The window in the left wall. */
export const WINDOW = { back: -2.5, front: 1.4, low: 0.44, high: 2.68 };
export const DESK = { x: -2.2, z: -2.72, width: 1.9, depth: 0.78, height: 0.74 };
/** Where the chair turns, how high it is, and which way it faces: at the desk, before he gets up, to look round at a visitor, and to talk to somebody by the desk. */
export const SEAT = { x: -2.2, z: -2.02, height: 0.46, desk: Math.PI, out: 0.62, hello: 0.72, talk: 1.16 };
// The mid-century chair built into the room by the window.
export const LOUNGE = { x: -3.2, z: 0.12, out: 112 * Math.PI / 180 };
export const KEYS: V3 = [-2.2, 0.765, -2.47];
export const SCREENS: V3 = [-2.2, 1.14, -2.9];
/** Six bays, two across and three down, in the order of the skill groups. */
export const SHELF = { x: 0.62, z: -3.02, width: 2.3, height: 2.16, across: 2, down: 3 };
export const bay = (i: number): V3 => [SHELF.x + (i % 2 ? 0.56 : -0.56), 1.79 - Math.floor(i / 2) * 0.69, SHELF.z];

/** Framed names of the two schools on the back wall, lanyards on hooks in the corner, and framed results on the long wall. */
export const SCHOOLS: V3[] = [[2.72, 1.6, -3.17], [3.36, 1.6, -3.17]];
export const HOOKS: V3[] = [[4.17, 1.86, -2.55], [4.17, 1.86, -2.2], [4.17, 1.86, -1.85]];
export const PRINTS: V3[] = [[4.17, 1.55, -1.25], [4.17, 1.55, -0.65], [4.17, 1.55, -0.05]];

/** The jar of questions on the small table by the window. Its foot stands on the table top, and `neck` is how wide its mouth is. */
export const JAR = { x: -3.66, y: 0.462, z: -0.78, radius: 0.15, height: 0.37, neck: 0.12 };
/** A sheet of paper before it is folded twice to go in there. */
export const PAPER = { w: 0.25, h: 0.18 };

/** Things on the desk that can be pressed. He can be too, wherever he is. */
export const SPOTS = { monitor: [-1.878, 1.165, -2.918], notes: [-1.84, 0.765, -2.36], cube: [-1.41, 0.86, -2.45] } satisfies Record<string, V3>;

/** One framing. `sx` and `sy` move the subject off centre, in shares of the screen, to leave room for the words. */
export type Shot = { eye: V3; at: V3; fov: number; sx: number; sy: number };
export type Act = "type" | "talk" | "show" | "present";
export type Station = {
  /** At the start and at the end of the section. The camera drifts from one to the other while the visitor reads. */
  wide: readonly [Shot, Shot];
  tall: readonly [Shot, Shot];
  /** On phones his captions lie across the top of the window. Where they would cover his face, the camera goes to this place while he talks. */
  under?: Shot;
  /** Where he waits. Without a mark he sits at his desk. */
  mark?: Mark;
  /** On phones there is less room, so he may stand closer. */
  markTall?: Mark;
  act: Act;
  /** What he does once when he gets there. */
  hello?: ClipName;
  /** What he shows, if it is not something that changes with the page. */
  show?: V3;
  /** How late it is: 0 is the last sun, 1 is night. */
  hour: number;
  /** A point the camera passes on its way here, so that it never cuts through him or a wall. */
  via?: V3;
};

const shot = (eye: V3, at: V3, fov: number, sx = 0, sy = 0): Shot => ({ eye, at, fov, sx, sy });

export const READING: Station = {
  wide: [shot([-0.68, 1.43, 1.38], [-2.92, .82, .03], 42, .185, 0), shot([-.9, 1.41, 1.27], [-2.91, .8, .02], 42, .185, 0)],
  tall: [shot([.1, 1.75, 1.48], [-2.94, .88, .01], 53, 0, .18), shot([-.12, 1.65, 1.35], [-2.94, .85, .01], 53, 0, .18)],
  act: "talk", hour: 1,
};
export const HOME: Station = {
  wide: [shot([1.15, 1.72, 2.9], [-1.95, 1.0, -2.2], 37, 0.15, 0.02), shot([0.35, 1.6, 1.5], [-2.0, 1.02, -2.2], 37, 0.15, 0.02)],
  tall: [shot([0.5, 1.66, 2.6], [-2.05, 1.0, -2.2], 46, 0, 0.17), shot([0.0, 1.58, 1.5], [-2.1, 1.02, -2.2], 46, 0, 0.17)],
  act: "type", hour: 0,
};

/** Experience and leadership share a corner, and so do results and certificates. */
const CORNER: Station = {
  wide: [shot([1.0, 1.5, 0.5], [3.7, 1.28, -2.35], 40, 0.15, 0), shot([1.2, 1.5, 0.25], [3.72, 1.3, -2.32], 40, 0.15, 0)],
  tall: [shot([1.0, 1.55, 0.6], [3.75, 1.3, -2.3], 50, 0, 0.19), shot([1.1, 1.55, 0.5], [3.75, 1.32, -2.3], 50, 0, 0.19)],
  mark: { x: 2.75, z: -1.9, yaw: -0.62 }, act: "talk", hello: "thumbs", hour: 0.52,
};
const RESULTS: Station = {
  wide: [shot([-0.6, 1.5, 0.6], [3.93, 1.34, -1.51], 40, 0.16, 0), shot([-0.3, 1.5, 0.45], [3.95, 1.36, -1.45], 40, 0.16, 0)],
  tall: [shot([-0.7, 1.55, 0.7], [4.12, 1.36, -1.05], 50, 0, 0.19), shot([-0.6, 1.55, 0.65], [4.12, 1.38, -1.05], 50, 0, 0.19)],
  mark: { x: 3.35, z: -1.75, yaw: -0.75 }, act: "show", show: [4.12, 1.5, -0.65], hour: 0.6,
};

export const STATIONS: Record<SectionId, Station> = {
  about: {
    wide: [shot([-1.75, 1.5, 3.0], [-0.35, 1.16, 0.1], 36, -0.17, 0), shot([-1.45, 1.48, 2.75], [-0.35, 1.18, 0.1], 34, -0.17, 0)],
    tall: [shot([-1.3, 1.5, 3.1], [-0.35, 1.1, 0.1], 46, 0, 0.17), shot([-1.15, 1.5, 2.9], [-0.35, 1.12, 0.1], 46, 0, 0.17)],
    mark: { x: -0.35, z: 0.1, yaw: -0.42 }, act: "talk", hello: "wave", hour: 0.14, via: [-0.2, 1.62, 2.7],
  },
  stack: {
    wide: [shot([0.45, 1.5, 2.0], [1.0, 1.16, -3.0], 40, 0.19, 0), shot([0.7, 1.38, 1.6], [1.0, 1.05, -3.0], 40, 0.19, 0)],
    tall: [shot([0.9, 1.55, 3.1], [0.86, 1.2, -3.0], 52, 0, 0.2), shot([0.9, 1.4, 2.8], [0.86, 1.05, -3.0], 52, 0, 0.2)],
    mark: { x: 2.0, z: -2.2, yaw: -0.45 }, act: "show", hour: 0.3,
  },
  education: {
    wide: [shot([3.0, 1.5, 0.9], [2.95, 1.25, -3.1], 36, -0.17, 0), shot([3.05, 1.5, 0.6], [2.95, 1.28, -3.1], 36, -0.17, 0)],
    tall: [shot([2.95, 1.55, 1.6], [2.92, 1.3, -3.1], 50, 0, 0.19), shot([2.95, 1.55, 1.4], [2.92, 1.32, -3.1], 50, 0, 0.19)],
    mark: { x: 2.3, z: -2.5, yaw: 0.2 }, act: "show", show: [3.2, 1.62, -3.15], hour: 0.42,
  },
  experience: CORNER,
  leadership: CORNER,
  achievements: RESULTS,
  certifications: RESULTS,
  work: {
    wide: [shot([-1.1, 1.45, 1.25], [4.2, 1.28, 1.25], 38, 0, 0), shot([-0.9, 1.45, 1.35], [4.2, 1.28, 1.35], 38, 0, 0)],
    // A phone shows one screen at a time, hung higher, and he stands under its corner.
    tall: [shot([-1.38, 1.72, 1.7], [4.2, 1.72, 1.7], 50, 0, 0.17), shot([-1.3, 1.72, 1.7], [4.2, 1.72, 1.7], 50, 0, 0.17)],
    mark: { x: 2.55, z: -0.42, yaw: -1.2 }, markTall: { x: 2.62, z: 1.2, yaw: -1.3 }, act: "present", hour: 0.72,
  },
  questions: {
    wide: [shot([-1.9, 1.06, -0.18], [-3.66, 0.86, -0.95], 42, -0.25, 0), shot([-2.0, 1.03, -0.24], [-3.66, 0.85, -0.95], 42, -0.25, 0)],
    tall: [shot([-1.42, 1.12, -0.2], [-3.68, 0.84, -1.12], 46, 0.02, 0.18), shot([-1.5, 1.1, -0.24], [-3.68, 0.84, -1.12], 46, 0.02, 0.18)],
    under: shot([-0.8, 1.24, 0.14], [-3.68, 1.02, -1.06], 56, 0.02, 0.125),
    mark: { x: -3.62, z: -1.42, yaw: 0.95 }, act: "show", show: [JAR.x, JAR.y + JAR.height * 0.75, JAR.z], hour: 0.88, via: [0.6, 1.6, 2.2],
  },
  contact: {
    wide: [shot([0.42, 1.46, -1.05], [-2.12, 1.06, -1.95], 38, 0.17, 0), shot([0.15, 1.42, -1.25], [-2.12, 1.06, -1.95], 38, 0.17, 0)],
    tall: [shot([-0.1, 1.46, -0.95], [-2.15, 1.02, -1.95], 50, 0, 0.18), shot([-0.3, 1.42, -1.1], [-2.15, 1.02, -1.95], 50, 0, 0.18)],
    under: shot([0.1, 1.48, -0.85], [-2.15, 1.02, -1.95], 52, 0, 0.1),
    act: "talk", hello: "wave", hour: 1, via: [1.1, 1.6, 0.5],
  },
};
