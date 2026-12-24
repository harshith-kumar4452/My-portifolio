import type { Metadata } from "next";
import { ProjectIndex } from "@/components/ProjectIndex";
import { getContent, visible } from "@/lib/content";

const description = "Every project by Harshith Kumar, by type and by technology.";
export const metadata: Metadata = {
  title: "Projects",
  description,
  alternates: { canonical: "/projects" },
  openGraph: { title: "Projects", description, url: "/projects", images: ["/opengraph-image.jpg"] },
};

export default async function Projects() {
  const { projects } = visible(await getContent());
  return (
    <div className="index">
      <h1>Projects</h1>
      <ProjectIndex
        projects={projects.map(({ id, name, summary, tags, stack, featured, live, code, shots }) => ({ id, name, summary, tags, stack, featured, live, code, shot: shots[0] }))}
      />
    </div>
  );
}
