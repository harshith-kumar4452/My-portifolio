"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countOnce, startCounting } from "@/lib/count";

/** Counts the visit, the case studies opened in it, and the résumé. */
export function Counter({ resume }: { resume: string }) {
  const path = usePathname();

  useEffect(() => {
    startCounting();
    countOnce("visit");
    const open = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (link?.getAttribute("href") === resume) countOnce("resume", link.hasAttribute("download") ? "downloaded" : "opened"); // certificates are PDFs too
    };
    addEventListener("click", open, true);
    return () => removeEventListener("click", open, true);
  }, [resume]);

  useEffect(() => {
    const id = /^\/projects\/([a-z0-9-]+)$/.exec(path)?.[1];
    if (id) countOnce("project", id);
  }, [path]);

  return null;
}
