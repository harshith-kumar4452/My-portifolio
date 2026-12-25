import "server-only";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { cache } from "react";
import { connected, publicFile, readPublished } from "@/lib/studio/database";
import { draftForPreview } from "@/lib/studio/owner";
import { bundled } from "./bundled";
import { complete } from "./complete";
import { withFiles } from "./files";
import { Content } from "./schema";

export { bundled };

/** Pages made from the published content are kept until this mark is refreshed, which publishing does. */
export const CONTENT = "content";
const stored = unstable_cache(readPublished, ["content"], { tags: [CONTENT] });

/** What is published. Before the Studio has published anything, that is the content that came with the code. */
export const getLive = cache(async (): Promise<Content> => {
  if (!connected()) return bundled;
  // If this fails the error is meant to travel: a page made earlier stays as it is, and a build stops
  // instead of going out with old content.
  const raw = await stored();
  return raw ? withFiles(Content.parse(complete(raw, bundled)), publicFile) : bundled;
});

/** What this visitor should see: the published content, or the draft for the owner in the preview. Every page, and the guide, reads this and nothing else. */
export const getContent = cache(async (): Promise<Content> => ((await draftMode()).isEnabled && (await draftForPreview())) || getLive());

export const visible = (c: Content) => ({
  ...c,
  sections: c.sections.filter((s) => s.shown),
  projects: c.projects.filter((p) => !p.archived),
});
