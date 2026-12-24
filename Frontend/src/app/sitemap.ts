import type { MetadataRoute } from "next";
import { PROJECTS } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/` }, ...PROJECTS.map((p) => ({ url: `${SITE_URL}/projects/${p.slug}` }))];
}
