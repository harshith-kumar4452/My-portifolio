import { describe, expect, it } from "vitest";
import { bundled } from "@/lib/content/bundled";
import { complete } from "@/lib/content/complete";
import { Avatar, type Content } from "@/lib/content/schema";
import { LOOK } from "@/lib/mini/look";
import { linesOf } from "@/lib/voice/lines";
import { keyOf } from "@/lib/voice/take";
import { FACE, signOf, upToDate } from "@/studio/portrait";
import { leftOver, meantFor, sayings, script, withOwn } from "@/studio/voice";

const withVoice = (voice: Partial<Content["voice"]>): Content => ({ ...bundled, voice: { ...bundled.voice, ...voice } });

describe("the page about his voice", () => {
  it("lists exactly the lines that he says on the site, in the same order", () => {
    const all = sayings(bundled), said = all.filter((l) => l.text.trim());
    expect(said.map((l) => l.id)).toEqual(Object.keys(linesOf(bundled)));
    for (const l of said) expect(l).toMatchObject(linesOf(bundled)[l.id]);
    expect(all.find((l) => l.id === "project-maarg")).toMatchObject({ about: "Maarg", at: "projects.0.talk", mine: false });
  });

  it("finds the line that a file is meant for by its name", () => {
    const all = sayings(bundled), id = (file: string) => meantFor(file, all)?.id;
    expect([id("home.mp3"), id("About.WAV"), id("03 about.m4a"), id("Project Maarg.mp3"), id("project_learning_hub.ogg")]).toEqual(["home", "about", "about", "project-maarg", "project-learning-hub"]);
    expect([id("recording 7.mp3"), id("maarg.mp3"), id(".mp3")]).toEqual([undefined, undefined, undefined]);
    // A place without words has nothing to record.
    expect(meantFor("home.mp3", sayings(withVoice({ lines: { ...bundled.voice.lines, home: "" } })))).toBeUndefined();
  });

  it("uses one recording for each wording, and notices the ones that no longer fit", () => {
    const key = keyOf(bundled.voice.lines.home!), own = withOwn(withOwn([], key, "/files/a-000000000000.mp3"), key, "/files/b-000000000000.mp3");
    expect(own).toEqual([{ key, src: "/files/b-000000000000.mp3" }]);
    expect(sayings(withVoice({ own }))[0]).toMatchObject({ id: "home", mine: true, src: "/files/b-000000000000.mp3", timed: false });
    expect(leftOver(withVoice({ own }))).toEqual([]);
    const changed = withVoice({ own, lines: { ...bundled.voice.lines, home: "Something else now." } });
    expect(sayings(changed)[0]).toMatchObject({ mine: false, src: null });
    expect(leftOver(changed)).toEqual(own);
  });

  it("writes down every word to record, under the name of its file", () => {
    const text = script(sayings(bundled));
    for (const l of sayings(bundled).filter((l) => l.text)) expect(text).toContain(`\n${l.id}.mp3\n${l.text}\n`);
  });
});

describe("the picture on his button", () => {
  it("is known to be of these looks, or of others", () => {
    const { face, ...look } = bundled.avatar;
    expect(face).toBe(FACE);
    expect(upToDate(bundled.avatar)).toBe(true);
    expect(signOf(look)).toBe(signOf(LOOK));
    const green = { ...bundled.avatar, colours: { jacket: "#1f5f3a" } }, sign = signOf(green);
    expect(upToDate(green)).toBe(false);
    expect(upToDate({ ...green, face: `/files/mini-harshith-${sign}-0123456789ab.webp` })).toBe(true);
    expect(upToDate({ ...bundled.avatar, face: `/files/mini-harshith-${sign}-0123456789ab.webp` })).toBe(false);
  });

  it("does not depend on the order of choices, or on what cannot be seen in it", () => {
    const a = bundled.avatar;
    expect(signOf({ ...a, extras: ["watch", "letter"] })).toBe(signOf({ ...a, extras: ["letter", "watch"] }));
    expect(signOf({ ...a, colours: { tee: "#ffffff", jacket: "#000000" } })).toBe(signOf({ ...a, colours: { jacket: "#000000", tee: "#ffffff" } }));
    expect(signOf({ ...a, expression: "grin" })).not.toBe(signOf(a));
  });

  it("still reads content that was saved with a picture for devices without 3D", () => {
    const old = { ...bundled, avatar: { ...bundled.avatar, still: "/character/mini-harshith.webp" } };
    expect(Avatar.safeParse(complete(old, bundled).avatar).success).toBe(true);
  });
});
