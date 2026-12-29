import type { Metadata } from "next";
import { Hobbies } from "@/workspace/Hobbies";
import { Hero, PARTS } from "@/components/sections";
import { getContent, visible } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import { Workspace } from "@/workspace/Workspace";
import "./home.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const c = visible(await getContent());
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: c.profile.name,
    alternateName: c.profile.fullName,
    url: SITE_URL,
    description: c.profile.intro,
    knowsAbout: c.skills.filter((s) => s.used.length).map((s) => s.name),
    alumniOf: c.education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.school })),
    homeLocation: { "@type": "Place", name: c.profile.location },
    sameAs: [c.profile.github, c.profile.linkedin, c.profile.leetcode],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <Workspace guide={c.site.guide} look={c.avatar} groups={c.sections.some(s=>s.id==="stack") ? [...new Set(c.skills.map(s=>s.group))] : []} />
      <Hero c={c} />
      {c.sections.map((section) => {
        const Part = PARTS[section.id];
        return <Part key={section.id} c={c} section={section} />;
      })}
      <Hobbies sections={c.sections.map(s=>s.id)} />
    </>
  );
}
