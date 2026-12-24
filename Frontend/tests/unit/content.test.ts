import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUNDLED } from "@/lib/content/bundled";
import { Content } from "@/lib/content/schema";

const content = Content.parse(BUNDLED);
const problems = (change: (c: ReturnType<typeof structuredClone<typeof BUNDLED>>) => void) => {
  const copy = structuredClone(BUNDLED);
  change(copy);
  const r = Content.safeParse(copy);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("bundled content", () => {
  it("is complete and consistent", () => {
    expect(content.projects.filter((p) => p.featured).map((p) => p.id)).toEqual(["maarg", "wanderly", "agrichain", "gensathi"]);
    expect(content.skills.length).toBeGreaterThan(30);
  });

  it("only refers to files that exist", () => {
    for (const file of [content.profile.resume, ...content.projects.flatMap((p) => p.shots.map((s) => s.src))]) expect(existsSync(`public${file}`), file).toBe(true);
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
    for (const bad of ["//evil.example/x.png", "https://evil.example/x.png", "/work/x.svg"]) expect(problems((c) => { c.projects[0].shots = [{ src: bad, alt: "x" }]; })).not.toEqual([]);
    expect(problems((c) => { c.projects[0].shots = [{ src: "https://abc123.supabase.co/storage/v1/object/public/media/x.webp", alt: "x" }]; })).toEqual([]);
  });

  it("wants a full story from a featured project", () => {
    expect(problems((c) => { delete c.projects[0].problem; }).join()).toContain("needs a problem");
  });
});
