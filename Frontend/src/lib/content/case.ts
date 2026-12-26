import "server-only";
import type { Metadata } from "next";
import { getContent, visible } from ".";
import type { Content, Project } from "./schema";

/** The projects that have a case study, in their order. */
export const studies = (c: Content) => visible(c).projects.filter((p) => p.featured);

/** For projects without a colour of their own. */
const TINTS = ["#b8691f", "#1f6f8f", "#3f7a3a", "#7a4fc0", "#a83f4f"];
export const tintOf = (p: Project, i: number) => p.colour ?? TINTS[i % TINTS.length];

/** What the browser's tab, search engines and shared links say about a case study. */
export async function caseMeta(params: Promise<{ slug: string }>): Promise<Metadata> {
  const { slug } = await params;
  const c = await getContent(), p = studies(c).find((x) => x.id === slug);
  if (!p) return {};
  const title = `${p.name} case study`, images = [p.shots[0]?.src ?? c.profile.share.src];
  return {
    title,
    description: p.summary,
    alternates: { canonical: `/projects/${slug}` },
    openGraph: { type: "article", title, description: p.summary, url: `/projects/${slug}`, images },
    twitter: { card: "summary_large_image", title, description: p.summary, images },
  };
}
