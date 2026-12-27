"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { count, countOnce, hit, startCounting, type Watched } from "@/lib/count";
import { onShown } from "@/workspace/bus";

const covered = () => document.documentElement.dataset.covered !== undefined || document.visibilityState !== "visible";

/** Says when something has stood in the middle of the window for so long. */
function whenRead(list: HTMLElement[], ms: number, tell: (el: HTMLElement) => void) {
  const waiting = new Map<Element, ReturnType<typeof setTimeout>>();
  const watch = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      clearTimeout(waiting.get(target));
      if (isIntersecting) waiting.set(target, setTimeout(() => { if (!covered()) tell(target as HTMLElement); }, ms));
    }
  }, { rootMargin: "-50% 0px" });
  list.forEach((el) => watch.observe(el));
  return () => { watch.disconnect(); waiting.forEach((t) => clearTimeout(t)); };
}

/** Some browsers prepare a page before anybody has asked for it. It counts from the moment it is shown. */
function whenShown(begin: () => () => void) {
  const page = document as Document & { prerendering?: boolean };
  let stop = () => {};
  const start = () => { stop = begin(); };
  if (page.prerendering) page.addEventListener("prerenderingchange", start, { once: true }); else start();
  return () => { page.removeEventListener("prerenderingchange", start); stop(); };
}

/** Counts the visit, what is read in it, and the links that are followed. */
export function Counter({ links }: { links: Watched[] }) {
  const path = usePathname();

  useEffect(() => whenShown(startCounting), []);

  useEffect(() => {
    const press = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null, link = a && (e.type === "click" || e.button === 1) && hit(links, a.getAttribute("href") ?? "");
      if (link) countOnce(link[1] === "resume" && a.hasAttribute("download") ? "download" : link[1], link[2]);
    };
    addEventListener("click", press, true);
    addEventListener("auxclick", press, true);
    return () => { removeEventListener("click", press, true); removeEventListener("auxclick", press, true); };
  }, [links]);

  useEffect(() => whenShown(() => {
    const id = /^\/projects\/([a-z0-9-]+)$/.exec(path)?.[1];
    if (path === "/" || path === "/projects" || path === "/privacy" || id) count("view", id ?? (path.slice(1) || "home"));
    if (id) countOnce("project", id);
    const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)], wall = document.documentElement.classList.contains("motion");
    const read = whenRead(all("main [data-scene][id]"), 2000, (el) => countOnce("section", el.id));
    // On the wall there is always exactly one project in front. Everywhere else they are read like everything else.
    const cards = whenRead(all('main li[id^="project-"]').filter((li) => !wall || !li.closest(".show")), 1000, (el) => countOnce("seen", el.id.slice(8)));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onShown((project) => { clearTimeout(timer); if (project) timer = setTimeout(() => { if (!covered()) countOnce("seen", project); }, 1000); });
    return () => { read(); cards(); off(); clearTimeout(timer); };
  }), [path]);

  return null;
}
