import { describe, expect, it } from "vitest";
import { bundled } from "@/lib/content";
import { complete } from "@/lib/content/complete";
import { Content, type Project } from "@/lib/content/schema";
import { inspect } from "@/lib/studio/uploads";
import { clear, counterpart, get, idFor, insert, keyOf, move, put, same, without } from "@/studio/paths";
import { lasting, NAMES, ranked, scale, spans, stretch, times } from "@/studio/visits";
import { changes, hasWords, pageOf, placeOf } from "@/studio/words";

const edited = (at: string, value: unknown) => put(bundled, at, value);

describe("places in the draft", () => {
  it("finds and changes one thing, and leaves the original alone", () => {
    const next = edited("projects.0.name", "Other");
    expect(get(next, "projects.0.name")).toBe("Other");
    expect(bundled.projects[0].name).toBe("Maarg");
    expect(next.projects[1]).toBe(bundled.projects[1]); // what did not change is the same object, so nothing is drawn again
    expect(get(bundled, "projects.99.name")).toBeUndefined();
    expect("code" in edited("projects.0.code", undefined).projects[0]).toBe(false);
  });

  it("keeps the key of a row while it is edited and moved", () => {
    const key = keyOf(bundled.projects[1]), next = edited("projects.1.summary", "New");
    expect(keyOf(next.projects[1])).toBe(key);
    expect(move(next.projects, 1, 3).map(keyOf).indexOf(key)).toBe(3);
  });

  it("moves, inserts and takes out", () => {
    expect(move(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(move(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(insert(["a", "c"], 1, "b")).toEqual(["a", "b", "c"]);
    expect(without(["a", "b"], 0)).toEqual(["b"]);
  });

  it("takes an optional thing away with its last field", () => {
    const some = edited("projects.0.overview", { what: "a", who: "b" });
    const less = clear(some, "projects.0.overview.who");
    expect(less.projects[0].overview).toEqual({ what: "a" });
    expect("overview" in clear(less, "projects.0.overview.what").projects[0]).toBe(false);
    expect(clear({ list: [{ a: 1 }] }, "list.0.a")).toEqual({ list: [{}] }); // a row stays, for its remove button
  });

  it("sees whether two things say the same, whatever order they are written in", () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(same({ a: 1 }, { a: 1, b: undefined })).toBe(true);
    expect(same([1, 2], [2, 1])).toBe(false);
    expect(same({ a: 1 }, null)).toBe(false);
  });

  it("compares a project with itself on the site, wherever it stands in the list", () => {
    const draft = { ...bundled, projects: move(bundled.projects, 0, 2) };
    expect(counterpart(bundled, draft, "projects.2.name")).toBe("Maarg");
    expect(counterpart(bundled, edited("projects.0.id", "fresh"), "projects.0.name")).toBeUndefined();
  });

  it("completes content that was saved before the site gained something", () => {
    const old = JSON.parse(JSON.stringify(bundled));
    delete old.site; delete old.avatar.greeting; delete old.projects[0].decisions;
    const now = complete(old, bundled);
    expect(Content.safeParse(now).success).toBe(true);
    expect(now.site).toEqual(bundled.site);
    expect(now.projects[0].decisions).toEqual([]);
    expect(Content.safeParse(complete("nonsense", bundled)).success).toBe(true);
  });

  it("refreshes an old Maarg entry once and preserves future Studio edits", () => {
    const old = structuredClone(bundled);
    delete old.contentRevision;
    const maarg = old.projects.find(p => p.id === "maarg")!;
    maarg.summary = "Finds misplaced shipments and sends them home on vehicles already heading that way.";
    delete maarg.live;
    const upgraded = Content.parse(complete(old, bundled));
    expect(upgraded.contentRevision).toBe(1);
    expect(upgraded.projects.find(p => p.id === "maarg")?.live).toBe("https://maarg-umber.vercel.app/");
    const project = upgraded.projects.find(p => p.id === "maarg")!;
    project.live = "https://new.example.com/";
    delete project.code;
    project.note = "My new project note";
    project.next = ["My next step"];
    project.built = [];
    const reloaded = Content.parse(complete(JSON.parse(JSON.stringify(upgraded)), bundled));
    expect(reloaded.projects.find(p => p.id === "maarg")).toEqual(project);
    expect(reloaded.projects.find(p => p.id === "maarg")?.code).toBeUndefined();
  });

  it("does not re-add a project deliberately removed from current Studio content", () => {
    const current = structuredClone(bundled);
    current.projects = current.projects.filter(p => p.id !== "trevia");
    expect(complete(current, bundled).projects.some(p => p.id === "trevia")).toBe(false);
  });

  it("makes addresses from names", () => {
    expect(idFor("Résumé Reader!", [])).toBe("resume-reader");
    expect(idFor("C++", ["c"])).toBe("cpp");
    expect(idFor("C#", [])).toBe("c-sharp");
    expect(idFor("Maarg", ["maarg", "maarg-2"])).toBe("maarg-3");
    expect(idFor("मार्ग", [])).toBe("item");
    expect(idFor("a".repeat(39) + " b", [])).toBe("a".repeat(39));
  });
});

describe("words for places", () => {
  // One of everything that the content may hold, so that no field can be forgotten.
  const file = { src: "/files/x.pdf" }, picture = { src: "/files/x.webp", alt: "x" };
  const all: Content = {
    ...bundled,
    experience: [{ role: "r", org: "o", when: "w", text: "t" }], certifications: [{ title: "t", issuer: "i", date: "d", link: "https://a.b", file: file.src }],
    achievements: [{ ...bundled.achievements[0], link: "https://a.b", file: file.src }],
    projects: [{ ...bundled.projects[0], code: "https://a.b", live: "https://a.b", note: "n", say: "s", diagram: picture, video: { src: "/files/x.mp4", about: "x" }, demo: "delay", team: ["x"] } as Project],
    skills: [{ ...bundled.skills[0], icon: "/files/x.webp" }], sections: bundled.sections.map((s) => ({ ...s, accent: "x" })),
  };
  const leaves = (v: unknown, at = ""): string[] => (v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => leaves(x, at ? `${at}.${k}` : k)) : [at]);

  it("has a name for every field there is", () => {
    const own = /^(contentRevision$|sections\.\d+\.id|avatar\.colours)/; // not a field, and named by a list of its own
    const missing = leaves(all).filter((at) => !own.test(at)).map((at) => at.replace(/\.\d+$/, "")).filter((at) => !hasWords(at));
    expect([...new Set(missing)]).toEqual([]);
  });

  it("says where a place is", () => {
    expect(placeOf(all, "projects.0.steps.1.text")).toBe("Maarg, Price, What happens");
    expect(placeOf(all, "guide.quickTour.1.say")).toBe("Quick tour, Stop 2, What he says there"); // there are two tours
    expect(placeOf(all, "profile.roles.1")).toBe("Roles, line 2");
    expect(placeOf(all, "projects.0.shots.1.alt")).toBe("Maarg, Screenshot 2, What it shows");
    expect(placeOf(all, "projects.0.plan.parts.0.tech")).toBe(`Maarg, Architecture drawing, Parts, ${all.projects[0].plan!.parts[0].name}, Technology`);
    expect(placeOf(all, "projects.0.plan.flows.0.steps.1.text")).toBe(`Maarg, Architecture drawing, Requests to follow, ${all.projects[0].plan!.flows[0].name}, Step 2, What happens`);
    expect(placeOf(all, "profile.photo.alt")).toContain("What the photo shows");
    expect(pageOf(all, "projects.0.name")).toBe("projects/maarg");
    expect(pageOf(all, "profile.resume")).toBe("resume");
    expect(pageOf(all, "sections.2.title")).toBe("website");
    expect(pageOf(all, "leadership.0.role")).toBe("achievements");
  });

  it("lists what publishing would do", () => {
    const what = (draft: Content) => changes(bundled, draft).map((c) => `${c.page}: ${c.what} ${c.how}`);
    expect(what(bundled)).toEqual([]);
    expect(what(edited("profile.headline", "x"))).toEqual(["profile: Headline changed"]);
    expect(what(edited("profile.resume", "/files/new.pdf"))).toEqual(["resume: Résumé changed"]);
    expect(what(edited("projects.0.summary", "x"))).toEqual(["projects: Maarg, Summary changed"]);
    expect(what({ ...bundled, projects: move(bundled.projects, 0, 1) })).toEqual(["projects: Order of the projects moved"]);
    expect(what({ ...bundled, projects: bundled.projects.slice(1) })).toEqual(["projects: Maarg removed"]);
    expect(what({ ...bundled, projects: [...bundled.projects, { ...bundled.projects[0], id: "new", name: "New" }] })).toEqual(["projects: New added"]);
    expect(what(edited("site.accent", "sky"))).toEqual(["website: Accent colour changed"]);
    expect(what(edited("guide.service.voice", false))).toEqual(["guide: Live voice calls changed"]);
    expect(what(edited("avatar.colours", { jacket: "#112233" }))).toEqual(["avatar: Colours changed"]);
  });
});

describe("uploaded files", () => {
  const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
  const webp = bytes("RIFF", [0, 0, 0, 0], "WEBP", "VP8X", [10, 0, 0, 0, 0, 0, 0, 0], [0x3f, 0x01, 0], [0xc7, 0, 0]);

  it("reads the size of a picture from the picture", () => {
    expect(inspect("picture", "image/webp", webp)).toEqual({ width: 320, height: 200 });
    const jpeg = bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 200, 1, 64, 3, 0, 0]);
    expect(inspect("picture", "image/jpeg", jpeg)).toEqual({ width: 320, height: 200 });
  });

  it("refuses what is not what it says", () => {
    expect(inspect("picture", "image/webp", bytes("<svg onload=alert(1)>", Array(30).fill(0)))).toBeNull();
    expect(inspect("picture", "image/jpeg", webp)).toBeNull();
    expect(inspect("document", "application/pdf", bytes("<!DOCTYPE html>"))).toBeNull();
    expect(inspect("document", "application/pdf", bytes("%PDF-1.7"))).not.toBeNull();
    expect(inspect("video", "video/mp4", bytes("MZ", Array(20).fill(0)))).toBeNull();
    expect(inspect("video", "video/mp4", bytes([0, 0, 0, 24], "ftypmp42"))).not.toBeNull();
    expect(inspect("video", "video/webm", bytes([0x1a, 0x45, 0xdf, 0xa3]))).not.toBeNull();
    expect(inspect("sound", "audio/mpeg", bytes("ID3", [4, 0, 0]))).not.toBeNull();
    expect(inspect("sound", "audio/mpeg", bytes([0xff, 0xfb, 0x90, 0]))).not.toBeNull();
    expect(inspect("sound", "audio/mp4", bytes([0, 0, 0, 28], "ftypM4A "))).not.toBeNull();
    expect(inspect("sound", "audio/ogg", bytes("OggS", [0]))).not.toBeNull();
    expect(inspect("sound", "audio/wav", bytes("RIFF", [0, 0, 0, 0], "WAVEfmt "))).not.toBeNull();
    for (const type of ["audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav"]) expect(inspect("sound", type, webp)).toBeNull(); // a picture begins like a recording: RIFF
    expect(inspect("picture", "image/webp", new Uint8Array())).toBeNull();
  });
});

