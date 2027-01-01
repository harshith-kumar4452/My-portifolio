import { describe, expect, it, vi } from "vitest";
import { applyRepositoryChange, GITHUB_OWNER, importRepository, reviewRepositories } from "@/lib/studio/github-review";
import { listPublicRepositories, parseRepository } from "@/lib/studio/github";

const raw = { name: "Maarg", owner: { login: GITHUB_OWNER }, private: false, fork: false, archived: false, description: "New summary", homepage: "https://maarg.example", language: "TypeScript" };
const repo = parseRepository(raw)!;
const initial = importRepository([], repo).map(p => ({ ...p, tags: ["Web"], summary: "Old summary", live: "https://old.example" }));

describe("GitHub metadata", () => {
  it("only imports eligible public repositories owned by this account", () => {
    for (const data of [{ private: true }, { fork: true }, { archived: true }, { name: GITHUB_OWNER }, { name: "My-portifolio" }, { owner: { login: "someone" } }, { name: "a/b" }]) expect(parseRepository({ ...raw, ...data })).toBeUndefined();
    expect(repo.code).toBe(`https://github.com/${GITHUB_OWNER}/Maarg`);
  });
  it("bounds text and rejects unsafe homepage URLs", () => {
    for (const homepage of ["javascript:alert(1)", "https://user:pass@example.com", "http://example.com", "not a URL"]) expect(parseRepository({ ...raw, homepage })?.live).toBeUndefined();
    expect(parseRepository({ ...raw, description: "x".repeat(400) })?.summary).toHaveLength(200);
  });
  it("uses a fixed endpoint and stops on the final page", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify([raw])));
    expect(await listPublicRepositories(request)).toEqual({ repositories: [repo], limited: false });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toContain(`api.github.com/users/${GITHUB_OWNER}/repos?`);
    expect(request.mock.calls[0][1]).toMatchObject({ cache: "no-store", redirect: "error" });
  });
  it("bounds pagination, deduplicates results and rejects rate limiting", async () => {
    const request = vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify(Array(100).fill(raw)), { headers: { link: '<https://api.github.com/next>; rel="next"' } }));
    expect(await listPublicRepositories(request)).toEqual({ repositories: [repo], limited: true });
    expect(request).toHaveBeenCalledTimes(3);
    await expect(listPublicRepositories(vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 })))).rejects.toThrow("limiting");
  });
});

describe("draft review", () => {
  it("matches canonical repository URLs and only changes the selected field", () => {
    const projects = initial.map(p => ({ ...p, code: `${repo.code.toUpperCase().replace('HTTPS:', 'https:')}.git/` }));
    const r = reviewRepositories([repo], projects)[0];
    expect(r.changes.map(c => c.field)).toEqual(["summary", "live"]);
    expect(applyRepositoryChange(projects, repo, r.projectId!, r.changes[0])[0]).toEqual({ ...projects[0], summary: repo.summary });
    expect(projects[0].summary).toBe("Old summary");
  });
  it("matches a unique name without a repository and never clears empty metadata", () => {
    const r = reviewRepositories([{ ...repo, summary: undefined, live: undefined }], initial.map(p => ({ ...p, code: undefined })))[0];
    expect(r.changes).toEqual([{ field: "code", before: undefined, after: repo.code }]);
  });
  it("blocks an ambiguous match, conflicting repository, or archived project", () => {
    for (const projects of [[...initial, { ...initial[0], id: "another" }], initial.map(p => ({ ...p, code: "https://github.com/other/repo" })), initial.map(p => ({ ...p, archived: true }))]) {
      expect(reviewRepositories([repo], projects)[0].kind).toBe("conflict");
      expect(importRepository(projects, repo)).toBe(projects);
    }
  });
  it("does not overwrite an intervening change", () => {
    const r = reviewRepositories([repo], initial)[0];
    const newer = initial.map(p => ({ ...p, summary: "Updated manually" }));
    expect(applyRepositoryChange(newer, repo, r.projectId!, r.changes[0])).toBe(newer);
  });
  it("creates only an unfinished draft project, prevents duplicates and enforces the limit", () => {
    const projects = importRepository([], repo);
    expect(projects[0]).toMatchObject({ name: "Maarg", featured: false, tags: [], stack: ["TypeScript"], code: repo.code });
    expect(importRepository(projects, repo)).toBe(projects);
    const full = Array(40).fill(initial[0]);
    expect(importRepository(full, { ...repo, name: "Different", code: `${repo.code}-new` })).toBe(full);
  });
});
