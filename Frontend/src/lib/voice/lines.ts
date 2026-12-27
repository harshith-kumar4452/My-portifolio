import type { Content } from "@/lib/content/schema";
import { studies } from "@/lib/content/visible";
import recorded from "./recorded.json";
import { keyOf, type Line } from "./take";

/** The voices that come with the site: their names, and how long each recorded line takes. Made by /voice/make.py. */
export const SPEAKERS: Record<string, { name: string; about: string; timed: boolean; lines: Record<string, number> }> = recorded;

/** The recording of a wording: the owner's own one, then the chosen voice's. A wording that nobody has recorded has none. */
export function recordingOf({ voice }: Pick<Content, "voice">, text: string): Pick<Line, "src" | "timed"> {
  const key = keyOf(text), own = voice.own.find((o) => o.key === key), speaker = SPEAKERS[voice.speaker];
  if (own) return { src: own.src, timed: false };
  return speaker?.lines[key] ? { src: `/voice/${voice.speaker}/${key}.mp3`, timed: speaker.timed } : { src: null, timed: false };
}

/** Everything he can say on the site, by where he says it. */
export function linesOf(c: Content): Record<string, Line> {
  if (!c.voice.on) return {};
  const all: { id: string; text?: string; name?: string }[] = [
    { id: "home", text: c.voice.lines.home },
    ...c.sections.filter((s) => s.shown).flatMap(({ id }) => [{ id, text: c.voice.lines[id] }, ...(id === "questions" ? [{ id: "thanks", text: c.voice.lines.thanks }] : [])]),
    ...studies(c).map((p) => ({ id: `project-${p.id}`, text: p.talk, name: p.name })),
  ];
  return Object.fromEntries(all.flatMap(({ id, text, name }) => (text ? [[id, { id, text, name, ...recordingOf(c, text) }]] : [])));
}
