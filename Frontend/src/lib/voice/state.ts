import type { Line, Timing } from "./take";

export type Phase = "quiet" | "loading" | "speaking" | "paused";
/** Everything the page shows about his voice. */
export type State = {
  /** He introduces each scene by himself once the visitor stays there. */
  on: boolean;
  phase: Phase;
  /** What he is saying, or has just said here. */
  line: Line | null;
  timing: Timing | null;
  /** There is no sound for this line, so he only moves his mouth and the captions say it. */
  silent: boolean;
  muted: boolean;
  captions: boolean;
  /** Something else has the floor, such as the guide. */
  hushed: boolean;
};
export const QUIET: State = { on: false, phase: "quiet", line: null, timing: null, silent: false, muted: false, captions: true, hushed: false };
