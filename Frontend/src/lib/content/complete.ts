import type { Content } from "./schema";

/**
 * Content saved some time ago may lack parts that the site has gained since. They start as they are in the code, so that
 * a new version of the site can always show what was published before it.
 */
export function complete(raw: unknown, base: Content): Content {
  const r = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Partial<Content>;
  return {
    ...base, ...r,
    profile: { ...base.profile, ...r.profile }, guide: { ...base.guide, ...r.guide }, avatar: { ...base.avatar, ...r.avatar }, site: { ...base.site, ...r.site },
    projects: (r.projects ?? base.projects).map((p) => ({ ...p, aliases: p.aliases ?? [], archived: p.archived ?? false, features: p.features ?? [], steps: p.steps ?? [], decisions: p.decisions ?? [], challenges: p.challenges ?? [], results: p.results ?? [], next: p.next ?? [], shots: p.shots ?? [] })),
    skills: (r.skills ?? base.skills).map((s) => ({ ...s, aliases: s.aliases ?? [], used: s.used ?? [], related: s.related ?? [] })),
  };
}
