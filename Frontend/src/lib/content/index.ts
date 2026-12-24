import "server-only";
import { cache } from "react";
import { BUNDLED } from "./bundled";
import { Content } from "./schema";

const bundled = Content.parse(BUNDLED);

/** What the public site shows. Every page, and the guide, reads this and nothing else. */
export const getContent = cache(async (): Promise<Content> => bundled);

export const visible = (c: Content) => ({
  ...c,
  sections: c.sections.filter((s) => s.shown),
  projects: c.projects.filter((p) => !p.archived),
});
