"use client";

import type { SectionId } from "@/lib/content/schema";
import { useStudio } from "../store";

/** Says so when what is being filled in will not be seen, because its section is switched off. */
export function Hidden({ id }: { id: SectionId }) {
  const s = useStudio(), i = s.draft.sections.findIndex((x) => x.id === id), section = s.draft.sections[i];
  if (!section || section.shown) return null;
  return (
    <p className="aside">
      This section is hidden on the site.
      {(s.draft[id as "education"]?.length ?? 1) > 0 && <button type="button" className="link" onClick={() => s.set(`sections.${i}.shown`, true)}>Show it</button>}
    </p>
  );
}
