"use client";

import { Square, Volume2, VolumeOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { handOver, lineFor, useVoice, withNarrator } from "@/lib/voice/store";

/** False in the page that the server sends, where a button could not do anything yet. */
const useAwake = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** Whoever pressed this button with the keyboard goes on with his controls when it goes away. */
const passOn = (el: HTMLButtonElement | null) => () => { if (el?.matches(":focus-visible")) handOver.due = true; };

/** In the first scene: he offers to talk. The controls take its place once he does. */
export function VoiceInvite({ note }: { note?: string }) {
  const { on, phase } = useVoice(), awake = useAwake();
  if (!awake || on || phase === "speaking" || phase === "paused") return null;
  return (
    <button type="button" className="voice-invite" ref={passOn} aria-busy={phase === "loading"} onClick={() => withNarrator((n) => n.guide(true))}>
      <i aria-hidden><Volume2 size={20} /></i><span>Let me talk you through it</span>{note && <small>{note}</small>}
    </button>
  );
}

/** In the menu bar, for whoever changes their mind further down. */
export function VoiceSwitch() {
  const { on } = useVoice(), path = usePathname();
  if (path !== "/") return null;
  return (
    <button type="button" className="voice-switch" aria-pressed={on} aria-label="Let Mini Harshith talk" title={on ? "He talks. Press to stop him." : "Let Mini Harshith talk"} onClick={() => withNarrator((n) => n.guide(!n.state.on))}>
      {on ? <Volume2 size={21} aria-hidden /> : <VolumeOff size={21} aria-hidden />}
    </button>
  );
}

/** In a case study: the short version, in his own words. */
export function VoiceListen({ project }: { project: string }) {
  const { line, phase } = useVoice(), awake = useAwake(), id = `project-${project}`, mine = line?.id === id && phase !== "quiet";
  if (!awake) return null;
  const press = () => withNarrator((n) => { const own = lineFor(id); if (mine) n.skip(); else if (own) n.say(own); });
  return <button type="button" className="btn" onClick={press}>{mine ? <Square size={15} aria-hidden /> : <Volume2 size={18} aria-hidden />} {mine ? "Stop" : "Listen"}</button>;
}
