import type { Content } from "@/lib/content/schema";
import { studies } from "@/lib/content/visible";
import { recordingOf } from "@/lib/voice/lines";
import { keyOf, type Line } from "@/lib/voice/take";

/** One thing he can say, and where in the content its words are. The id is also the name its recording needs. */
export type Said = Line & { at: string; key: string; /** The project it is about, or nothing for a place. */ about?: string; mine: boolean };

/** Everything he says on the site as it is written now, in the order of the page. Places without words are in it too. */
export function sayings(c: Content): Said[] {
  const one = (id: string, at: string, text = "", about?: string): Said => {
    const key = keyOf(text), words = text.trim();
    return { id, at, text, key, about, name: about, mine: !!words && c.voice.own.some((o) => o.key === key), ...(words ? recordingOf(c, text) : { src: null, timed: false }) };
  };
  return [
    one("home", "voice.lines.home", c.voice.lines.home),
    ...c.sections.filter((x) => x.shown).flatMap(({ id }) => [one(id, `voice.lines.${id}`, c.voice.lines[id]), ...(id === "questions" ? [one("thanks", "voice.lines.thanks", c.voice.lines.thanks)] : [])]),
    ...studies(c).map((p) => one(`project-${p.id}`, `projects.${c.projects.findIndex((x) => x.id === p.id)}.talk`, p.talk, p.name)),
  ];
}

/** The line a recording is meant for, by its file name: "home.mp3", "Project Maarg.wav" or "03 about.m4a". */
export function meantFor(file: string, all: Said[]) {
  const name = file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^(\d+-)?-*|-+$/g, "");
  return all.find((l) => l.text.trim() && l.id === name);
}

/** The recordings with this one in place of any other of the same words. */
export const withOwn = (own: Content["voice"]["own"], key: string, src: string) => [...own.filter((o) => o.key !== key), { key, src }];
/** Recordings of words that he does not say any more. */
export const leftOver = (c: Content) => { const now = new Set(sayings(c).map((l) => l.key)); return c.voice.own.filter((o) => !now.has(o.key)); };

/** The words to record, for whoever or whatever speaks them. */
export const script = (all: Said[]) => [
  "What Mini Harshith says on the site.",
  "Record each part by itself, in exactly these words, because the captions show them. Give each file the name above its words.",
  "MP3, M4A, OGG and WAV all work. Then upload them together in the Studio, under Voice.",
  ...all.filter((l) => l.text.trim()).map((l) => `\n${l.id}.mp3\n${l.text.trim()}`), "",
].join("\n");
