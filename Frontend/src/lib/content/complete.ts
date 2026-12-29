import type { Content } from "./schema";

/** What was hard used to be a sentence without a heading. Its first words become one. */
const titled = (x: { title: string; text: string } | string) => (typeof x === "string" ? { title: x.split(/[,.:;]/)[0].split(" ").slice(0, 5).join(" ").slice(0, 40), text: x } : x);

/** A section that the site has gained goes where the code has it: after the one that comes before it there. */
function sections(own: Content["sections"] | undefined, base: Content["sections"]) {
  const all = [...(own ?? base)];
  base.forEach((s, i) => { if (!all.some((x) => x.id === s.id)) all.splice(all.findIndex((x) => x.id === base[i - 1]?.id) + 1, 0, s); });
  return all;
}

/**
 * Content saved some time ago may lack parts that the site has gained since. They start as they are in the code, so that
 * a new version of the site can always show what was published before it.
 */
export function complete(raw: unknown, base: Content): Content {
  const r = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Partial<Content>;
  const voice = { ...base.voice, ...r.voice };
  const guide = { ...base.guide, ...r.guide };
  const profile = { ...base.profile, ...r.profile };
  // Upgrade the original published wording without overwriting Studio edits.
  if (profile.intro === "I’m a Computer Science student specialising in Data Science. I build intelligent applications, explore AI, and develop software products that solve real-world problems.") profile.intro = base.profile.intro;
  if (voice.lines.leadership?.startsWith("Away from the code, I’m Vice Chair")) {
    voice.lines = { ...voice.lines, leadership: base.voice.lines.leadership };
  }
  guide.fullTour = guide.fullTour.map(t => ({ ...t, say: t.say.replace("he is Vice Chair of CSI SBC", "he served as Vice Chair of CSI SBC") }));
  return {
    ...base, ...r,
    leadership: (r.leadership ?? base.leadership).map(l => l.org.includes("CSI SBC") && l.role === "Vice Chair" ? { ...l, role: "Former Vice Chair" } : l),
    profile, guide, avatar: { ...base.avatar, ...r.avatar }, voice, site: { ...base.site, ...r.site },
    sections: sections(r.sections, base.sections),
    projects: (r.projects ?? base.projects).map((p) => ({
      ...p, aliases: p.aliases ?? [], archived: p.archived ?? false, background: p.background ?? [], features: p.features ?? [], steps: p.steps ?? [], decisions: p.decisions ?? [],
      challenges: (p.challenges ?? []).map(titled), built: p.built ?? [], own: p.own ?? [], team: p.team ?? [], results: p.results ?? [], next: p.next ?? [], shots: p.shots ?? [],
    })),
    skills: (r.skills ?? base.skills).map((s) => ({ ...s, aliases: s.aliases ?? [], used: s.used ?? [], related: s.related ?? [] })),
  };
}
