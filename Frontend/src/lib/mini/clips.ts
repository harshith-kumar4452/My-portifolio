import data from "./clips.json";

/** Written by character/build.py, so names and lengths always match the exported model. */
export type ClipName = keyof typeof data.clips;
export const CLIPS: Record<ClipName, { seconds: number; loop: boolean }> = data.clips;
/** Ground speed, in figure units a second, at which his feet do not slide. */
export const SPEED = data.speed;
/** How high a seat has to be for his feet to reach the ground. */
export const SEAT = data.seat;
