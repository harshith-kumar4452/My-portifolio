import type { Content } from "./schema";

/** What visitors get to see of some content. The Studio works this out in the browser too, so nothing here may need the server. */
export const visible = (c: Content) => ({
  ...c,
  sections: c.sections.filter((s) => s.shown),
  projects: c.projects.filter((p) => !p.archived),
});

/** The projects that have a case study, in their order. */
export const studies = (c: Content) => visible(c).projects.filter((p) => p.featured || p.standalone);
