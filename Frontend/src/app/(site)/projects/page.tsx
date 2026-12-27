import type { Metadata } from "next";
import { ProjectIndex } from "@/components/ProjectIndex";
import { getContent, visible } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const { profile: p } = await getContent(), title = "Projects", description = `Every project by ${p.name}, by type and by technology.`, images = [p.share.src];
  return {
    title, description, alternates: { canonical: "/projects" },
    openGraph: { type: "website", title, description, url: "/projects", images }, twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function Projects() {
  const { projects } = visible(await getContent());
  return (
    <div className="index">
      <h1>Projects</h1>
      <ProjectIndex
        projects={projects.map(({ id, name, summary, tags, stack, featured, standalone, live, code, shots }) => ({ id, name, summary, tags, stack, featured: featured || !!standalone, live, code, shot: shots[0] }))}
      />
    </div>
  );
}
