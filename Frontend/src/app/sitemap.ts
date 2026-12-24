import type { MetadataRoute } from "next";
import { getContent, visible } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { projects } = visible(await getContent());
  return ["/", "/projects", ...projects.filter((p) => p.featured).map((p) => `/projects/${p.id}`)].map((path) => ({ url: SITE_URL + path }));
}
