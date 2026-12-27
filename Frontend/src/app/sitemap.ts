import type { MetadataRoute } from "next";
import { getLive, visible } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { projects } = visible(await getLive());
  return ["/", "/projects", ...projects.filter((p) => p.featured || p.standalone).map((p) => `/projects/${p.id}`), "/privacy"].map((path) => ({ url: SITE_URL + path }));
}
