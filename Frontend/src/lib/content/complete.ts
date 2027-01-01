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
  const legacyContent = r.contentRevision === undefined;
  const voice = { ...base.voice, ...r.voice };
  const guide = { ...base.guide, ...r.guide };
  const profile = { ...base.profile, ...r.profile };
  // Upgrade the original published wording without overwriting Studio edits.
  if (legacyContent && profile.intro === "I’m a Computer Science student specialising in Data Science. I build intelligent applications, explore AI, and develop software products that solve real-world problems.") profile.intro = base.profile.intro;
  if (legacyContent && voice.lines.leadership?.startsWith("Away from the code, I’m Vice Chair")) {
    voice.lines = { ...voice.lines, leadership: base.voice.lines.leadership };
  }
  if (legacyContent) guide.fullTour = guide.fullTour.map(t => ({ ...t, say: t.say.replace("he is Vice Chair of CSI SBC", "he served as Vice Chair of CSI SBC") }));
  // Import the January 2027 repository refresh without replacing custom Studio projects.
  guide.facts = guide.facts.map(f => legacyContent && f.question === "Can I try Maarg online?" && (f.answer.startsWith("Maarg has no public link.") || f.answer.includes("Its API runs separately")) ? (base.guide.facts.find(x => x.question === f.question) ?? f) : f);
  const projects = (r.projects ?? base.projects).map(p => {
    if (!legacyContent) return p;
    const fresh = base.projects.find(x => x.id === p.id);
    if (!fresh) return p;
    if (p.id === "maarg" && (p.summary === "Finds misplaced shipments and sends them home on vehicles already heading that way." || p.note === "A prototype with a live Vercel frontend. The screenshots show the shipment-recovery demo; the separate Render API is not yet independently verified.")) {
      const legacy = p.summary === "Finds misplaced shipments and sends them home on vehicles already heading that way.";
      return { ...p, ...(legacy ? { summary: fresh.summary, say: fresh.say, decisions: fresh.decisions } : {}),
        live: fresh.live, code: fresh.code, note: fresh.note, talk: fresh.talk, overview: p.overview && fresh.overview ? { ...p.overview, what: fresh.overview.what } : fresh.overview ?? p.overview,
        stack: [...new Set([...(p.stack ?? []), "Supabase"])].slice(0, 16), features: p.features?.map(x => x === "Four portals for admins, dispatchers, drivers and customers, over one live network." ? "Four sample-data portals for admins, dispatchers, drivers and customers." : x) ?? fresh.features, built: fresh.built, next: fresh.next };
    }
    if (p.id === "learning-hub" && p.summary === "Learning roadmaps, daily coding picks and an AI mock interviewer in one place.") {
      return { ...p, summary: fresh.summary, stack: fresh.stack };
    }
    if (["knowledge-assistant", "campus-pocket", "campus-vehicle"].includes(p.id) && p.code && /github\.com\/harshith-kumar4452\/(Build-with-Rag|CampusPocket|Campus-Vehicle)$/.test(p.code)) {
      return { ...p, archived: true, code: undefined, note: fresh.note };
    }
    return p;
  });
  for (const fresh of base.projects.filter(p => legacyContent && ["trevia", "tadka", "developer-toolkit", "resources"].includes(p.id))) {
    if (!projects.some(p => p.id === fresh.id)) projects.push(fresh);
  }
  return {
    ...base, ...r, contentRevision: 1,
    leadership: (r.leadership ?? base.leadership).map(l => legacyContent && l.org.includes("CSI SBC") && l.role === "Vice Chair" ? { ...l, role: "Former Vice Chair" } : l),
    profile, guide, avatar: { ...base.avatar, ...r.avatar }, voice, site: { ...base.site, ...r.site },
    sections: sections(r.sections, base.sections),
    projects: projects.map((p) => ({
      ...p, aliases: p.aliases ?? [], archived: p.archived ?? false, background: p.background ?? [], features: p.features ?? [], steps: p.steps ?? [], decisions: p.decisions ?? [],
      challenges: (p.challenges ?? []).map(titled), built: p.built ?? [], own: p.own ?? [], team: p.team ?? [], results: p.results ?? [], next: p.next ?? [], shots: p.shots ?? [],
    })),
    skills: (r.skills ?? base.skills).map((s) => ({ ...s, aliases: s.aliases ?? [], used: s.used ?? [], related: s.related ?? [] })),
  };
}
