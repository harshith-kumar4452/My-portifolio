import type { Metadata } from "next";
import { Hero, PARTS } from "@/components/sections";
import { getContent, visible } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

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
    address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressCountry: "IN" },
    sameAs: [c.profile.github, c.profile.linkedin, c.profile.leetcode],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <Hero c={c} />
      {c.sections.map(({ id, title }) => {
        const Part = PARTS[id];
        return <Part key={id} c={c} title={title} />;
      })}
    </>
  );
}
