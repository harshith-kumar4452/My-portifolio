import type { Project } from "@/lib/content/schema";
import { idFor } from "@/studio/paths";

export const GITHUB_OWNER = "harshith-kumar4452";
export type GithubRepository = { name: string; code: string; summary?: string; live?: string; language?: string };
export type Change = { field: "summary" | "live" | "code"; before?: string; after: string };
export type Review = { repo: GithubRepository; kind: "new" | "matched" | "conflict"; projectId?: string; changes: Change[] };

function key(value?: string) {
  try {
    const url = new URL(value ?? "");
    if (url.protocol !== "https:" || url.host !== "github.com" || url.username || url.password || url.search || url.hash) return;
    const match = /^\/([\w.-]+)\/([\w.-]+)\/?$/.exec(url.pathname);
    if (match) return `${match[1]}/${match[2].replace(/\.git$/i, "")}`.toLowerCase();
  } catch { /* Not a repository URL. */ }
}
const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export function reviewRepositories(repositories: GithubRepository[], projects: Project[]): Review[] {
  return repositories.map(repo => {
    const exact = projects.filter(p => key(p.code) === key(repo.code));
    const name = normalized(repo.name);
    const named = projects.filter(p => name && [p.name, p.id, ...p.aliases].some(n => normalized(n) === name));
    const candidates = exact.length ? exact : named;
    const p = candidates[0];
    if (candidates.length > 1 || (p && (p.archived || (!exact.length && p.code)))) return { repo, kind: "conflict", changes: [] };
    if (!p) return { repo, kind: "new", changes: [] };
    const changes: Change[] = [];
    for (const field of ["code", "summary", "live"] as const) {
      const after = repo[field], before = p[field];
      if (after && after !== before && !(field === "code" && key(before) === key(after))) changes.push({ field, before, after });
    }
    return { repo, kind: "matched", projectId: p.id, changes };
  });
}

/** Recheck against the current draft so stale suggestions cannot overwrite intervening edits. */
export function applyRepositoryChange(projects: Project[], repo: GithubRepository, projectId: string, change: Change): Project[] {
  const review = reviewRepositories([repo], projects)[0];
  if (review.projectId !== projectId || !review.changes.some(c => c.field === change.field && c.before === change.before && c.after === change.after)) return projects;
  return projects.map(p => p.id === projectId ? { ...p, [change.field]: change.after } : p);
}

export function importRepository(projects: Project[], repo: GithubRepository): Project[] {
  if (projects.length >= 40 || reviewRepositories([repo], projects)[0].kind !== "new") return projects;
  const made: Project = { id: idFor(repo.name, projects.map(p => p.id)), name: repo.name.slice(0, 60), aliases: [], summary: repo.summary ?? "", tags: [], stack: repo.language ? [repo.language] : [], featured: false, archived: false, code: repo.code, live: repo.live, background: [], built: [], own: [], team: [], features: [], steps: [], decisions: [], challenges: [], results: [], next: [], shots: [] };
  return [...projects, made];
}
