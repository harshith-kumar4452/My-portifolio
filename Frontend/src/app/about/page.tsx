import type { Metadata } from "next";
import { Stats } from "@/components/Counters";
import { InView } from "@/components/InView";
import { CodingProfiles } from "@/components/Profiles";
import { PageHead } from "@/components/Sections";
import { Socials } from "@/components/Socials";
import { Timeline } from "@/components/Timeline";
import { EDUCATION } from "@/lib/data";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "About — Harshith Kumar",
  "About Harshith Kumar: B.Tech CSE (Data Science) at VNRVJIET with a 9.1 CGPA, IIT Madras B.S. Data Science student, and active competitive programmer.",
  "/about",
);

export default function About() {
  return (
    <>
      <PageHead
        eyebrow="About"
        title="Developer by craft, data scientist by training."
        lead="A Computer Science undergraduate majoring in Data Science, with core skills in machine learning, full-stack engineering and software architecture. I develop AI-driven applications that scale across web and mobile, and I'm currently pursuing a Software Engineer role to contribute to impactful technology."
      />

      <section className="section border-t-0 pt-0">
        <div className="container">
          <Stats
            tour="stats"
            items={[
              { to: 3, plus: true, label: "Projects shipped" },
              { to: 20, plus: true, label: "Technologies used" },
              { to: 3, label: "Hackathon podiums" },
              { to: 9.1, label: "B.Tech CGPA" },
            ]}
          />
        </div>
      </section>

      <section className="section">
        <div className="container grid-2 items-start gap-[clamp(32px,6vw,72px)]">
          <InView>
            <span className="eyebrow">Education</span>
            <h2 className="h2">Where I&apos;ve learned.</h2>
            <p className="muted mt-4">Two degrees in parallel — a B.Tech in CSE (Data Science) and IIT Madras&apos; B.S. in Data Science — on a foundation of strong school results.</p>
          </InView>
          <Timeline items={EDUCATION} />
        </div>
      </section>

      <CodingProfiles />

      <section className="section">
        <div className="container">
          <InView>
            <span className="eyebrow">Find me online</span>
            <h2 className="h2 mb-8">Say hello, <em>anywhere.</em></h2>
            <Socials labels />
          </InView>
        </div>
      </section>
    </>
  );
}
