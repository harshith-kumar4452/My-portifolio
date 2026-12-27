import { useSyncExternalStore } from "react";
import type { Narrator } from "./narrator";
import { QUIET, type State } from "./state";
import type { Line } from "./take";

/**
 * The page's side of his voice. Nothing that makes him speak is fetched before somebody wants to hear him, and nothing
 * here depends on the 3D room: without it the captions and the sound are the same.
 */
const PREFS = "hk-voice";
let narrator: Narrator | null = null;
let coming: Promise<Narrator> | null = null;
let before: State = QUIET;
let lines: Record<string, Line> = {};
const listeners = new Set<() => void>(), hushes = new Set<string>();
const tell = () => listeners.forEach((f) => f());

export const getVoice = () => narrator?.state ?? before;
export const getNarrator = () => narrator;
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useVoice = () => useSyncExternalStore(subscribe, getVoice, () => QUIET);
export const useNarrator = () => useSyncExternalStore(subscribe, getNarrator, () => null);

/** What he can say, by scene ("home", "about") and by project ("project-maarg"). */
export const setLines = (all: Record<string, Line>) => { lines = all; };
export const lineFor = (id: string) => lines[id] ?? null;

function prefs(): Pick<State, "muted" | "captions"> {
  try { const p = JSON.parse(localStorage.getItem(PREFS) ?? "{}"); return { muted: p.muted === true, captions: p.captions !== false }; } catch { return { muted: false, captions: true }; }
}

/** Browsers only let a page make sounds from the moment somebody presses something, so this happens in the click itself. */
function openSound() {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) nav.audioSession.type = "playback"; // on a silenced iPhone too: they have just asked to hear it
  try { const ctx = new AudioContext(); void ctx.resume(); return ctx; } catch { return null; }
}

/** Somebody who uses the keyboard has pressed a button that is gone now. His controls take over, once they are there. */
export const handOver = { due: false };

/** Gives the narrator something to do, and fetches him first if this is the first time. Call it in the click that asks for it. */
export function withNarrator(f: (n: Narrator) => void) {
  if (narrator) return f(narrator);
  before = { ...before, phase: "loading" };
  tell();
  if (!coming) {
    const sound = openSound();
    coming = Promise.all([import("./narrator"), import("./player")]).then(([{ Narrator }, { Player }]) => {
      const n = new Narrator(new Player(sound), prefs());
      n.subscribe(() => {
        const { muted, captions } = n.state, was = prefs();
        if (was.muted !== muted || was.captions !== captions) try { localStorage.setItem(PREFS, JSON.stringify({ muted, captions })); } catch {}
        tell();
      });
      hushes.forEach((why) => n.hush(why, true));
      narrator = n;
      tell();
      return n;
    });
    coming.catch(() => { coming = null; before = QUIET; tell(); });
  }
  void coming.then(f, () => {});
}

/** The guide, the cube and whatever else needs quiet. It may be asked for long before he has said anything. */
export function hush(why: string, yes: boolean) {
  if (yes) hushes.add(why); else hushes.delete(why);
  narrator?.hush(why, yes);
}
