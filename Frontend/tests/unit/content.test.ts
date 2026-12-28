import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUNDLED } from "@/lib/content/bundled";
import { fileAddress, fileName, filesIn, withFiles } from "@/lib/content/files";
import { ACCENTS, Content } from "@/lib/content/schema";

const content = Content.parse(BUNDLED);
const problems = (change: (c: ReturnType<typeof structuredClone<typeof BUNDLED>>) => void) => {
  const copy = structuredClone(BUNDLED);
  change(copy);
  const r = Content.safeParse(copy);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("bundled content", () => {
  it("is complete and consistent", () => {
    expect(content.projects.filter((p) => p.featured).map((p) => p.id)).toEqual(["maarg", "wanderly", "agrichain", "gensathi", "learning-hub"]);
    expect(content.skills.length).toBeGreaterThan(30);
  });

  it("only refers to files that exist", () => {
    for (const file of [content.profile.resume, content.profile.photo.src, content.avatar.face, ...content.projects.flatMap((p) => p.shots.map((s) => s.src))]) expect(existsSync(`public${file}`), file).toBe(true);
  });

  it("backs every use of a skill with a project that lists it", () => {
    // General terms that a project's technology list does not spell out.
    const general = new Set(["html", "css", "rest-apis", "sql", "vercel", "jupyter", "numpy", "rag", "git", "github"]);
    for (const skill of content.skills) for (const { project } of skill.used) {
      if (general.has(skill.id)) continue;
      expect(content.projects.find((p) => p.id === project)!.stack, `${skill.name} in ${project}`).toContain(skill.name);
    }
  });

  it("keeps empty sections hidden", () => {
    for (const id of ["certifications", "experience"] as const) {
      if (content[id].length === 0) expect(content.sections.find((s) => s.id === id)?.shown).toBe(false);
    }
  });
});

describe("what may be published", () => {
  it("rejects broken links between skills and projects", () => {
    expect(problems((c) => { c.skills[0].used = [{ project: "nowhere", how: "x" }]; }).join()).toContain("does not exist");
    expect(problems((c) => { c.projects[1].id = c.projects[0].id; }).join()).toContain("share the same address");
  });

  it("rejects unsafe addresses", () => {
    for (const bad of ["javascript:alert(1)", "http://example.com", "data:text/html,x"]) expect(problems((c) => { c.projects[0].code = bad; })).not.toEqual([]);
    for (const bad of ["//evil.example/x.png", "https://evil.example/x.png", "https://abc123.supabase.co/storage/v1/object/public/site/x.webp", "/work/x.svg", "/files/x.html"]) {
      expect(problems((c) => { c.projects[0].shots = [{ src: bad, alt: "x" }]; }), bad).toEqual(["Choose a picture"]);
    }
    expect(problems((c) => { c.projects[0].shots = [{ src: "/files/maarg-home-1a2b3c.webp", alt: "x" }]; })).toEqual([]);
  });

  it("does not show a section with nothing in it", () => {
    expect(problems((c) => { c.sections.find((s) => s.id === "certifications")!.shown = true; })).toEqual(["Certificates is shown on the site, but there is nothing in it"]);
    expect(problems((c) => { c.projects.forEach((p) => { p.archived = true; }); c.guide.quickTour = []; c.guide.fullTour = []; }).join()).toContain("Projects is shown on the site, but there is nothing in it");
  });

  it("does not let a tour visit a project that is archived or gone", () => {
    expect(problems((c) => { c.projects[0].archived = true; }).join()).toContain("which is archived");
    expect(problems((c) => { c.guide.quickTour[0].project = "nowhere"; }).join()).toContain("does not exist");
  });

  it("keeps one answer to one question", () => {
    const again = (question: string, also: string[]) => problems((c) => { c.guide.facts = [{ question: "Is he free?", also: ["When can he start?"], answer: "Ask him." }, { question, also, answer: "Yes." }]; });
    expect(again("Is he free", [])).toEqual(["“Is he free” is already answered under “Is he free?”"]);
    expect(again("Can he begin?", ["when can he start"])).toEqual(["“when can he start” is already answered under “Is he free?”"]);
    expect(again("Can he begin?", ["Can he begin"])).toEqual(["“Can he begin” is here twice"]);
    expect(again("Can he begin?", [])).toEqual([]);
  });

  it("says what is wrong in words the owner can act on", () => {
    expect(problems((c) => { c.profile.name = "  "; })).toEqual(["Fill this in"]);
    expect(problems((c) => { c.profile.name = "x".repeat(61); })).toEqual(["Keep it under 60 characters"]);
    expect(problems((c) => { c.profile.github = "github.com/me"; })).toEqual(["Use a full address starting with https://"]);
    expect(problems((c) => { delete (c.profile as Partial<typeof c.profile>).email; }).length).toBe(1);
  });

  it("wants a full story from a featured project", () => {
    expect(problems((c) => { delete c.projects[0].problem; })).toEqual(["A featured project needs this"]);
    expect(problems((c) => { c.projects[0].steps = c.projects[0].steps?.slice(0, 1); })).toEqual(["A featured project needs at least two steps"]);
    expect(problems((c) => { const p = c.projects.find((p) => !p.featured)!; p.standalone = false; delete p.problem; })).toEqual([]);
  });
});

describe("uploaded files", () => {
  const some = { a: "/files/one-1a.webp", b: [{ c: "/files/two-2b.pdf" }, "/work/maarg-home.webp", "/files/one-1a.webp"], n: 3, no: null };
  it("are told apart from everything else", () => {
    expect(fileName("/files/one-1a.webp")).toBe("one-1a.webp");
    for (const other of ["/work/x.jpg", "/files/", "/files/../secret.pdf", "/files/a/b.webp", "https://x.test/files/one.webp", "see /files/one.webp"]) expect(fileName(other), other).toBeNull();
    expect(filesIn(some)).toEqual(["one-1a.webp", "two-2b.pdf"]);
    expect(filesIn(undefined)).toEqual([]);
  });
  it("get their real address without anything else changing", () => {
    const real = withFiles(some, (name) => `https://store.test/${name}`);
    expect(real).toEqual({ a: "https://store.test/one-1a.webp", b: [{ c: "https://store.test/two-2b.pdf" }, "/work/maarg-home.webp", "https://store.test/one-1a.webp"], n: 3, no: null });
    expect(some.a).toBe("/files/one-1a.webp");
    expect(withFiles(some, fileAddress)).toEqual(some);
  });
});

describe("accent colours", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  it("can all be read on the dark pages, and dark text can be read on them", () => {
    for (const [name, hex] of Object.entries(ACCENTS)) expect((light(hex) + 0.05) / (light("#181715") + 0.05), name).toBeGreaterThanOrEqual(7);
  });
});