describe("visits", () => {
  it("cuts time into days, weeks and months that touch and do not overlap", () => {
    const end = "2026-03-01", next = (day: string) => new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10);
    for (const [from, to, by, n] of [
      [...stretch("today", end), "day", 1], [...stretch("week", end), "day", 7], [...stretch("month", end), "day", 30], [...stretch("quarter", end), "week", 13], [...stretch("year", end), "month", 12],
      ["2026-01-10", "2026-02-23", "day", 45], ["2026-01-10", "2026-02-24", "week", 7], ["2024-01-15", "2026-03-01", "month", 27],
    ] as const) {
      const cut = spans(from, to);
      expect([cut.by, cut.list.length, cut.list[0].from, cut.list.at(-1)!.to]).toEqual([by, n, from, to]);
      cut.list.forEach((s, i) => { expect(s.from <= s.to).toBe(true); if (i) expect(s.from).toBe(next(cut.list[i - 1].to)); });
    }
    expect(stretch("quarter", end)[0]).toBe("2025-12-02");
    expect(stretch("year", "2024-02-29")).toEqual(["2023-03-01", "2024-02-29"]);
    expect(spans("2024-01-15", "2024-12-31").list.map((s) => s.name).slice(0, 2)).toEqual(["15 Jan to 31 Jan", "February 2024"]);
  });

  it("puts the most frequent first, and adds up what does not fit", () => {
    const subjects: [string, string, number][] = [["project", "maarg", 9], ["project", "wanderly", 1], ["asked", "project/maarg", 3], ...Array.from({ length: 9 }, (_, i): [string, string, number] => ["source", `s${i}.test`, 9 - i])];
    expect(ranked({ subjects }, "project", (s) => s.toUpperCase())).toEqual([["MAARG", 9], ["WANDERLY", 1]]);
    expect(ranked({ subjects }, "source", NAMES.source, 4)).toEqual([["s0.test", 9], ["s1.test", 8], ["s2.test", 7], ["6 others", 21]]);
    expect([times({ subjects }, "project", "maarg"), times({ subjects }, "demo", "maarg")]).toEqual([9, 0]);
  });

  it("says names and times the way people do", () => {
    expect([NAMES.source("direct"), NAMES.source("linkedin"), NAMES.source("resume"), NAMES.source("a.test"), NAMES.device("phone"), NAMES.browser("samsung"), NAMES.country("IN")]).toEqual(["Directly, or not known", "LinkedIn", "Your link “resume”", "a.test", "Phones", "Samsung Internet", "India"]);
    expect([0, 44.6, 60, 200, 599, 725].map(lasting)).toEqual(["0 s", "45 s", "1 min", "3 min 20 s", "9 min 59 s", "12 min"]);
  });

  it("chooses round numbers for the scale", () => {
    expect(scale(0)).toEqual([0, 1]);
    expect(scale(3)).toEqual([0, 1, 2, 3]);
    expect(scale(41)).toEqual([0, 10, 20, 30, 40, 50]);
    for (const most of [1, 7, 12, 99, 100, 101, 730, 12_345]) {
      const marks = scale(most);
      expect(marks.at(-1)).toBeGreaterThanOrEqual(most);
      expect(marks.length).toBeLessThanOrEqual(6);
      expect(marks.every(Number.isInteger)).toBe(true);
    }
  });
});
