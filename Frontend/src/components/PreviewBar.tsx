"use client";

import { useEffect, useState } from "react";
import { preview } from "@/lib/studio/actions";

/** Only the owner ever sees this: a reminder that the page in front of them is not the public one, and the way out. */
export function PreviewBar({ draft }: { draft: boolean }) {
  const [framed, setFramed] = useState(true);
  useEffect(() => { queueMicrotask(() => setFramed(window.self !== window.top)); }, []);
  if (framed) return null; // the Studio has its own words around the preview
  return (
    <aside className="preview-bar" aria-label="Preview">
      <p>{draft ? "This is your draft. Visitors do not see it." : "There is no draft that can be shown, so this is the published site."}</p>
      <button type="button" className="btn" onClick={async () => { await preview(false); location.reload(); }}>Leave the preview</button>
    </aside>
  );
}
